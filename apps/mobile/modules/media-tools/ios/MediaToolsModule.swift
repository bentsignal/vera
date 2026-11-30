import ExpoModulesCore

/// Vera's media tools: shrinking photos and videos before they're sent,
/// and showing a file in the system's viewer. The app loads it optionally,
/// so builds without it send media as picked and open files in a browser.
public class MediaToolsModule: Module {
  private let preview = FilePreview()
  private let picker = LibraryPicker()

  public func definition() -> ModuleDefinition {
    Name("VeraMediaTools")
    Events("onProgress", "onPickProgress", "onPickReady", "onPickFailed")

    OnCreate {
      self.picker.onProgress = { [weak self] id, fraction in
        self?.sendEvent("onPickProgress", ["fraction": fraction, "id": id])
      }
      self.picker.onReady = { [weak self] id, file in
        self?.sendEvent("onPickReady", ["file": file, "id": id])
      }
      self.picker.onFailed = { [weak self] id, message in
        self?.sendEvent("onPickFailed", ["id": id, "message": message])
      }
    }

    // Opens the photo library picker; answers as soon as it closes (see
    // LibraryPicker), with an empty list when cancelled.
    AsyncFunction("pickLibraryAsync") { (limit: Int, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      self.picker.present(limit: limit, from: presenter) { items in
        promise.resolve(items)
      }
    }.runOnQueue(.main)

    AsyncFunction("cancelPickAsync") { (id: String) in
      self.picker.cancel(id)
    }

    AsyncFunction("shrinkVideoAsync") { (options: VideoOptions, promise: Promise) in
      Task {
        do {
          let result = try await shrinkVideo(options) { [weak self] fraction in
            self?.sendEvent("onProgress", ["id": options.id, "fraction": fraction])
          }
          promise.resolve(result)
        } catch {
          promise.reject("ERR_VIDEO_SHRINK", "\(error)")
        }
      }
    }

    AsyncFunction("shrinkImageAsync") { (options: ImageOptions) -> [String: Any] in
      try shrinkImage(options)
    }

    AsyncFunction("previewFileAsync") { (uri: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(false)
        return
      }
      self.preview.show(fileURL(uri), from: presenter)
      promise.resolve(true)
    }.runOnQueue(.main)

    AsyncFunction("beginPreviewAsync") { (title: String) -> Bool in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        return false
      }
      self.preview.begin(title: title, from: presenter)
      return true
    }.runOnQueue(.main)

    AsyncFunction("cancelPreviewAsync") {
      self.preview.cancel()
    }.runOnQueue(.main)
  }
}
