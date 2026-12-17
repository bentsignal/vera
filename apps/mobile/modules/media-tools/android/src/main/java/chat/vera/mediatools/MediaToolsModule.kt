package chat.vera.mediatools

import androidx.media3.common.util.UnstableApi
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Vera's media tools: shrinking photos and videos before they're sent, and
 * showing a file in the system's viewer. The app loads it optionally, so
 * builds without it send media as picked and open files in a browser.
 */
@UnstableApi
class MediaToolsModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw CodedException("ERR_MEDIA_TOOLS", "No context", null)

  private val picker = LibraryPicker(
    onProgress = { id, fraction -> sendEvent("onPickProgress", mapOf("fraction" to fraction, "id" to id)) },
    onReady = { id, file -> sendEvent("onPickReady", mapOf("file" to file, "id" to id)) },
    onFailed = { id, message -> sendEvent("onPickFailed", mapOf("id" to id, "message" to message)) },
  )

  override fun definition() = ModuleDefinition {
    Name("VeraMediaTools")
    Events("onProgress", "onPickProgress", "onPickReady", "onPickFailed")

    // Opens the system photo picker; answers as soon as it closes (see
    // LibraryPicker), with an empty list when cancelled, or null on a phone
    // without it.
    AsyncFunction("pickLibraryAsync") { limit: Int, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null || !picker.available()) {
        promise.resolve(null)
      } else {
        picker.present(activity, limit, promise)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancelPickAsync") { id: String ->
      picker.cancel(id)
    }

    OnActivityResult { _, payload ->
      picker.onResult(context, payload.requestCode, payload.resultCode, payload.data)
    }

    AsyncFunction("shrinkVideoAsync") { options: VideoOptions, promise: Promise ->
      shrinkVideo(context, options, promise) { fraction ->
        sendEvent("onProgress", mapOf("id" to options.id, "fraction" to fraction))
      }
    }

    AsyncFunction("posterAsync") { uri: String, maxSide: Int, promise: Promise ->
      videoPoster(context, uri, maxSide, promise)
    }

    AsyncFunction("shrinkImageAsync") { options: ImageOptions ->
      shrinkImage(context, options)
    }

    AsyncFunction("shrinkEmojiAsync") { options: ImageOptions ->
      shrinkEmoji(context, options)
    }

    AsyncFunction("previewFileAsync") { uri: String ->
      previewFile(context, uri)
    }
  }
}
