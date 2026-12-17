import ExpoModulesCore
import ImageIO
import UniformTypeIdentifiers

struct ImageOptions: Record {
  @Field var uri: String = ""
  /// The most the long side may measure, in pixels. Smaller photos keep
  /// their size.
  @Field var maxSide: Int = 2048
  @Field var quality: Double = 0.8
}

/// A custom emoji's image as a PNG no bigger than `maxSide`, keeping its
/// transparency: the first frame of a GIF, turned upright.
func shrinkEmoji(_ options: ImageOptions) throws -> [String: Any] {
  return try write(thumbnail(options), png: true, quality: 1)
}

/// A photo as a JPEG no bigger than `maxSide`, turned upright, without its
/// metadata (location included).
func shrinkImage(_ options: ImageOptions) throws -> [String: Any] {
  return try writeJPEG(thumbnail(options), quality: options.quality)
}

/// The image at `options.uri`, no bigger than `options.maxSide`, upright.
private func thumbnail(_ options: ImageOptions) throws -> CGImage {
  guard let source = CGImageSourceCreateWithURL(fileURL(options.uri) as CFURL, nil) else {
    throw MediaToolsError.noImage
  }
  let thumbnail: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceShouldCacheImmediately: true,
    kCGImageSourceThumbnailMaxPixelSize: options.maxSide,
  ]
  guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, thumbnail as CFDictionary)
  else {
    throw MediaToolsError.noImage
  }
  return image
}

/// `image` as a JPEG file in the temporary folder: its address, size and
/// pixel size.
func writeJPEG(_ image: CGImage, quality: Double) throws -> [String: Any] {
  return try write(image, png: false, quality: quality)
}

/// `image` as a PNG or JPEG file in the temporary folder.
private func write(_ image: CGImage, png: Bool, quality: Double) throws -> [String: Any] {
  let type = png ? UTType.png : UTType.jpeg
  let output = FileManager.default.temporaryDirectory
    .appendingPathComponent("shrunk-\(UUID().uuidString).\(png ? "png" : "jpg")")
  guard
    let destination = CGImageDestinationCreateWithURL(
      output as CFURL, type.identifier as CFString, 1, nil)
  else {
    throw MediaToolsError.failed("destination")
  }
  CGImageDestinationAddImage(
    destination, image,
    [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
  guard CGImageDestinationFinalize(destination) else {
    throw MediaToolsError.failed(png ? "png" : "jpeg")
  }
  let size = (try? FileManager.default.attributesOfItem(atPath: output.path)[.size] as? Int) ?? 0
  return [
    "height": image.height,
    "size": size,
    "uri": output.absoluteString,
    "width": image.width,
  ]
}
