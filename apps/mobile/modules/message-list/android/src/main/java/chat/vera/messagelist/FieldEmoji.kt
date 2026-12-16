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

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    FieldEmoji.remove(this)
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
  /**
   * Every message field's list: a thread's composer over a conversation's,
   * or one conversation's under another's.
   */
  private val lists = WeakHashMap<FieldEmojiView, Unit>()
  private val listening = HashSet<String>()

  /**
   * Every field draws the emoji of every list: a character is the same
   * emoji in all of them, and one composer's list alone would leave
   * another's emoji blank.
   */
  fun update(view: FieldEmojiView) {
    lists[view] = Unit
    gather()
    val field = view.field
    if (field.isEmpty()) return
    if (listening.add(field)) {
      // Fields mounted later, as a thread's over a conversation's.
      ReactFindViewUtil.addViewsListener({ found, _ -> watch(found) }, setOf(field))
    }
    (view.parent as? View)?.let { parent -> ReactFindViewUtil.findView(parent, field)?.let(::watch) }
  }

  fun remove(view: FieldEmojiView) {
    lists.remove(view)
    gather()
  }

  private fun gather() {
    val all = lists.keys.fold(emptyMap<Char, String>()) { all, list -> all + list.emoji }
    if (all == urls) return
    urls = all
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
    // React Native skips text watchers while it sets text from JavaScript
    // (`isSettingTextFromJS`), as when an emoji is picked from the sheet,
    // which left it blank until the next keystroke.
    view.viewTreeObserver.addOnPreDrawListener {
      if (!decorated(view)) decorate(view)
      true
    }
    decorate(view)
  }

  /** Whether every emoji in the field has its image span. */
  private fun decorated(view: EditText): Boolean {
    val text = view.text ?: return true
    val wanted = text.count { it in urls }
    return text.getSpans(0, text.length, InlineEmojiSpan::class.java).size == wanted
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
