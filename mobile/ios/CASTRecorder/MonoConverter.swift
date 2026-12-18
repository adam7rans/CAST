import Accelerate
import CoreMedia
import CoreVideo

/// Keeps the brightness plane of each camera frame and sets every colour sample
/// to neutral grey. That is an exact black-and-white picture at almost no cost,
/// and it leaves nothing for the encoder to spend bits on in colour.
final class MonoConverter {
  private var pool: CVPixelBufferPool?
  private var turnedPool: CVPixelBufferPool?
  private var width = 0
  private var height = 0
  private var turnedSize = (0, 0)
  private var format: CMVideoFormatDescription?

  func convert(_ source: CVPixelBuffer) -> CVPixelBuffer? {
    guard CVPixelBufferGetPixelFormatType(source) == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    else { return nil }
    let w = CVPixelBufferGetWidth(source), h = CVPixelBufferGetHeight(source)
    if pool == nil || w != width || h != height { makePool(width: w, height: h) }
    var made: CVPixelBuffer?
    guard let pool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made) == kCVReturnSuccess,
          let out = made else { return nil }

    CVPixelBufferLockBaseAddress(source, .readOnly)
    CVPixelBufferLockBaseAddress(out, [])
    defer {
      CVPixelBufferUnlockBaseAddress(out, [])
      CVPixelBufferUnlockBaseAddress(source, .readOnly)
    }
    guard let srcY = CVPixelBufferGetBaseAddressOfPlane(source, 0),
          let dstY = CVPixelBufferGetBaseAddressOfPlane(out, 0),
          let dstC = CVPixelBufferGetBaseAddressOfPlane(out, 1) else { return nil }
    let srcRow = CVPixelBufferGetBytesPerRowOfPlane(source, 0)
    let dstRow = CVPixelBufferGetBytesPerRowOfPlane(out, 0)
    let rowBytes = CVPixelBufferGetWidthOfPlane(source, 0)
    for row in 0..<CVPixelBufferGetHeightOfPlane(source, 0) {
      memcpy(dstY + row * dstRow, srcY + row * srcRow, rowBytes)
    }
    memset(dstC, 128, CVPixelBufferGetBytesPerRowOfPlane(out, 1) * CVPixelBufferGetHeightOfPlane(out, 1))
    CVBufferPropagateAttachments(source, out)
    return out
  }

  /// Turns a black-and-white frame by a quarter or half turn clockwise for a
  /// recording made with the phone on its side, so the file needs no rotation tag.
  /// Only the brightness plane carries the picture; colour stays neutral.
  func turned(_ grey: CVPixelBuffer, degrees: Int) -> CVPixelBuffer? {
    let quarter = ((degrees % 360) + 360) % 360 / 90
    if quarter == 0 { return grey }
    let w = CVPixelBufferGetWidth(grey), h = CVPixelBufferGetHeight(grey)
    let size = quarter == 2 ? (w, h) : (h, w)
    if turnedPool == nil || turnedSize != size {
      turnedPool = Self.makePool(width: size.0, height: size.1)
      turnedSize = size
    }
    var made: CVPixelBuffer?
    guard let turnedPool, CVPixelBufferPoolCreatePixelBuffer(nil, turnedPool, &made) == kCVReturnSuccess,
          let out = made else { return nil }
    CVPixelBufferLockBaseAddress(grey, .readOnly)
    CVPixelBufferLockBaseAddress(out, [])
    defer {
      CVPixelBufferUnlockBaseAddress(out, [])
      CVPixelBufferUnlockBaseAddress(grey, .readOnly)
    }
    var src = vImage_Buffer(data: CVPixelBufferGetBaseAddressOfPlane(grey, 0), height: vImagePixelCount(h),
                            width: vImagePixelCount(w), rowBytes: CVPixelBufferGetBytesPerRowOfPlane(grey, 0))
    var dst = vImage_Buffer(data: CVPixelBufferGetBaseAddressOfPlane(out, 0), height: vImagePixelCount(size.1),
                            width: vImagePixelCount(size.0), rowBytes: CVPixelBufferGetBytesPerRowOfPlane(out, 0))
    let constants = [kRotate0DegreesClockwise, kRotate90DegreesClockwise, kRotate180DegreesClockwise, kRotate270DegreesClockwise]
    guard vImageRotate90_Planar8(&src, &dst, UInt8(constants[quarter]), 0, vImage_Flags(kvImageNoFlags)) == kvImageNoError,
          let chroma = CVPixelBufferGetBaseAddressOfPlane(out, 1) else { return nil }
    memset(chroma, 128, CVPixelBufferGetBytesPerRowOfPlane(out, 1) * CVPixelBufferGetHeightOfPlane(out, 1))
    CVBufferPropagateAttachments(grey, out)
    return out
  }

  /// Wraps a frame for the on-screen preview, shown as soon as it arrives.
  func previewSample(for buffer: CVPixelBuffer, at time: CMTime) -> CMSampleBuffer? {
    if format.map({ !CMVideoFormatDescriptionMatchesImageBuffer($0, imageBuffer: buffer) }) ?? true {
      var made: CMVideoFormatDescription?
      CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: buffer, formatDescriptionOut: &made)
      format = made
    }
    guard let format else { return nil }
    var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: time, decodeTimeStamp: .invalid)
    var sample: CMSampleBuffer?
    CMSampleBufferCreateReadyWithImageBuffer(
      allocator: nil, imageBuffer: buffer, formatDescription: format,
      sampleTiming: &timing, sampleBufferOut: &sample)
    if let sample, let list = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: true),
       CFArrayGetCount(list) > 0 {
      let dict = unsafeBitCast(CFArrayGetValueAtIndex(list, 0), to: CFMutableDictionary.self)
      CFDictionarySetValue(
        dict, Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
        Unmanaged.passUnretained(kCFBooleanTrue).toOpaque())
    }
    return sample
  }

  private func makePool(width w: Int, height h: Int) {
    width = w
    height = h
    pool = Self.makePool(width: w, height: h)
  }

  private static func makePool(width w: Int, height h: Int) -> CVPixelBufferPool? {
    let attributes: [String: Any] = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
      kCVPixelBufferWidthKey as String: w,
      kCVPixelBufferHeightKey as String: h,
      kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
    ]
    var made: CVPixelBufferPool?
    CVPixelBufferPoolCreate(
      nil, [kCVPixelBufferPoolMinimumBufferCountKey as String: 6] as CFDictionary,
      attributes as CFDictionary, &made)
    return made
  }
}
