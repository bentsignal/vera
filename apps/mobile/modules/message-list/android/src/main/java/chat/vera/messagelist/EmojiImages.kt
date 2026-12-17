package chat.vera.messagelist

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.os.SystemClock
import android.text.Spannable
import android.util.LruCache
import android.view.View
import android.widget.EditText
import com.bumptech.glide.Glide
import com.bumptech.glide.request.target.CustomTarget
import com.bumptech.glide.request.transition.Transition
import java.lang.ref.WeakReference

/**
 * Custom emoji images for reactions, which chips and tapbacks draw by
 * hand: each decoded once at the size it's drawn, and kept for the next
 * row that shows it. A view asking for one that isn't ready is redrawn
 * when it is, fading in; one that can't load is drawn by its label
 * instead.
 */
internal object EmojiImages {
  private val ready = LruCache<String, Bitmap>(96)
  private val failed = HashSet<String>()
  private val waiting = HashMap<String, MutableList<WeakReference<View>>>()
  /** When each image that's still fading in loaded. */
  private val loadedAt = HashMap<String, Long>()
  private const val FADE_MS = 180f
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

  private fun key(url: String, size: Int) = "$size $url"

  /** Whether `url` couldn't load: draw the reaction's label. */
  fun failed(url: String, size: Int) = key(url, size) in failed

  /** The image at `size` pixels, or null while it loads (then `view` redraws). */
  fun get(view: View, url: String, size: Int): Bitmap? {
    if (size <= 0) return null
    val key = key(url, size)
    ready.get(key)?.let { return it }
    if (key in failed) return null
    waiting[key]?.let {
      it.add(WeakReference(view))
      return null
    }
    waiting[key] = mutableListOf(WeakReference(view))
    Glide.with(view.context.applicationContext)
      .asBitmap()
      .load(url)
      .fitCenter()
      .into(object : CustomTarget<Bitmap>(size, size) {
        override fun onResourceReady(resource: Bitmap, transition: Transition<in Bitmap>?) {
          // A copy of its own: Glide may reuse the one it hands over.
          ready.put(key, resource.copy(resource.config ?: Bitmap.Config.ARGB_8888, false))
          loadedAt[key] = SystemClock.uptimeMillis()
          redraw(key)
        }

        override fun onLoadFailed(errorDrawable: Drawable?) {
          failed.add(key)
          redraw(key)
        }

        override fun onLoadCleared(placeholder: Drawable?) {}
      })
    return null
  }

  /**
   * How opaque to draw an image (0 to 255): one that just loaded fades in,
   * and `view` draws again each frame until it's in. One already loaded
   * when its row showed draws in full at once.
   */
  fun opacity(view: View, url: String, size: Int): Int {
    val key = key(url, size)
    val at = loadedAt[key] ?: return 255
    val done = (SystemClock.uptimeMillis() - at) / FADE_MS
    if (done >= 1f) {
      loadedAt.remove(key)
      return 255
    }
    view.postOnAnimation {
      refreshSpans(view)
      view.invalidate()
    }
    return (done * 255).toInt().coerceIn(0, 255)
  }

  private fun redraw(key: String) {
    waiting.remove(key)?.forEach { ref ->
      ref.get()?.let {
        refreshSpans(it)
        it.requestLayout()
        it.invalidate()
      }
    }
  }

  /**
   * An editable field keeps its drawn text and redraws it only where the
   * text or a span changed, not on `invalidate()`, so an image that loads
   * after its emoji went in stayed blank until the next keystroke. Setting
   * each emoji's span again marks its text to redraw.
   */
  private fun refreshSpans(view: View) {
    // Only a field: setting a span again lays out a list row again.
    val text = (view as? EditText)?.text as? Spannable ?: return
    for (span in text.getSpans(0, text.length, InlineEmojiSpan::class.java)) {
      text.setSpan(span, text.getSpanStart(span), text.getSpanEnd(span), text.getSpanFlags(span))
    }
  }

  /** Draws `bitmap` fitted into the square of `size` centered at (cx, cy). */
  fun draw(canvas: Canvas, bitmap: Bitmap, cx: Float, cy: Float, size: Float, alpha: Int = 255) {
    val scale = minOf(size / bitmap.width, size / bitmap.height)
    val w = bitmap.width * scale
    val h = bitmap.height * scale
    paint.alpha = alpha
    canvas.drawBitmap(bitmap, null, RectF(cx - w / 2f, cy - h / 2f, cx + w / 2f, cy + h / 2f), paint)
  }
}
