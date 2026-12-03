package chat.vera.mediatools

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.transformer.ExperimentalFrameExtractor
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import java.io.File
import java.util.UUID
import kotlin.concurrent.thread

/**
 * A video's first frame as a JPEG no bigger than `maxSide`, upright, for
 * its poster. Android's frame grabber can't read every video (HDR from
 * the camera, often), so Media3's frame extractor, which turns HDR into an
 * ordinary picture, takes over when it fails.
 */
@UnstableApi
internal fun videoPoster(context: Context, uri: String, maxSide: Int, promise: Promise) {
  thread(name = "vera-poster") {
    val frame = try {
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(context, Uri.parse(uri))
        // The first frame, or the one a second in when the first won't read.
        retriever.getFrameAtTime(0, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: retriever.getFrameAtTime(1_000_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
      } finally {
        retriever.release()
      }
    } catch (error: Exception) {
      null
    }
    if (frame != null) {
      promise.resolve(posterFile(context, frame, maxSide))
      return@thread
    }
    Handler(Looper.getMainLooper()).post { extractPoster(context, uri, maxSide, promise, software = false) }
  }
}

@UnstableApi
private fun extractPoster(context: Context, uri: String, maxSide: Int, promise: Promise, software: Boolean) {
  val extractor = ExperimentalFrameExtractor(
    context,
    ExperimentalFrameExtractor.Configuration.Builder()
      .setMediaCodecSelector(if (software) readInSoftware else MediaCodecSelector.DEFAULT)
      .build(),
  )
  extractor.setMediaItem(MediaItem.fromUri(uri), listOf())
  val future = extractor.getFrame(0)
  future.addListener({
    try {
      val bitmap = future.get().bitmap
      thread(name = "vera-poster-write") { promise.resolve(posterFile(context, bitmap, maxSide)) }
    } catch (error: Exception) {
      // A hardware decoder that can't read it: once more in software.
      if (software) {
        promise.reject(CodedException("ERR_VIDEO_POSTER", error.message, error))
      } else {
        Handler(Looper.getMainLooper()).post { extractPoster(context, uri, maxSide, promise, software = true) }
      }
    } finally {
      extractor.release()
    }
  }, ContextCompat.getMainExecutor(context))
}

private fun posterFile(context: Context, frame: Bitmap, maxSide: Int): Map<String, Any> {
  val scale = minOf(1f, maxSide.toFloat() / maxOf(frame.width, frame.height))
  val scaled = if (scale < 1f) {
    Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt(), (frame.height * scale).toInt(), true)
  } else {
    frame
  }
  val output = File(context.cacheDir, "poster-${UUID.randomUUID()}.jpg")
  output.outputStream().use { scaled.compress(Bitmap.CompressFormat.JPEG, 80, it) }
  return mapOf(
    "height" to scaled.height,
    "size" to output.length().toDouble(),
    "uri" to Uri.fromFile(output).toString(),
    "width" to scaled.width,
  )
}
