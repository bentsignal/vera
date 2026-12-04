import AVFoundation
import ImageIO
import PhotosUI
import UniformTypeIdentifiers

/// The photo library picker for attachments. It answers the moment it
/// closes, with what was picked, then copies each item over (downloading
/// it from iCloud first when it has to), reporting progress, so the app
/// can show it straight away and turn a long video away as soon as it
/// knows. No photo library permission is needed.
final class LibraryPicker: NSObject, PHPickerViewControllerDelegate {
  /// Called with each picked item's progress (0 to 1, or -1 when the
  /// system can't say), once it's ready, or when it failed.
  var onProgress: ((String, Double) -> Void)?
  var onReady: ((String, [String: Any]) -> Void)?
  var onFailed: ((String, String) -> Void)?

  private var answer: (([[String: Any]]) -> Void)?
  private var loads: [String: Progress] = [:]
  private var watches: [String: NSKeyValueObservation] = [:]
  private let lock = NSLock()

  func present(limit: Int, from presenter: UIViewController, answer: @escaping ([[String: Any]]) -> Void) {
    var configuration = PHPickerConfiguration()
    configuration.selectionLimit = max(1, limit)
    configuration.selection = .ordered
    configuration.filter = .any(of: [.images, .videos])
    // The library's own file, not a converted copy (see attachments.ts).
    configuration.preferredAssetRepresentationMode = .current
    let picker = PHPickerViewController(configuration: configuration)
    picker.delegate = self
    self.answer = answer
    presenter.present(picker, animated: true)
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    let items = results.map { result -> [String: Any] in
      let provider = result.itemProvider
      let video = provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier)
      let id = UUID().uuidString
      load(id: id, provider: provider, video: video)
      return [
        "id": id,
        "kind": video ? "video" : "image",
        "name": provider.suggestedName ?? (video ? "video" : "photo"),
      ]
    }
    answer?(items)
    answer = nil
  }

  /// Stops copying an item over, and forgets it.
  func cancel(_ id: String) {
    lock.lock()
    let progress = loads.removeValue(forKey: id)
    watches.removeValue(forKey: id)?.invalidate()
    lock.unlock()
    progress?.cancel()
  }

  private func load(id: String, provider: NSItemProvider, video: Bool) {
    let type = video ? UTType.movie.identifier : UTType.image.identifier
    let progress = provider.loadFileRepresentation(forTypeIdentifier: type) { [weak self] url, error in
      guard let self else { return }
      self.lock.lock()
      let wanted = self.loads.removeValue(forKey: id) != nil
      self.watches.removeValue(forKey: id)?.invalidate()
      self.lock.unlock()
      guard wanted else { return }
      guard let url else {
        self.onFailed?(id, error?.localizedDescription ?? "Couldn't load it")
        return
      }
      // The system deletes `url` when this returns, so it's copied first.
      let copy = FileManager.default.temporaryDirectory
        .appendingPathComponent("picked-\(UUID().uuidString).\(url.pathExtension.lowercased())")
      do {
        try FileManager.default.copyItem(at: url, to: copy)
        self.onReady?(id, describe(copy, video: video))
      } catch {
        self.onFailed?(id, error.localizedDescription)
      }
    }
    lock.lock()
    loads[id] = progress
    // Reported in steps of 2% at most; -1 once while there's no telling.
    var last: Double?
    watches[id] = progress.observe(\.fractionCompleted, options: [.initial]) { [weak self] progress, _ in
      let fraction = progress.isIndeterminate ? -1 : progress.fractionCompleted
      if let last, fraction == last || (fraction >= 0 && fraction < 1 && fraction - last < 0.02) {
        return
      }
      last = fraction
      self?.onProgress?(id, fraction)
    }
    lock.unlock()
  }
}

private func describe(_ url: URL, video: Bool) -> [String: Any] {
  var info: [String: Any] = [
    "mimeType": UTType(filenameExtension: url.pathExtension)?.preferredMIMEType
      ?? (video ? "video/quicktime" : "image/jpeg"),
    "size": (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? Int) ?? 0,
    "uri": url.absoluteString,
  ]
  if video {
    let asset = AVURLAsset(url: url)
    info["durationMs"] = asset.duration.seconds.isFinite ? asset.duration.seconds * 1000 : nil
    if let track = asset.tracks(withMediaType: .video).first {
      let size = track.naturalSize.applying(track.preferredTransform)
      info["width"] = Int(abs(size.width))
      info["height"] = Int(abs(size.height))
    }
  } else if let source = CGImageSourceCreateWithURL(url as CFURL, nil),
    let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
  {
    let width = properties[kCGImagePropertyPixelWidth] as? Int ?? 0
    let height = properties[kCGImagePropertyPixelHeight] as? Int ?? 0
    // Orientations 5 to 8 turn the picture on its side.
    let sideways = (properties[kCGImagePropertyOrientation] as? Int ?? 1) >= 5
    info["width"] = sideways ? height : width
    info["height"] = sideways ? width : height
  }
  return info
}
