package chat.vera.mediatools

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import expo.modules.kotlin.Promise
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/**
 * The system photo picker for attachments. It answers the moment it
 * closes, with what was picked, then copies each item over (which may
 * mean downloading it from the cloud), reporting progress, so the app can
 * show it straight away and turn a long video away as soon as it knows.
 */
internal class LibraryPicker(
  private val onProgress: (String, Double) -> Unit,
  private val onReady: (String, Map<String, Any?>) -> Unit,
  private val onFailed: (String, String) -> Unit,
) {
  private var answer: Promise? = null
  private val cancelled = ConcurrentHashMap.newKeySet<String>()

  /** Whether this phone has the system photo picker (Android 13, or an update). */
  fun available() =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ||
      (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
        android.os.ext.SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2)

  fun present(activity: Activity, limit: Int, promise: Promise) {
    val intent = Intent(MediaStore.ACTION_PICK_IMAGES)
    if (limit > 1) {
      intent.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, minOf(limit, MediaStore.getPickImagesMaxLimit()))
    }
    answer = promise
    activity.startActivityForResult(intent, REQUEST_CODE)
  }

  fun onResult(context: Context, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != REQUEST_CODE) return
    val promise = answer ?: return
    answer = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.resolve(emptyList<Any>())
      return
    }
    val uris = buildList {
      val clips = data.clipData
      if (clips != null) {
        for (index in 0 until clips.itemCount) add(clips.getItemAt(index).uri)
      } else {
        data.data?.let(::add)
      }
    }
    val items = uris.map { uri ->
      val type = context.contentResolver.getType(uri) ?: ""
      val video = type.startsWith("video/")
      val id = UUID.randomUUID().toString()
      load(context, id, uri, type, video)
      mapOf("id" to id, "kind" to if (video) "video" else "image", "name" to nameOf(context, uri))
    }
    promise.resolve(items)
  }

  fun cancel(id: String) {
    cancelled.add(id)
  }

  private fun load(context: Context, id: String, uri: Uri, type: String, video: Boolean) {
    thread(name = "vera-pick-$id") {
      val extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(type) ?: if (video) "mp4" else "jpg"
      val copy = File(context.cacheDir, "picked-${UUID.randomUUID()}.$extension")
      try {
        val total = sizeOf(context, uri)
        onProgress(id, if (total > 0) 0.0 else -1.0)
        var copied = 0L
        var reported = 0.0
        context.contentResolver.openInputStream(uri)!!.use { input ->
          copy.outputStream().use { output ->
            val buffer = ByteArray(256 * 1024)
            while (true) {
              if (cancelled.remove(id)) {
                copy.delete()
                return@thread
              }
              val read = input.read(buffer)
              if (read < 0) break
              output.write(buffer, 0, read)
              copied += read
              if (total > 0) {
                val fraction = minOf(1.0, copied.toDouble() / total)
                if (fraction - reported >= 0.02) {
                  reported = fraction
                  onProgress(id, fraction)
                }
              }
            }
          }
        }
        if (cancelled.remove(id)) {
          copy.delete()
          return@thread
        }
        onReady(id, describe(copy, type, video))
      } catch (error: Exception) {
        copy.delete()
        if (!cancelled.remove(id)) onFailed(id, error.message ?: "Couldn't load it")
      }
    }
  }

  companion object {
    private const val REQUEST_CODE = 0x7e2a
  }
}

private fun nameOf(context: Context, uri: Uri): String =
  context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
    if (it.moveToFirst()) it.getString(0) else null
  } ?: (uri.lastPathSegment ?: "file")

private fun sizeOf(context: Context, uri: Uri): Long =
  context.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use {
    if (it.moveToFirst() && !it.isNull(0)) it.getLong(0) else 0L
  } ?: 0L

private fun describe(file: File, type: String, video: Boolean): Map<String, Any?> {
  val info = mutableMapOf<String, Any?>(
    "mimeType" to type.ifEmpty { if (video) "video/mp4" else "image/jpeg" },
    "size" to file.length().toDouble(),
    "uri" to Uri.fromFile(file).toString(),
  )
  if (video) {
    val retriever = MediaMetadataRetriever()
    try {
      retriever.setDataSource(file.path)
      val width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()
      val height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()
      val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
      info["durationMs"] = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()
      info["width"] = if (rotation % 180 == 0) width else height
      info["height"] = if (rotation % 180 == 0) height else width
    } finally {
      retriever.release()
    }
  } else {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, bounds)
    val orientation = ExifInterface(file.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    val sideways = orientation in setOf(
      ExifInterface.ORIENTATION_ROTATE_90,
      ExifInterface.ORIENTATION_ROTATE_270,
      ExifInterface.ORIENTATION_TRANSPOSE,
      ExifInterface.ORIENTATION_TRANSVERSE,
    )
    info["width"] = if (sideways) bounds.outHeight else bounds.outWidth
    info["height"] = if (sideways) bounds.outWidth else bounds.outHeight
  }
  return info
}
