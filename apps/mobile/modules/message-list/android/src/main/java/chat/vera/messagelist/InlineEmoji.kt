package chat.vera.messagelist

import android.graphics.Canvas
import android.graphics.Paint
import android.text.Spanned
import android.text.style.ReplacementSpan
import android.view.View
import java.lang.ref.WeakReference
import kotlin.math.roundToInt

/**
 * A custom emoji in a message's text, in place of its `:name:`: its image,
 * a little taller than the letters around it, on the line's metrics so
 * the line keeps its height. The text view it's in redraws once the image
 * loads (`attach`); until then it leaves the space empty, and an image
 * that can't load shows its `:name:`.
 */
internal class InlineEmojiSpan(private val url: String) : ReplacementSpan() {
  private var host: WeakReference<View>? = null

  fun attach(view: View) {
    host = WeakReference(view)
  }

  private fun side(paint: Paint) = (paint.textSize * SCALE).roundToInt()

  override fun getSize(paint: Paint, text: CharSequence?, start: Int, end: Int, fm: Paint.FontMetricsInt?): Int {
    if (fm != null) {
      val own = paint.fontMetricsInt
      fm.ascent = own.ascent
      fm.descent = own.descent
      fm.top = own.top
      fm.bottom = own.bottom
    }
    val side = side(paint)
    if (EmojiImages.failed(url, side) && text != null) {
      return paint.measureText(text, start, end).roundToInt()
    }
    return side + (paint.textSize * GAP).roundToInt()
  }

  override fun draw(
    canvas: Canvas,
    text: CharSequence?,
    start: Int,
    end: Int,
    x: Float,
    top: Int,
    y: Int,
    bottom: Int,
    paint: Paint,
  ) {
    val side = side(paint)
    val view = host?.get()
    if (EmojiImages.failed(url, side) || view == null) {
      if (text != null) canvas.drawText(text, start, end, x, y.toFloat(), paint)
      return
    }
    val bitmap = EmojiImages.get(view, url, side) ?: return
    // Within its line, which a fixed line height can make shorter than
    // the image (jumbo emoji).
    val drawn = minOf(side, bottom - top).toFloat()
    val gap = paint.textSize * GAP
    val opacity = EmojiImages.opacity(view, url, side)
    EmojiImages.draw(canvas, bitmap, x + gap / 2f + side / 2f, (top + bottom) / 2f, drawn, opacity)
  }

  companion object {
    /** How much of the font's size an emoji's image fills. */
    private const val SCALE = 1.2f
    /** Space around it, as a share of the font's size. */
    private const val GAP = 0.08f

    /** Points every inline emoji in `text` at `view`, to redraw it. */
    fun attachAll(text: CharSequence?, view: View) {
      if (text !is Spanned) return
      for (span in text.getSpans(0, text.length, InlineEmojiSpan::class.java)) span.attach(view)
    }
  }
}
