import ExpoModulesCore

/// Vera's media tools: shrinking photos and videos before they're sent,
/// and showing a file in the system's viewer. The app loads it optionally,
/// so builds without it send media as picked and open files in a browser.
public class MediaToolsModule: Module {
  private let preview = FilePreview()
  private let picker = LibraryPicker()
  private let uploads = FileUploads()

  public func definition() -> ModuleDefinition {
    Name("VeraMediaTools")
    Events("onProgress", "onPickProgress", "onPickReady", "onPickFailed", "onUploadProgress")

    OnCreate {
      self.uploads.onProgress = { [weak self] id, sent in
        self?.sendEvent("onUploadProgress", ["id": id, "sent": Double(sent)])
      }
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

    // Sends a file as a request's body with progress (FileUploads).
    AsyncFunction("uploadFileAsync") { (options: UploadOptions, promise: Promise) in
      self.uploads.upload(options) { result in
        switch result {
        case let .success((status, body)): promise.resolve(["body": body, "status": status])
        case let .failure(error): promise.reject("ERR_UPLOAD", error.localizedDescription)
        }
      }
    }

    AsyncFunction("posterAsync") { (uri: String, maxSide: Int, promise: Promise) in
      Task {
        do {
          promise.resolve(try await videoPoster(uri: uri, maxSide: maxSide))
        } catch {
          promise.reject("ERR_VIDEO_POSTER", "\(error)")
        }
      }
    }

    AsyncFunction("shrinkImageAsync") { (options: ImageOptions) -> [String: Any] in
      try shrinkImage(options)
    }

    AsyncFunction("shrinkEmojiAsync") { (options: ImageOptions) -> [String: Any] in
      try shrinkEmoji(options)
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
