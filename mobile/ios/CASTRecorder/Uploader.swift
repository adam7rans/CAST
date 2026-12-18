import Foundation
import UIKit

/// Where one recording stands with the Mac, kept beside it as transfer.json.
struct Transfer: Codable {
  var onMac = false
  var at: Date?
  /// Pieces the Mac has confirmed, by file name, plus "manifest".
  var sent: [String]?
  /// The video was removed from the phone after the Mac had kept it a while.
  var freed: Bool?
  /// The Mac's "stored" answer carried a valid proof; only then is the copy freed.
  var verified: Bool?

  func has(_ name: String) -> Bool { sent?.contains(name) ?? false }
  mutating func mark(_ name: String) { if !has(name) { sent = (sent ?? []) + [name] } }

  static func url(_ folder: URL) -> URL { folder.appendingPathComponent("transfer.json") }
  static func load(_ folder: URL) -> Transfer {
    (try? Data(contentsOf: url(folder))).flatMap { try? JSONDecoder().decode(Transfer.self, from: $0) } ?? Transfer()
  }
  func save(_ folder: URL) { try? JSONEncoder().encode(self).write(to: Transfer.url(folder), options: .atomic) }
}

/// Sends every recording to the paired Mac without being asked. Segments are
/// handed to iOS's background transfers as they are written, and the rest at
/// Stop, so they keep going after the app closes and retry while the Mac is
/// asleep. With the app open, this also finds the Mac on Wi-Fi, checks it is
/// the paired one and asks what it already has. The phone keeps its copy for
/// a few days after the Mac confirms it, then frees the space.
@MainActor
final class Uploader: ObservableObject {
  static let shared = Uploader()

  /// Status line per recording id, for the Recordings list.
  @Published private(set) var states: [String: String] = [:]
  @Published private(set) var summary = ""
  /// The recording being made right now; its manifest goes after Stop.
  var activeID: String?

  private var link: MacLink?
  private var running = false
  private var again = false
  private var timer: Timer?

  func start() {
    RecordingLibrary.removeEmpty(except: activeID)
    RecordingLibrary.freeConfirmed(except: activeID)
    BackgroundUploads.shared.onChange = { id in Task { @MainActor in Uploader.shared.refresh(id) } }
    _ = BackgroundUploads.shared.session
    timer?.invalidate()
    timer = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { _ in Task { @MainActor in Uploader.shared.nudge() } }
    nudge()
  }

  func nudge(finishing: Bool = false) {
    if running { again = true; return }
    running = true
    Task {
      await sync()
      running = false
      if again { again = false; nudge() }
    }
  }

  private func finished(_ manifest: RecordingManifest) -> Bool {
    manifest.endedAt != nil || manifest.id != activeID
  }

  /// Rewrites one recording's status line from what the Mac has confirmed.
  func refresh(_ id: String) {
    guard let item = RecordingLibrary.all().first(where: { $0.manifest.id == id }) else { return }
    let transfer = Transfer.load(item.folder)
    if transfer.onMac {
      states[id] = "On your Mac"
    } else {
      let done = item.manifest.segments.filter { transfer.has($0.file) }.count
      states[id] = id == activeID && item.manifest.endedAt == nil
        ? "Sending while recording"
        : "Sending \(done) of \(item.manifest.segments.count)"
    }
    summary = states.values.contains { $0.hasPrefix("Sending") } ? "Sending to Mac…" : ""
  }

  private func sync() async {
    let all = RecordingLibrary.all()
    // Also recheck recordings marked as on the Mac before answers were signed.
    let pending = all.reversed().filter {
      let t = Transfer.load($0.folder)
      return !t.onMac || (t.verified != true && t.freed != true)
    }
    for item in all { refresh(item.manifest.id) }
    guard !pending.isEmpty else { return }
    guard let pairing = Pairing.load() else {
      summary = "Not paired with a Mac yet"
      return
    }
    if link?.pairing.token != pairing.token { link = MacLink(pairing: pairing) }
    guard let link else { return }
    do {
      try await link.connect()
    } catch {
      // Not on the same Wi-Fi right now. Queued pieces wait in iOS and retry.
      for item in pending {
        await BackgroundUploads.shared.queue(item.folder, finished: finished(item.manifest))
        states[item.manifest.id] = "Waiting for your Mac"
      }
      summary = "Waiting for your Mac"
      return
    }
    for item in pending {
      let id = item.manifest.id
      do {
        let remote = try await link.request("GET", "/v1/recordings/\(id)")
        var transfer = Transfer.load(item.folder)
        if link.storedProof(remote, id: id) {
          if transfer.verified != true { transfer.at = Date() }
          transfer.onMac = true
          transfer.verified = true
        } else if !transfer.onMac {
          let have = remote["files"] as? [String: String] ?? [:]
          for segment in item.manifest.segments where have[segment.file] == segment.sha256 { transfer.mark(segment.file) }
        }
        transfer.save(item.folder)
        await BackgroundUploads.shared.queue(item.folder, finished: finished(item.manifest))
      } catch {
        link.forget()
      }
      refresh(id)
    }
  }
}
