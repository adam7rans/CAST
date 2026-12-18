import AVFoundation
import UIKit

/// Owns the camera and microphone. Every frame is turned black and white, shown
/// on screen and, while recording, handed to the segment recorder. All capture
/// work happens on one serial queue; published state changes on the main queue.
final class CaptureEngine: NSObject, ObservableObject {
  @Published private(set) var startedAt: Date?
  @Published private(set) var bytes: Int64 = 0
  @Published private(set) var frontCamera = false
  @Published private(set) var lastSaved: String?
  @Published var problem: String?

  let session = AVCaptureSession()
  let preview = AVSampleBufferDisplayLayer()

  private let queue = DispatchQueue(label: "cast.capture")
  private let videoOutput = AVCaptureVideoDataOutput()
  private let audioOutput = AVCaptureAudioDataOutput()
  private let mono = MonoConverter()
  private var cameraInput: AVCaptureDeviceInput?
  private var recorder: SegmentRecorder?
  private var recordTurn = 0
  private var useFront = false
  private var configured = false
  private var observers: [NSObjectProtocol] = []

  var isRecording: Bool { startedAt != nil }

  func start() {
    Task {
      let camera = await AVCaptureDevice.requestAccess(for: .video)
      let microphone = await AVCaptureDevice.requestAccess(for: .audio)
      guard camera, microphone else {
        return report("CAST needs the camera and microphone. Allow both in Settings → CAST.")
      }
      queue.async {
        if !self.configured { self.configure() }
        if !self.session.isRunning { self.session.startRunning() }
      }
    }
  }

  /// `held` is how the phone is held (OrientationWatcher.turn): 0 upright,
  /// 90 turned counterclockwise, -90 clockwise. It works with Orientation Lock on.
  func toggleRecording(held: Double) {
    queue.async { self.recorder == nil ? self.beginRecording(held: Int(held)) : self.endRecording(reason: nil) }
  }

  func flipCamera() {
    queue.async {
      guard self.recorder == nil else { return }
      self.useCamera(front: !self.useFront)
    }
  }

  // MARK: - Setup

