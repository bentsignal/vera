package chat.vera.messagelist

import android.annotation.SuppressLint
import android.content.Context
import android.text.Editable
import android.text.Spanned
import android.text.TextWatcher
import android.view.View
import android.widget.EditText
import com.facebook.react.uimanager.util.ReactFindViewUtil
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.util.WeakHashMap

/**
 * Says which custom emoji the message field (`field`, its `nativeID`)
 * draws: no size or drawing of its own, beside the field.
 */
@SuppressLint("ViewConstructor")
class FieldEmojiView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  internal var field = ""
  internal var emoji: Map<Char, String> = emptyMap()

  internal fun update() = FieldEmoji.update(this)

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    update()
  }
}

/**
 * Custom emoji in the message field: each is a private use character
 * there (JavaScript's `field-emoji-text.ts`), drawn as its image
 * (`InlineEmojiSpan`), so the cursor and deleting take it as one.
 */
internal object FieldEmoji {
  /** Each emoji's image, by its character. */
  private var urls: Map<Char, String> = emptyMap()
  private val watched = WeakHashMap<EditText, Unit>()
  private val listening = HashSet<String>()

  fun update(view: FieldEmojiView) {
    urls = view.emoji
    val field = view.field
    if (field.isEmpty()) return
    if (listening.add(field)) {
      // Fields mounted later, as a thread's over a conversation's.
      ReactFindViewUtil.addViewsListener({ found, _ -> watch(found) }, setOf(field))
    }
    (view.parent as? View)?.let { parent -> ReactFindViewUtil.findView(parent, field)?.let(::watch) }
    for (text in watched.keys.toList()) decorate(text)
  }

  private fun watch(view: View) {
    if (view !is EditText || watched.containsKey(view)) return
    watched[view] = Unit
    view.addTextChangedListener(
      object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
        override fun afterTextChanged(s: Editable?) = decorate(view)
      },
    )
    decorate(view)
  }

  private fun decorate(view: EditText) {
    val text = view.text ?: return
    for (span in text.getSpans(0, text.length, InlineEmojiSpan::class.java)) text.removeSpan(span)
    if (urls.isEmpty()) return
    for (index in text.indices) {
      val url = urls[text[index]] ?: continue
      val span = InlineEmojiSpan(url).also { it.attach(view) }
      text.setSpan(span, index, index + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
  }
}
