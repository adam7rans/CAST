import AVFoundation
import AVKit
import SwiftUI

/// One big button: Record, then Stop. Size and running time stay on screen so
/// the first test shows how many megabytes 30 minutes really takes.
struct RecorderView: View {
  @StateObject private var engine = CaptureEngine()
  @StateObject private var orientation = OrientationWatcher()
  @ObservedObject private var uploader = Uploader.shared
  @Environment(\.scenePhase) private var phase
  @State private var showRecordings = false

  var body: some View {
    ZStack {
      Color.black.ignoresSafeArea()
      // Volume up or down also starts and stops recording.
      PreviewView(layer: engine.preview, mirrored: engine.frontCamera) { engine.toggleRecording(held: orientation.turn) }
        .ignoresSafeArea()
      GeometryReader { geo in
        let side = orientation.turn != 0
        VStack {
          status
          Spacer()
          controls
        }
        .padding()
        .frame(width: side ? geo.size.height : geo.size.width, height: side ? geo.size.width : geo.size.height)
        .rotationEffect(.degrees(orientation.turn))
        .position(x: geo.size.width / 2, y: geo.size.height / 2)
      }
    }
    .onAppear {
      engine.start()
      orientation.start()
      uploader.start()
    }
    .onChange(of: engine.isRecording) { _, recording in
      orientation.frozen = recording
    }
    .onChange(of: phase) { _, now in
      if now == .active { uploader.nudge() }
    }
    .sheet(isPresented: $showRecordings) { RecordingsView() }
    .alert("CAST", isPresented: Binding(get: { engine.problem != nil }, set: { if !$0 { engine.problem = nil } })) {
      Button("OK", role: .cancel) {}
    } message: {
      Text(engine.problem ?? "")
    }
  }

  private var status: some View {
    TimelineView(.periodic(from: .now, by: 1)) { context in
      HStack(spacing: 12) {
        if let started = engine.startedAt {
          Circle().fill(.red).frame(width: 10, height: 10)
          Text(Format.duration(context.date.timeIntervalSince(started)))
          Text(Format.megabytes(engine.bytes))
          let seconds = context.date.timeIntervalSince(started)
          if seconds > 20 {
            Text("≈ " + Format.megabytes(Int64(Double(engine.bytes) / seconds * 1800)) + " per 30 min")
              .foregroundStyle(.secondary)
          }
        } else if let saved = engine.lastSaved {
          Text(saved).foregroundStyle(.secondary)
        } else if !uploader.summary.isEmpty {
          Text(uploader.summary).foregroundStyle(.secondary)
        } else {
          Text("Black and white · 720p").foregroundStyle(.secondary)
        }
        if ProcessInfo.processInfo.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue {
          Text("Phone is hot").foregroundStyle(.orange)
        }
      }
      .font(.callout.monospacedDigit())
      .padding(.horizontal, 14)
      .padding(.vertical, 8)
      .background(.black.opacity(0.55), in: Capsule())
    }
  }

  private var controls: some View {
    HStack {
      Button { showRecordings = true } label: {
        Image(systemName: "list.bullet").font(.title2).frame(width: 56, height: 56)
      }
      .disabled(engine.isRecording)
      Spacer()
      Button { engine.toggleRecording(held: orientation.turn) } label: {
        ZStack {
          Circle().stroke(.white, lineWidth: 4).frame(width: 84, height: 84)
          RoundedRectangle(cornerRadius: engine.isRecording ? 8 : 35)
            .fill(.red)
            .frame(width: engine.isRecording ? 34 : 70, height: engine.isRecording ? 34 : 70)
        }
      }
      .accessibilityLabel(engine.isRecording ? "Stop" : "Record")
      Spacer()
      Button { engine.flipCamera() } label: {
        Image(systemName: "arrow.triangle.2.circlepath.camera").font(.title2).frame(width: 56, height: 56)
      }
      .disabled(engine.isRecording)
      .accessibilityLabel("Switch camera")
    }
    .foregroundStyle(.white)
    .animation(.easeInOut(duration: 0.2), value: engine.isRecording)
  }
}

/// Shows the same black-and-white frames that are being recorded.
struct PreviewView: UIViewRepresentable {
  let layer: AVSampleBufferDisplayLayer
  let mirrored: Bool
  let onHardwareButton: () -> Void

  func makeUIView(context: Context) -> Host {
    let view = Host()
    layer.videoGravity = .resizeAspectFill
    view.layer.addSublayer(layer)
    if #available(iOS 17.2, *) {
      view.addInteraction(AVCaptureEventInteraction { event in
        if event.phase == .ended { onHardwareButton() }
      })
    }
    return view
  }

  func updateUIView(_ view: Host, context: Context) {
    layer.setAffineTransform(mirrored ? CGAffineTransform(scaleX: -1, y: 1) : .identity)
  }

  final class Host: UIView {
    override func layoutSubviews() {
      super.layoutSubviews()
      layer.sublayers?.forEach { $0.frame = bounds }
    }
  }
}

enum Format {
  static func duration(_ seconds: TimeInterval) -> String {
    let s = max(0, Int(seconds))
    return s >= 3600
      ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
      : String(format: "%d:%02d", s / 60, s % 60)
  }

  static func megabytes(_ bytes: Int64) -> String {
    String(format: "%.1f MB", Double(bytes) / 1_000_000)
  }
}
