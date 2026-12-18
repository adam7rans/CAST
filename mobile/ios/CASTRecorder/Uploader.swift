import CryptoKit
import Foundation
import UIKit

/// Where one recording stands with the Mac, kept beside it as transfer.json.
struct Transfer: Codable {
  var onMac = false
  var at: Date?

  static func url(_ folder: URL) -> URL { folder.appendingPathComponent("transfer.json") }
  static func load(_ folder: URL) -> Transfer {
    (try? Data(contentsOf: url(folder))).flatMap { try? JSONDecoder().decode(Transfer.self, from: $0) } ?? Transfer()
  }
  func save(_ folder: URL) { try? JSONEncoder().encode(self).write(to: Transfer.url(folder), options: .atomic) }
}

/// Sends every recording to the paired Mac without being asked: segments go
/// while you are still recording, and the rest follows after Stop. If the Mac
/// is asleep or away, recordings wait on the phone and go the next time the app
/// is open near it. The phone copy is kept.
@MainActor
final class Uploader: ObservableObject {
  static let shared = Uploader()

  /// Status line per recording id, for the Recordings list.
  @Published private(set) var states: [String: String] = [:]
  @Published private(set) var summary = ""
  /// The recording being made right now; only its finished segments are sent.
  var activeID: String?

  private var link: MacLink?
  private var running = false
  private var again = false
  private var timer: Timer?

  func start() {
    RecordingLibrary.removeEmpty(except: activeID)
    timer?.invalidate()
    timer = Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { _ in Task { @MainActor in Uploader.shared.nudge() } }
    nudge()
  }

  func nudge(finishing: Bool = false) {
    if running { again = true; return }
    running = true
    let task = finishing ? UIApplication.shared.beginBackgroundTask(withName: "Send to Mac") : .invalid
    Task {
      await sync()
      running = false
      if task != .invalid { UIApplication.shared.endBackgroundTask(task) }
      if again { again = false; nudge() }
    }
  }

  private func sync() async {
    let pending = RecordingLibrary.all().reversed().filter { !Transfer.load($0.folder).onMac }
    for item in RecordingLibrary.all() where Transfer.load(item.folder).onMac { states[item.manifest.id] = "On your Mac" }
    guard !pending.isEmpty else { summary = ""; return }
    guard let pairing = Pairing.load() else {
      summary = "Not paired with a Mac yet"
      return
    }
    if link?.pairing.token != pairing.token { link = MacLink(pairing: pairing) }
    guard let link else { return }
    do {
      try await link.connect()
    } catch {
      summary = "Waiting for your Mac"
      for item in pending { states[item.manifest.id] = "Waiting for your Mac" }
      return
    }
    for item in pending {
      do {
        try await send(item.manifest, from: item.folder, with: link)
      } catch {
        states[item.manifest.id] = "Will retry: " + error.localizedDescription
        link.forget()
        break
      }
    }
    summary = states.values.contains { $0.hasPrefix("Sending") } ? "Sending to Mac…" : ""
  }

  private func send(_ manifest: RecordingManifest, from folder: URL, with link: MacLink) async throws {
    let id = manifest.id
    let remote = try await link.request("GET", "/v1/recordings/\(id)")
    if remote["stored"] as? Bool == true { return markSent(id, folder) }
    let have = remote["files"] as? [String: String] ?? [:]
    let count = manifest.segments.count
    for (index, segment) in manifest.segments.enumerated() where have[segment.file] != segment.sha256 {
      states[id] = "Sending \(index + 1) of \(count)"
      let data = try Data(contentsOf: folder.appendingPathComponent(segment.file))
      try await link.request("PUT", "/v1/recordings/\(id)/files/\(segment.file)", body: data, bodySha: segment.sha256)
    }
    // A recording still in progress sends its finished segments now and the rest after Stop.
    if id == activeID && manifest.endedAt == nil {
      states[id] = "Sending while recording"
      return
    }
    let latest = try Data(contentsOf: RecordingLibrary.manifestURL(in: folder))
    let current = try RecordingManifest.decoder.decode(RecordingManifest.self, from: latest)
    if current.segments.count != manifest.segments.count { return try await send(current, from: folder, with: link) }
    try await link.request("PUT", "/v1/recordings/\(id)/manifest", body: latest)
    let result = try await link.request("POST", "/v1/recordings/\(id)/complete")
    if result["stored"] as? Bool == true { markSent(id, folder) }
  }

  private func markSent(_ id: String, _ folder: URL) {
    Transfer(onMac: true, at: Date()).save(folder)
    states[id] = "On your Mac"
  }
}
