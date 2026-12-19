import AVFoundation
import Foundation
import VideoToolbox

/// Encoder settings: 720p black-and-white video plus clear mono speech.
/// Video is HEVC sized by quality, so still talking-head shots stay small and
/// movement gets the data it needs. Older choices remain as fallbacks for a
/// phone whose encoder refuses them. Sound is left at its original quality.
enum RecordingProfile {
  static let quality = 0.5
  static let fallbackHevcBitrate = 300_000
  static let videoBitrate = 450_000
  static let audioBitrate = 96_000
  static let sampleRate = 48_000
  static let frameRate = 30
  static let segmentSeconds: Int64 = 6

  /// Tried in order; the first the writer accepts is used.
  static func videoChoices(width: Int, height: Int) -> [(name: String, settings: [String: Any])] {
    let size: [String: Any] = [AVVideoWidthKey: width, AVVideoHeightKey: height]
    func make(_ codec: AVVideoCodecType, _ props: [String: Any]) -> [String: Any] {
      var common: [String: Any] = [
        AVVideoExpectedSourceFrameRateKey: frameRate,
        AVVideoMaxKeyFrameIntervalDurationKey: 2,
      ]
      common.merge(props) { _, new in new }
      return size.merging([AVVideoCodecKey: codec, AVVideoCompressionPropertiesKey: common]) { _, new in new }
    }
    return [
      ("hevc-quality", make(.hevc, [AVVideoQualityKey: quality,
                                     AVVideoProfileLevelKey: kVTProfileLevel_HEVC_Main_AutoLevel as String])),
      ("hevc-bitrate", make(.hevc, [AVVideoAverageBitRateKey: fallbackHevcBitrate,
                                     AVVideoProfileLevelKey: kVTProfileLevel_HEVC_Main_AutoLevel as String])),
      ("h264-bitrate", make(.h264, [AVVideoAverageBitRateKey: videoBitrate,
                                     AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel])),
    ]
  }

  static let audioSettings: [String: Any] = [
    AVFormatIDKey: kAudioFormatMPEG4AAC,
    AVNumberOfChannelsKey: 1,
    AVSampleRateKey: sampleRate,
    AVEncoderBitRateKey: audioBitrate,
  ]
}

/// The shared transfer format (`cast.recording.v1`). Android will write the same file.
struct RecordingManifest: Codable, Identifiable {
  struct Segment: Codable {
    var file: String
    var kind: String  // "init" or "media"
    var bytes: Int
    var sha256: String
    var startSeconds: Double?
    var durationSeconds: Double?
  }

  struct Media: Codable {
    var codec: String
    var bitrate: Int
    var width: Int?
    var height: Int?
    var frameRate: Int?
    var grayscale: Bool?
    var channels: Int?
    var sampleRate: Int?
  }

  var format = "cast.recording.v1"
  var id: String
  var createdAt = Date()
  var endedAt: Date?
  var complete = false
  var problem: String?
  var camera: String
  /// Clockwise turn applied to the frames for a recording made with the phone on its side.
  var turnDegrees: Double
  var video = Media(codec: "h264", bitrate: RecordingProfile.videoBitrate,
                    frameRate: RecordingProfile.frameRate, grayscale: true)
  var audio = Media(codec: "aac", bitrate: RecordingProfile.audioBitrate,
                    channels: 1, sampleRate: RecordingProfile.sampleRate)
  var batteryStart: Float?
  var batteryEnd: Float?
  var thermalPeak: String?
  var segments: [Segment] = []

  var totalBytes: Int64 { segments.reduce(0) { $0 + Int64($1.bytes) } }
  var durationSeconds: Double { segments.compactMap(\.durationSeconds).reduce(0, +) }
  var mediaSegmentCount: Int { segments.filter { $0.kind == "media" }.count }

  static func newID(now: Date = Date()) -> String {
    let stamp = DateFormatter()
    stamp.locale = Locale(identifier: "en_US_POSIX")
    stamp.dateFormat = "yyyyMMdd-HHmmss"
    return stamp.string(from: now) + "-" + UUID().uuidString.prefix(4).lowercased()
  }

  static let encoder: JSONEncoder = {
    let e = JSONEncoder()
    e.outputFormatting = [.prettyPrinted, .sortedKeys]
    e.dateEncodingStrategy = .iso8601
    return e
  }()

  static let decoder: JSONDecoder = {
    let d = JSONDecoder()
    d.dateDecodingStrategy = .iso8601
    return d
  }()
}

/// Recordings live in Documents/Recordings/<id>/, visible in Finder's iPhone
/// Files tab and the Files app. The phone copy stays until the Mac has
/// confirmed every piece and kept it for `keepDays`, then only the video goes:
/// the manifest and transfer record stay so the list still shows it.
enum RecordingLibrary {
  static var root: URL {
    let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    return docs.appendingPathComponent("Recordings", isDirectory: true)
  }

  static func manifestURL(in folder: URL) -> URL { folder.appendingPathComponent("manifest.json") }
  static func joinedURL(in folder: URL) -> URL { folder.appendingPathComponent("recording.mp4") }

  /// Clears folders left by a recording that never got a frame (a crash on Record).
  static func removeEmpty(except active: String?) {
    for item in all() where item.manifest.id != active && item.manifest.mediaSegmentCount == 0 {
      try? FileManager.default.removeItem(at: item.folder)
    }
  }

  static let keepDays: Double = 3

  /// Frees the video of recordings the Mac confirmed more than `keepDays` ago.
  static func freeConfirmed(except active: String?, now: Date = Date()) {
    for item in all() where item.manifest.id != active {
      var transfer = Transfer.load(item.folder)
      guard transfer.onMac, transfer.verified == true, transfer.freed != true, let at = transfer.at,
            now.timeIntervalSince(at) > keepDays * 86_400 else { continue }
      let keep: Set<String> = ["manifest.json", "transfer.json"]
      let files = (try? FileManager.default.contentsOfDirectory(at: item.folder, includingPropertiesForKeys: nil)) ?? []
      for file in files where !keep.contains(file.lastPathComponent) {
        try? FileManager.default.removeItem(at: file)
      }
      transfer.freed = true
      transfer.save(item.folder)
    }
  }

  static func all() -> [(manifest: RecordingManifest, folder: URL)] {
    let folders = (try? FileManager.default.contentsOfDirectory(
      at: root, includingPropertiesForKeys: nil, options: [.skipsHiddenFiles])) ?? []
    return folders.compactMap { folder in
      guard let data = try? Data(contentsOf: manifestURL(in: folder)),
            let manifest = try? RecordingManifest.decoder.decode(RecordingManifest.self, from: data)
      else { return nil }
      return (manifest, folder)
    }
    .sorted { $0.manifest.createdAt > $1.manifest.createdAt }
  }
}

