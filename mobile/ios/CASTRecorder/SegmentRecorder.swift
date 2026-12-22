import AVFoundation
import CryptoKit
import UniformTypeIdentifiers

/// Writes one recording as fragmented-MP4 segments. Each segment is saved and
/// checksummed the moment the encoder finishes it, so a crash or a dead battery
/// loses only the last few seconds, and the Mac can take segments while you talk.
/// Called on the capture queue; the writer reports segments on its own queue.
final class SegmentRecorder: NSObject, AVAssetWriterDelegate {
  let folder: URL
  var onProgress: ((Int64) -> Void)?
  var onFailure: ((String) -> Void)?

  private let writer = AVAssetWriter(contentType: .mpeg4Movie)
  private let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: RecordingProfile.audioSettings)
  private var video: AVAssetWriterInput?
  private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
  private(set) var encoderName = ""
  private var manifest: RecordingManifest
  /// Capture clock time of the first frame. Everything written is shifted so the
  /// recording starts at zero instead of at the phone's uptime.
  private var startTime = CMTime.invalid
  private var failed = false
  private let lock = NSLock()

  init(turnDegrees: Double, camera: String) throws {
    manifest = RecordingManifest(id: RecordingManifest.newID(), camera: camera, turnDegrees: turnDegrees)
    folder = RecordingLibrary.root.appendingPathComponent(manifest.id, isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    super.init()
    writer.outputFileTypeProfile = .mpeg4AppleHLS
    writer.preferredOutputSegmentInterval = CMTime(value: RecordingProfile.segmentSeconds, timescale: 1)
    writer.delegate = self
    audio.expectsMediaDataInRealTime = true
    try save()
  }

  var started: Bool { startTime.isValid }

  func note(battery: Float?, thermal: ProcessInfo.ThermalState, atEnd: Bool) {
    lock.withLock {
      if let battery, battery >= 0 {
        if atEnd { manifest.batteryEnd = battery } else { manifest.batteryStart = battery }
      }
      let order: [ProcessInfo.ThermalState] = [.nominal, .fair, .serious, .critical]
      let names = ["nominal", "fair", "serious", "critical"]
      let peak = manifest.thermalPeak.flatMap { names.firstIndex(of: $0) } ?? -1
      if let now = order.firstIndex(of: thermal), now > peak { manifest.thermalPeak = names[now] }
    }
  }

  func appendVideo(_ buffer: CVPixelBuffer, at time: CMTime) {
    guard !failed else { return }
    if !started { begin(width: CVPixelBufferGetWidth(buffer), height: CVPixelBufferGetHeight(buffer), at: time) }
    guard started, let video, let adaptor, video.isReadyForMoreMediaData else { return }
    if !adaptor.append(buffer, withPresentationTime: time - startTime) { fail("The video encoder stopped") }
  }

  func appendAudio(_ sample: CMSampleBuffer) {
    guard started, !failed, audio.isReadyForMoreMediaData,
          CMSampleBufferGetPresentationTimeStamp(sample) >= startTime,
          let shifted = try? sample.withShiftedTiming(by: startTime) else { return }
    if !audio.append(shifted) { fail("The audio encoder stopped") }
  }

  /// Finishes the last segment, marks the recording complete and joins the
  /// segments into recording.mp4 for playback and sharing.
  func finish(_ done: @escaping () -> Void) {
    guard started, writer.status == .writing else {
      if !started { try? FileManager.default.removeItem(at: folder) } else { try? lock.withLock { try save() } }
      done()
      return
    }
    video?.markAsFinished()
    audio.markAsFinished()
    writer.finishWriting { [self] in
      lock.withLock {
        manifest.endedAt = Date()
        manifest.complete = writer.status == .completed && !failed
        if writer.status != .completed { manifest.problem = writer.error?.localizedDescription ?? manifest.problem }
        try? save()
      }
      join()
      done()
    }
  }

  // MARK: - Writer

  private func begin(width: Int, height: Int, at time: CMTime) {
    let choices = RecordingProfile.videoChoices(width: width, height: height)
    guard let choice = choices.first(where: { writer.canApply(outputSettings: $0.settings, forMediaType: .video) }) else {
      return fail("Couldn't set up the encoder")
    }
    print("CAST encoder:", choice.name)
    encoderName = choice.name
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: choice.settings)
    input.expectsMediaDataInRealTime = true
    guard writer.canAdd(input), writer.canAdd(audio) else { return fail("Couldn't set up the encoder") }
    writer.add(input)
    writer.add(audio)
    // The adaptor must exist before writing starts, or AVFoundation stops the app.
    adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
    writer.initialSegmentStartTime = .zero
    guard writer.startWriting() else { return fail(writer.error?.localizedDescription ?? "Couldn't start writing") }
    writer.startSession(atSourceTime: .zero)
    video = input
    startTime = time
    lock.withLock {
      let codec = choice.settings[AVVideoCodecKey] as? AVVideoCodecType
      let compression = choice.settings[AVVideoCompressionPropertiesKey] as? [String: Any]
      manifest.video.codec = codec == .hevc ? "hevc" : "h264"
      // Quality-based encoding has no fixed target bitrate.
      manifest.video.bitrate = compression?[AVVideoAverageBitRateKey] as? Int ?? 0
      manifest.video.width = width
      manifest.video.height = height
    }
  }

  func assetWriter(_ writer: AVAssetWriter, didOutputSegmentData data: Data,
                   segmentType: AVAssetSegmentType, segmentReport: AVAssetSegmentReport?) {
    lock.lock()
    defer { lock.unlock() }
    let isInit = segmentType == .initialization
    let name = isInit ? "init.mp4" : String(format: "seg-%05d.m4s", manifest.mediaSegmentCount + 1)
    do {
      try data.write(to: folder.appendingPathComponent(name), options: .atomic)
      let digest = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
      var segment = RecordingManifest.Segment(file: name, kind: isInit ? "init" : "media",
                                              bytes: data.count, sha256: digest)
      let reports = segmentReport?.trackReports ?? []
      if let track = reports.first(where: { $0.mediaType == .video }) ?? reports.first {
        segment.startSeconds = track.earliestPresentationTimeStamp.seconds
        segment.durationSeconds = track.duration.seconds
      }
      manifest.segments.append(segment)
      try save()
      let total = manifest.totalBytes
      onProgress?(total)
    } catch {
      failed = true
      manifest.problem = "Couldn't save a segment: " + error.localizedDescription
      onFailure?(manifest.problem!)
    }
  }

  private func fail(_ message: String) {
    guard !failed else { return }
    failed = true
    lock.withLock {
      manifest.problem = message
      try? save()
    }
    onFailure?(message)
  }

  /// Call with `lock` held, or before the writer starts.
  private func save() throws {
    let data = try RecordingManifest.encoder.encode(manifest)
    try data.write(to: RecordingLibrary.manifestURL(in: folder), options: .atomic)
  }

  private func join() {
    let target = RecordingLibrary.joinedURL(in: folder)
    let files = lock.withLock { manifest.segments.map(\.file) }
    guard FileManager.default.createFile(atPath: target.path, contents: nil),
          let out = try? FileHandle(forWritingTo: target) else { return }
    defer { try? out.close() }
    for file in files {
      guard let data = try? Data(contentsOf: folder.appendingPathComponent(file)) else { return }
      try? out.write(contentsOf: data)
    }
  }
}

private extension CMSampleBuffer {
  func withShiftedTiming(by offset: CMTime) throws -> CMSampleBuffer {
    let timing = try sampleTimingInfos().map {
      CMSampleTimingInfo(duration: $0.duration, presentationTimeStamp: $0.presentationTimeStamp - offset,
                         decodeTimeStamp: $0.decodeTimeStamp.isValid ? $0.decodeTimeStamp - offset : .invalid)
    }
    return try CMSampleBuffer(copying: self, withNewTiming: timing)
  }
}
