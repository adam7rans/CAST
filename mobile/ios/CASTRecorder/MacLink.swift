import CryptoKit
import Foundation
import Network

/// Written to the app's Library folder over the USB cable by scripts/pair-phone.mjs.
struct Pairing: Codable {
  let receiverId: String
  let token: String

  static var url: URL {
    FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("cast-pairing.json")
  }

  static func load() -> Pairing? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(Pairing.self, from: data)
  }
}

enum MacLinkError: LocalizedError {
  case notFound, impostor, refused(Int, String)

  var errorDescription: String? {
    switch self {
    case .notFound: return "Mac not found on this Wi-Fi"
    case .impostor: return "A device claimed to be your Mac but couldn't prove it"
    case .refused(let code, let message): return "The Mac refused (\(code)): \(message)"
    }
  }
}

/// Finds the paired Mac on the local network with Bonjour and talks to its
/// receiver with signed requests. The Mac proves it holds the same pairing
/// secret before the phone sends it anything.
final class MacLink {
  let pairing: Pairing
  private var base: URL?
  private let session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    config.timeoutIntervalForRequest = 30
    return URLSession(configuration: config)
  }()
  private let queue = DispatchQueue(label: "cast.maclink")

  init(pairing: Pairing) { self.pairing = pairing }

  var connected: Bool { base != nil }

  func connect() async throws {
    if base != nil { return }
    for candidate in await discover() {
      base = candidate
      do {
        let nonce = Data((0..<16).map { _ in UInt8.random(in: 0...255) }).hex
        let hello = try await request("GET", "/v1/hello?nonce=" + nonce)
        if hello["proof"] as? String == sign("hello\n" + nonce) { return }
        base = nil
        throw MacLinkError.impostor
      } catch {
        base = nil
      }
    }
    throw MacLinkError.notFound
  }

  func forget() { base = nil }

  @discardableResult
  func request(_ method: String, _ path: String, body: Data? = nil, bodySha: String? = nil) async throws -> [String: Any] {
    guard let base, let url = URL(string: path, relativeTo: base) else { throw MacLinkError.notFound }
    var request = URLRequest(url: url)
    request.httpMethod = method
    let sha = bodySha ?? SHA256.hash(data: body ?? Data()).hex
    let time = String(Int64(Date().timeIntervalSince1970 * 1000))
    request.setValue(time, forHTTPHeaderField: "x-cast-time")
    request.setValue(sha, forHTTPHeaderField: "x-cast-body")
    request.setValue(sign([method, path, time, sha].joined(separator: "\n")), forHTTPHeaderField: "x-cast-sig")
    let (data, response): (Data, URLResponse)
    if let body {
      (data, response) = try await session.upload(for: request, from: body)
    } else {
      (data, response) = try await session.data(for: request)
    }
    let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    let code = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard code == 200 else { throw MacLinkError.refused(code, json["error"] as? String ?? "") }
    return json
  }

  private func sign(_ text: String) -> String {
    HMAC<SHA256>.authenticationCode(for: Data(text.utf8), using: SymmetricKey(data: Data(pairing.token.utf8))).hex
  }

  /// Browses for `_castrec._tcp` with this pairing's receiver id and resolves
  /// each match to an IPv4 address URLSession can use.
  private func discover() async -> [URL] {
    let endpoints: [NWEndpoint] = await withCheckedContinuation { done in
      let browser = NWBrowser(for: .bonjourWithTXTRecord(type: "_castrec._tcp", domain: nil), using: NWParameters())
      var finished = false
      let finish: ([NWEndpoint]) -> Void = { found in
        guard !finished else { return }
        finished = true
        browser.cancel()
        done.resume(returning: found)
      }
      browser.browseResultsChangedHandler = { [pairing] results, _ in
        let matches = results.filter {
          if case .bonjour(let txt) = $0.metadata { return txt["id"] == pairing.receiverId }
          return false
        }
        if !matches.isEmpty { finish(matches.map(\.endpoint)) }
      }
      browser.stateUpdateHandler = { if case .failed = $0 { finish([]) } }
      browser.start(queue: queue)
      queue.asyncAfter(deadline: .now() + 6) { finish([]) }
    }
    var urls: [URL] = []
    for endpoint in endpoints { if let url = await resolve(endpoint) { urls.append(url) } }
    return urls
  }

  private func resolve(_ endpoint: NWEndpoint) async -> URL? {
    await withCheckedContinuation { done in
      let parameters = NWParameters.tcp
      (parameters.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
      let connection = NWConnection(to: endpoint, using: parameters)
      var finished = false
      let finish: (URL?) -> Void = { url in
        guard !finished else { return }
        finished = true
        connection.cancel()
        done.resume(returning: url)
      }
      connection.stateUpdateHandler = { state in
        switch state {
        case .ready:
          if case .hostPort(let host, let port) = connection.currentPath?.remoteEndpoint {
            let address = "\(host)".split(separator: "%").first.map(String.init) ?? "\(host)"
            finish(URL(string: "http://\(address):\(port.rawValue)"))
          } else { finish(nil) }
        case .failed, .cancelled, .waiting: finish(nil)
        default: break
        }
      }
      connection.start(queue: queue)
      queue.asyncAfter(deadline: .now() + 5) { finish(nil) }
    }
  }
}

extension Sequence where Element == UInt8 {
  var hex: String { map { String(format: "%02x", $0) }.joined() }
}
