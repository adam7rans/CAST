import SwiftUI

/// Recordings on this phone, newest first, with the numbers the size test needs.
/// Nothing is deleted here by hand. The video leaves the phone by itself a few
/// days after the Mac has confirmed every piece (RecordingLibrary.freeConfirmed).
struct RecordingsView: View {
  @Environment(\.dismiss) private var dismiss
  @State private var items = RecordingLibrary.all()
  @ObservedObject private var uploader = Uploader.shared

  var body: some View {
    NavigationStack {
      List {
        if items.isEmpty {
          Text("No recordings yet.").foregroundStyle(.secondary)
        }
        ForEach(items, id: \.manifest.id) { item in
          row(item.manifest, folder: item.folder)
        }
        Section {
          Text("Recordings go to CAST on your Mac by themselves over Wi-Fi, even with this app closed. If the Mac is asleep or away, they wait and go when it is back. Each one leaves this phone \(Int(RecordingLibrary.keepDays)) days after the Mac has it.")
            .font(.footnote)
            .foregroundStyle(.secondary)
        }
      }
      .navigationTitle("Recordings")
      .toolbar { Button("Done") { dismiss() } }
      .refreshable {
        items = RecordingLibrary.all()
        uploader.nudge()
      }
    }
  }

  private func row(_ m: RecordingManifest, folder: URL) -> some View {
    let seconds = m.durationSeconds
    let perHalfHour = seconds > 0 ? Int64(Double(m.totalBytes) / seconds * 1800) : 0
    let joined = RecordingLibrary.joinedURL(in: folder)
    return VStack(alignment: .leading, spacing: 4) {
      HStack {
        Text(m.createdAt.formatted(date: .abbreviated, time: .shortened)).font(.headline)
        Spacer()
        if !m.complete { Text("Cut short").foregroundStyle(.orange).font(.caption) }
      }
      Text(status(m, folder: folder))
        .font(.caption)
        .foregroundStyle(Transfer.load(folder).onMac ? .green : .secondary)
      Text("\(Format.duration(seconds)) · \(Format.megabytes(m.totalBytes)) · ≈ \(Format.megabytes(perHalfHour)) per 30 min")
        .font(.subheadline.monospacedDigit())
      Text(details(m)).font(.caption).foregroundStyle(.secondary)
      if let problem = m.problem { Text(problem).font(.caption).foregroundStyle(.orange) }
      if FileManager.default.fileExists(atPath: joined.path) {
        ShareLink(item: joined) { Label("Share video", systemImage: "square.and.arrow.up") }
          .font(.caption)
      }
    }
    .padding(.vertical, 4)
  }

  private func status(_ m: RecordingManifest, folder: URL) -> String {
    let transfer = Transfer.load(folder)
    if transfer.freed == true { return "On your Mac · removed from this phone" }
    if transfer.onMac {
      return "On your Mac · leaves this phone after \(Int(RecordingLibrary.keepDays)) days"
    }
    return uploader.states[m.id] ?? "Not sent yet"
  }

  private func details(_ m: RecordingManifest) -> String {
    var parts = ["\(m.video.width ?? 0)×\(m.video.height ?? 0)", "\(m.mediaSegmentCount) segments", m.camera + " camera"]
    if let start = m.batteryStart, let end = m.batteryEnd {
      parts.append("battery \(Int(start * 100))% → \(Int(end * 100))%")
    }
    if let heat = m.thermalPeak { parts.append("heat " + heat) }
    return parts.joined(separator: " · ")
  }
}
