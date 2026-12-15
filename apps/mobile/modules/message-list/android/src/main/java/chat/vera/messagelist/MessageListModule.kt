package chat.vera.messagelist

import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The native message list (src/features/native-list/native.ts loads it):
 * the module `MessageList`, its view, and `support`, what this binary
 * draws, which JavaScript checks before sending anything.
 */
class MessageListModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MessageList")

    Constant("support") {
      mapOf(
        "contractVersion" to CONTRACT_VERSION,
        "rowKinds" to ROW_KINDS,
        "blockTypes" to BLOCK_TYPES,
        // Beyond version 1's basics (see `NativeSupport.features`).
        "features" to FEATURES,
      )
    }

    // A sending item's progress, for its corner pie (UploadPies).
    AsyncFunction("setUploadProgress") { id: String, fraction: Double -> UploadPies.progress(id, fraction) }
    AsyncFunction("endUpload") { id: String, sent: Boolean -> UploadPies.end(id, sent) }

    // Expo aliases its FIRST View as the module default. Keep the list first.
    View(MessageListView::class) {
      Events("onEvent")

      Prop("rows") { view: MessageListView, rows: ReadableArray? -> view.setRows(rows) }
      Prop("theme") { view: MessageListView, theme: ReadableMap? -> view.setTheme(theme) }
      Prop("behavior") { view: MessageListView, behavior: ReadableMap? -> view.setBehavior(behavior) }
      Prop("composer") { view: MessageListView, composer: ReadableMap? -> view.setComposer(composer) }
      Prop("insets") { view: MessageListView, insets: ReadableMap? -> view.setInsets(insets) }
      Prop("keyboard") { view: MessageListView, keyboard: Boolean? -> view.setKeyboard(keyboard == true) }
      Prop("keyboardFrozen") { view: MessageListView, frozen: Boolean? -> view.setKeyboardFrozen(frozen == true) }
      Prop("alignTop") { view: MessageListView, alignTop: Boolean? -> view.setAlignTop(alignTop == true) }
      Prop("liftedRowId") { view: MessageListView, id: String? -> view.setLiftedRowId(id) }
      Prop("lift") { view: MessageListView, lift: ReadableMap? -> view.setLift(decodeLift(lift)) }
      Prop("initialRowId") { view: MessageListView, id: String? -> view.setInitialRowId(id) }
      // Rows this binary can't read are drawn as their fallback text, whatever the version.
      Prop("contractVersion") { _: MessageListView, _: Int? -> }

      OnViewDidUpdateProps { view: MessageListView -> view.commit() }

      AsyncFunction("scrollToLatest") { view: MessageListView, animated: Boolean? ->
        view.scrollToLatest(animated != false)
      }.runOnQueue(Queues.MAIN)

      AsyncFunction("benchFling") { view: MessageListView, speed: Double, ms: Double, promise: Promise ->
        view.benchFling(speed, ms, promise)
      }.runOnQueue(Queues.MAIN)

      AsyncFunction("landLift") { view: MessageListView, promise: Promise ->
        view.landLift(promise)
      }.runOnQueue(Queues.MAIN)

      AsyncFunction("scrollToRow") { view: MessageListView, rowId: String, animated: Boolean? ->
        view.scrollToRow(rowId, animated != false)
      }.runOnQueue(Queues.MAIN)
    }

    View(MessageListComposer::class) {
      Name("MessageListComposer")
      Prop("owner") { view: MessageListComposer, owner: String? -> view.owner = owner ?: "" }
      Prop("sequence") { view: MessageListComposer, sequence: Double? -> view.sequence = sequence?.takeIf { it.isFinite() && it >= 0 }?.toLong() ?: 0L }
    }

    // Which custom emoji the message field draws (FieldEmoji.kt).
    View(FieldEmojiView::class) {
      Name("MessageListFieldEmoji")
      Prop("field") { view: FieldEmojiView, field: String? -> view.field = field ?: "" }
      Prop("emoji") { view: FieldEmojiView, emoji: List<Map<String, String>>? ->
        view.emoji = emoji.orEmpty().mapNotNull { each ->
          val character = each["character"]?.singleOrNull() ?: return@mapNotNull null
          val url = each["url"] ?: return@mapNotNull null
          character to url
        }.toMap()
      }
      OnViewDidUpdateProps { view: FieldEmojiView -> view.update() }
    }
  }
}
