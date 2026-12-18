import CryptoKit
import Foundation

/// Encrypts every piece of a recording and hands it to iOS's background transfer service, which
/// keeps sending after the app is closed and wakes the app when a piece lands.
/// If the Mac is asleep or away, the piece is queued again for later, so a
/// recording reaches the Mac without the app being opened. Force-quitting the
/// app from the app switcher cancels pending transfers until it is opened again.
final class BackgroundUploads: NSObject, URLSessionDataDelegate {
  static let shared = BackgroundUploads()
  static let identifier = "com.adam7rans.CASTRecorder.uploads"
  private static let retryDelay: TimeInterval = 10 * 60

  /// iOS's completion handler when it relaunches the app for finished transfers.
  var finishEvents: (() -> Void)?
  /// Called with a recording id whenever one of its pieces finishes or fails.
  var onChange: ((String) -> Void)?

  private var bodies: [Int: Data] = [:]
  private let lock = NSLock()

  lazy var session: URLSession = {
    let config = URLSessionConfiguration.background(withIdentifier: Self.identifier)
    config.sessionSendsLaunchEvents = true
    config.isDiscretionary = false
    config.timeoutIntervalForResource = 7 * 24 * 3600
    return URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }()

  /// The Mac's address from the last time it proved itself, by name so it
  /// survives a new Wi-Fi address.
  static var macURL: URL? {
    get { UserDefaults.standard.string(forKey: "cast.macURL").flatMap(URL.init(string:)) }
    set { UserDefaults.standard.set(newValue?.absoluteString, forKey: "cast.macURL") }
  }

  /// Queues every piece of the recording the Mac hasn't confirmed. The manifest
  /// goes once the recording is finished; the Mac then completes it by itself.
  func queue(_ folder: URL, finished: Bool, delay: TimeInterval = 0) async {
    guard let pairing = Pairing.load(), let base = Self.macURL,
          let data = try? Data(contentsOf: RecordingLibrary.manifestURL(in: folder)),
          let manifest = try? RecordingManifest.decoder.decode(RecordingManifest.self, from: data) else { return }
    let transfer = Transfer.load(folder)
    if transfer.onMac { return }
    let pending = Set(await session.allTasks.compactMap { $0.state == .completed ? nil : $0.taskDescription })
    let id = manifest.id
    for segment in manifest.segments where !transfer.has(segment.file) && !pending.contains("\(id)/\(segment.file)") {
      guard let plain = try? Data(contentsOf: folder.appendingPathComponent(segment.file)) else { continue }
      enqueue(key: "\(id)/\(segment.file)", path: "/v1/recordings/\(id)/files/\(segment.file)",
              plain: plain, folder: folder, base: base, pairing: pairing, delay: delay)
    }
    if finished, !transfer.has("manifest"), !pending.contains("\(id)/manifest") {
      enqueue(key: "\(id)/manifest", path: "/v1/recordings/\(id)/manifest",
              plain: data, folder: folder, base: base, pairing: pairing, delay: delay)
    }
  }

  /// Key for uploads: HKDF-SHA256 of the pairing secret, as the Mac derives it.
  static func transferKey(_ pairing: Pairing) -> SymmetricKey {
    HKDF<SHA256>.deriveKey(inputKeyMaterial: SymmetricKey(data: Data(pairing.token.utf8)),
                           salt: Data("cast".utf8), info: Data("cast transfer v1".utf8), outputByteCount: 32)
  }

  /// Where an encrypted copy waits until iOS has sent it.
  private static func outboxURL(_ folder: URL, _ name: String) -> URL {
    folder.appendingPathComponent("outbox", isDirectory: true).appendingPathComponent(name + ".sealed")
  }

  /// Encrypts the piece (AES-GCM: nonce, ciphertext, tag), so only the paired
  /// Mac can read it even if someone else on the network receives it.
  private func enqueue(key: String, path: String, plain: Data, folder: URL, base: URL, pairing: Pairing, delay: TimeInterval) {
    guard let url = URL(string: path, relativeTo: base),
          let sealed = try? AES.GCM.seal(plain, using: Self.transferKey(pairing)).combined else { return }
    let file = Self.outboxURL(folder, String(key[key.index(after: key.firstIndex(of: "/")!)...]))
    try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    guard (try? sealed.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil else { return }
    var request = URLRequest(url: url)
    request.httpMethod = "PUT"
    MacLink.sign(&request, path: path, bodySha: SHA256.hash(data: sealed).hex, pairing: pairing)
    let task = session.uploadTask(with: request, fromFile: file)
    task.taskDescription = key
    if delay > 0 { task.earliestBeginDate = Date().addingTimeInterval(delay) }
    task.resume()
  }

  // MARK: - URLSession delegate

  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
    lock.withLock { bodies[dataTask.taskIdentifier, default: Data()].append(data) }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let body = lock.withLock { bodies.removeValue(forKey: task.taskIdentifier) } ?? Data()
    guard let key = task.taskDescription, let slash = key.firstIndex(of: "/") else { return }
    let id = String(key[..<slash]), name = String(key[key.index(after: slash)...])
    let folder = RecordingLibrary.root.appendingPathComponent(id, isDirectory: true)
    let code = (task.response as? HTTPURLResponse)?.statusCode ?? 0
    let json = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] ?? [:]
    let sha = task.originalRequest?.value(forHTTPHeaderField: "x-cast-body") ?? ""
    let whole = json["stored"] as? Bool == true
    if error == nil, code == 200, let pairing = Pairing.load(),
       json["proof"] as? String == MacLink.hmac("ok\n\(key)\n\(sha)\n\(whole ? "stored" : "partial")", pairing: pairing) {
      try? FileManager.default.removeItem(at: Self.outboxURL(folder, name))
      var transfer = Transfer.load(folder)
      transfer.mark(name)
      if whole {
        transfer.onMac = true
        transfer.verified = true
        transfer.at = Date()
      }
      transfer.save(folder)
    } else if FileManager.default.fileExists(atPath: folder.path) {
      // The Mac is asleep, away or busy: let iOS try again in a while.
      let finished = Transfer.load(folder).has("manifest") || name == "manifest"
      Task { await queue(folder, finished: finished, delay: Self.retryDelay) }
    }
    onChange?(id)
  }

  func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
    DispatchQueue.main.async {
      self.finishEvents?()
      self.finishEvents = nil
    }
  }
}
