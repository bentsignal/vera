import ExpoModulesCore

/// The native message list: the module `MessageList` and its view. See
/// src/features/native-list/contract.ts and native.ts.
public class MessageListModule: Module {
  /// Bump with `CONTRACT_VERSION` in contract.ts.
  static let contractVersion = 1
  static let rowKinds = ["message", "header", "notice", "typing", "custom"]
  static let blockTypes = ["text", "media", "file", "linkCard", "quote", "deleted"]
  /// What this binary does beyond version 1's basics (contract.ts,
  /// `NativeSupport.features`).
  static let features = ["lift", "customRows", "benchFling", "uploadPie", "inlineEmoji", "fieldEmoji"]

  public func definition() -> ModuleDefinition {
    let composerReady = ComposerMounts.prepare(context: appContext)
    Name("MessageList")

    Constant("support") { () -> [String: Any] in
      [
        "contractVersion": Self.contractVersion,
        "rowKinds": Self.rowKinds,
        "blockTypes": Self.blockTypes,
        "features": Self.features + (composerReady ? ["composerLayout"] : []),
      ]
    }

    // A sending item's progress, for its corner pie (UploadPies).
    AsyncFunction("setUploadProgress") { (id: String, fraction: Double) in
      UploadPies.shared.progress(id, fraction)
    }.runOnQueue(.main)
    AsyncFunction("endUpload") { (id: String, sent: Bool) in
      UploadPies.shared.end(id, sent: sent)
    }.runOnQueue(.main)

    View(MessageListView.self) {
      Events("onEvent")

      Prop("rows") { (view: MessageListView, rows: [[String: Any]]?) in
        view.setRows(rows ?? [])
      }
      Prop("theme") { (view: MessageListView, theme: [String: Any]?) in
        view.setTheme(theme)
      }
      Prop("behavior") { (view: MessageListView, behavior: [String: Any]?) in
        view.setBehavior(behavior)
      }
      Prop("insets") { (view: MessageListView, insets: [String: Any]?) in
        view.setInsets(insets)
      }
      Prop("composer") { (view: MessageListView, composer: [String: Any]?) in
        view.setComposer(composer)
      }
      Prop("keyboard") { (view: MessageListView, keyboard: Bool?) in
        view.setKeyboard(keyboard ?? true)
      }
      Prop("liftedRowId") { (view: MessageListView, id: String?) in
        view.setLiftedRowId(id)
      }
      Prop("keyboardFrozen") { (view: MessageListView, frozen: Bool?) in
        view.setKeyboardFrozen(frozen ?? false)
      }
      Prop("alignTop") { (view: MessageListView, top: Bool?) in
        view.setAlignTop(top ?? false)
      }
      Prop("lift") { (view: MessageListView, lift: [String: Any]?) in
        view.setLift(lift)
      }
      Prop("initialRowId") { (view: MessageListView, id: String?) in
        view.setInitialRowId(id)
      }
      Prop("contractVersion") { (_: MessageListView, _: Int?) in
        // JavaScript checks `support` before sending anything; nothing to do.
      }

      OnViewDidUpdateProps { view in
        view.propsDidUpdate()
      }

      AsyncFunction("scrollToLatest") { (view: MessageListView, animated: Bool?) in
        view.scrollToLatest(animated: animated ?? true)
      }.runOnQueue(.main)

      AsyncFunction("scrollToRow") { (view: MessageListView, rowId: String, animated: Bool?) in
        view.scrollToRow(rowId, animated: animated ?? true)
      }.runOnQueue(.main)

      AsyncFunction("benchFling") { (view: MessageListView, speed: Double, ms: Double, promise: Promise) in
        view.benchFling(speed: speed, ms: ms) { result in promise.resolve(result) }
      }.runOnQueue(.main)
    }

    View(MessageListComposerView.self) {
      ViewName("MessageListComposer")
      Prop("owner") { (view: MessageListComposerView, owner: String?) in
        view.owner = owner ?? ""
      }
      Prop("sequence") { (view: MessageListComposerView, sequence: Double?) in
        let value = sequence ?? 0
        view.sequence = value.isFinite && value >= 0 && value.rounded() == value && value < Double(Int.max) ? Int(value) : -1
      }
    }

    // Which custom emoji the message field draws (FieldEmoji.swift).
    View(FieldEmojiView.self) {
      ViewName("MessageListFieldEmoji")
      Prop("field") { (view: FieldEmojiView, field: String?) in
        view.field = field ?? ""
      }
      Prop("emoji") { (view: FieldEmojiView, emoji: [[String: String]]?) in
        var urls: [String: URL] = [:]
        for each in emoji ?? [] {
          if let character = each["character"], let url = each["url"].flatMap(URL.init(string:)) { urls[character] = url }
        }
        view.emoji = urls
      }
      OnViewDidUpdateProps { view in
        FieldEmoji.update(field: view.field, emoji: view.emoji, beside: view)
      }
    }

    // A custom row's React content, as a child of the list (CustomRows.swift).
    View(CustomRowView.self) {
      ViewName("MessageListRow")
      Prop("rowId") { (view: CustomRowView, rowId: String?) in
        view.rowId = rowId ?? ""
      }
    }
  }
}