  private func configure() {
    configured = true
    session.beginConfiguration()
    session.sessionPreset = .hd1280x720
    if let mic = AVCaptureDevice.default(for: .audio),
       let input = try? AVCaptureDeviceInput(device: mic), session.canAddInput(input) {
      session.addInput(input)
    }
    videoOutput.videoSettings = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    ]
    videoOutput.alwaysDiscardsLateVideoFrames = true
    videoOutput.setSampleBufferDelegate(self, queue: queue)
    audioOutput.setSampleBufferDelegate(self, queue: queue)
    if session.canAddOutput(videoOutput) { session.addOutput(videoOutput) }
    if session.canAddOutput(audioOutput) { session.addOutput(audioOutput) }
    session.commitConfiguration()
    useCamera(front: false)
    watchInterruptions()
  }

  private func useCamera(front: Bool) {
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video,
                                               position: front ? .front : .back),
          let input = try? AVCaptureDeviceInput(device: device) else { return report("No camera available.") }
    session.beginConfiguration()
    if let old = cameraInput { session.removeInput(old) }
    if session.canAddInput(input) {
      session.addInput(input)
      cameraInput = input
    }
    session.commitConfiguration()
    let rate = Double(RecordingProfile.frameRate)
    if device.activeFormat.videoSupportedFrameRateRanges.contains(where: { $0.minFrameRate <= rate && rate <= $0.maxFrameRate }),
       (try? device.lockForConfiguration()) != nil {
      device.activeVideoMinFrameDuration = CMTime(value: 1, timescale: CMTimeScale(rate))
      device.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: CMTimeScale(rate))
      device.unlockForConfiguration()
    }
    // Frames always arrive upright for a phone held straight up.
    if let connection = videoOutput.connection(with: .video), connection.isVideoRotationAngleSupported(90) {
      connection.videoRotationAngle = 90
    }
    useFront = front
    DispatchQueue.main.async { self.frontCamera = front }
  }

  private func watchInterruptions() {
    let stop: (Notification) -> Void = { [weak self] _ in
      self?.queue.async {
        guard self?.recorder != nil else { return }
        self?.endRecording(reason: "Recording stopped because the camera was interrupted. Everything up to that point is saved.")
      }
    }
    let center = NotificationCenter.default
    observers = [
      center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: session, queue: nil, using: stop),
      center.addObserver(forName: AVCaptureSession.runtimeErrorNotification, object: session, queue: nil, using: stop),
      center.addObserver(forName: ProcessInfo.thermalStateDidChangeNotification, object: nil, queue: nil) { [weak self] _ in
        self?.queue.async { self?.recorder?.note(battery: nil, thermal: ProcessInfo.processInfo.thermalState, atEnd: false) }
      },
    ]
  }

  // MARK: - Recording

  private func beginRecording(held: Int) {
    // Frames arrive upright for a phone held straight up. Held on its side, the
    // recording is turned to match, like the Camera app. The front camera's
    // picture is a mirror of the back camera's, so it turns the other way.
    let turn = useFront ? held : -held
    do {
      let next = try SegmentRecorder(turnDegrees: Double(turn), camera: useFront ? "front" : "back")
      recordTurn = turn
      next.onProgress = { [weak self] total in
        DispatchQueue.main.async {
          self?.bytes = total
          Uploader.shared.nudge()
        }
      }
      next.onFailure = { [weak self] message in
        self?.queue.async { self?.endRecording(reason: "Recording stopped: \(message). What was saved is kept.") }
      }
      next.note(battery: battery(), thermal: ProcessInfo.processInfo.thermalState, atEnd: false)
      recorder = next
      DispatchQueue.main.async {
        Uploader.shared.activeID = next.folder.lastPathComponent
        self.bytes = 0
        self.startedAt = Date()
        UIApplication.shared.isIdleTimerDisabled = true
      }
    } catch {
      report("Couldn't start recording: \(error.localizedDescription)")
    }
  }

  private func endRecording(reason: String?) {
    guard let current = recorder else { return }
    recorder = nil
    current.note(battery: battery(), thermal: ProcessInfo.processInfo.thermalState, atEnd: true)
    if let reason { report(reason) }
    current.finish { [weak self] in
      DispatchQueue.main.async {
        let saved = "Saved"
        self?.startedAt = nil
        self?.lastSaved = saved
        Uploader.shared.activeID = nil
        UIApplication.shared.isIdleTimerDisabled = false
        Uploader.shared.nudge(finishing: true)
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
          if self?.lastSaved == saved, self?.isRecording == false { self?.lastSaved = nil }
        }
      }
    }
  }

  private func battery() -> Float? {
    let level = DispatchQueue.main.sync {
      UIDevice.current.isBatteryMonitoringEnabled = true
      return UIDevice.current.batteryLevel
    }
    return level >= 0 ? level : nil
  }

  private func report(_ message: String) {
    DispatchQueue.main.async { self.problem = message }
  }
}

extension CaptureEngine: AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate {
  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
                     from connection: AVCaptureConnection) {
    if output === audioOutput {
      recorder?.appendAudio(sampleBuffer)
      return
    }
    guard let source = CMSampleBufferGetImageBuffer(sampleBuffer), let grey = mono.convert(source) else { return }
    let time = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
    if let recorder, let upright = mono.turned(grey, degrees: recordTurn) {
      recorder.appendVideo(upright, at: time)
    }
    let renderer = preview.sampleBufferRenderer
    if renderer.status == .failed { renderer.flush() }
    if let frame = mono.previewSample(for: grey, at: time), renderer.isReadyForMoreMediaData {
      renderer.enqueue(frame)
    }
  }
}
