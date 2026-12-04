import AVFoundation

/// A video's first frame as a JPEG no bigger than `maxSide`, upright, for
/// its poster. AVFoundation turns HDR (as iPhones record) into an ordinary
/// picture.
func videoPoster(uri: String, maxSide: Int) async throws -> [String: Any] {
  let generator = AVAssetImageGenerator(asset: AVURLAsset(url: fileURL(uri)))
  generator.appliesPreferredTrackTransform = true
  generator.maximumSize = CGSize(width: maxSide, height: maxSide)
  let (image, _) = try await generator.image(at: .zero)
  return try writeJPEG(image, quality: 0.8)
}
