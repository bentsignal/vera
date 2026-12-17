import ExpoModulesCore
import ObjectiveC
import UIKit

/// Says which custom emoji the message field (`field`, its `nativeID`)
/// draws: no size or drawing of its own, beside the field.
final class FieldEmojiView: ExpoView {
  var field = ""
  var emoji: [String: URL] = [:]

  override func didMoveToSuperview() {
    super.didMoveToSuperview()
    if superview == nil {
      FieldEmoji.remove(self)
    } else if !field.isEmpty {
      FieldEmoji.update(self)
    }
  }
}

// Custom emoji in the message field. Each is a private use character there
// (JavaScript's `field-emoji-text.ts`), so the cursor and deleting take it
// as one; the character is made clear and as wide as the image, and the
// image is laid over it.
//
// The characters are styled while the text view processes each edit (its
// text storage's delegate), before React Native copies the text to
// measure the field, so the field is as tall as what it draws. The
// images are placed once it's laid out. React Native doesn't say which
// text view is the field, so this looks at each one that begins editing
// or has text set, for the field's `nativeID`.

enum FieldEmoji {
  fileprivate static var field = ""
  fileprivate static var urls: [String: URL] = [:]
  private static let fields = NSHashTable<UITextView>.weakObjects()
  /// Every message field's list: a thread's composer over a
  /// conversation's, or one conversation's under another's.
  private static let lists = NSHashTable<FieldEmojiView>.weakObjects()
  private static var overlaysKey: UInt8 = 0
  private static var placing = false

  /// `list`'s superview holds its field. Every field draws the emoji of
  /// every list: a character is the same emoji in all of them, and one
  /// composer's list alone would leave another's emoji blank.
  static func update(_ list: FieldEmojiView) {
    field = list.field
    lists.add(list)
    gather()
    _ = installed
    // A field that took its text (a saved draft) before this knew to look.
    if let container = list.superview { textViews(in: container).forEach(found) }
  }

  static func remove(_ list: FieldEmojiView) {
    lists.remove(list)
    gather()
  }

  private static func gather() {
    var all: [String: URL] = [:]
    for list in lists.allObjects { all.merge(list.emoji) { _, latest in latest } }
    let changed = all != urls
    urls = all
    if changed { fields.allObjects.forEach(restyle) }
  }

  private static func textViews(in view: UIView) -> [UITextView] {
    if let text = view as? UITextView { return [text] }
    return view.subviews.flatMap(textViews)
  }

  private static let installed: Void = {
    let center = NotificationCenter.default
    for name in [UITextView.textDidChangeNotification, UITextView.textDidBeginEditingNotification] {
      center.addObserver(forName: name, object: nil, queue: .main) { note in
        if let view = note.object as? UITextView { found(view) }
      }
    }
    center.addObserver(forName: InlineEmoji.loaded, object: nil, queue: .main) { _ in
      for view in fields.allObjects { place(view, fadeIn: true) }
    }
    hookSetAttributedText()
  }()

  /// Starts drawing the field's emoji, if `view` is the field.
  private static func found(_ view: UITextView) {
    guard !field.isEmpty, !fields.contains(view), isField(view) else {
      if fields.contains(view) { schedulePlacing() }
      return
    }
    fields.add(view)
    view.textStorage.delegate = StorageDelegate.shared
    StorageDelegate.shared.views.setObject(view, forKey: view.textStorage)
    restyle(view)
  }

  private static func hookSetAttributedText() {
    guard let cls = NSClassFromString("RCTUITextView") else { return }
    let selector = NSSelectorFromString("setAttributedText:")
    guard let method = class_getInstanceMethod(cls, selector) else { return }
    typealias Setter = @convention(c) (AnyObject, Selector, NSAttributedString?) -> Void
    let original = unsafeBitCast(method_getImplementation(method), to: Setter.self)
    let replacement: @convention(block) (UITextView, NSAttributedString?) -> Void = { view, text in
      original(view, selector, text)
      found(view)
    }
    let imp = imp_implementationWithBlock(replacement)
    if !class_addMethod(cls, selector, imp, method_getTypeEncoding(method)) {
      method_setImplementation(method, imp)
    }
  }

  /// Whether the text view is the field's. The `nativeID` is on its
  /// component view, a superview.
  private static func isField(_ view: UIView) -> Bool {
    let getter = NSSelectorFromString("nativeId")
    var ancestor = view.superview
    for _ in 0..<3 {
      guard let current = ancestor else { return false }
      if current.responds(to: getter), current.perform(getter)?.takeUnretainedValue() as? String == field {
        return true
      }
      ancestor = current.superview
    }
    return false
  }

  /// Styles the text the field already holds, as an edit would.
  private static func restyle(_ view: UITextView) {
    let storage = view.textStorage
    storage.beginEditing()
    storage.edited(.editedAttributes, range: NSRange(location: 0, length: storage.length), changeInLength: 0)
    storage.endEditing()
    schedulePlacing()
  }

  /// The field's own text color, which drawn-over letters go back to.
  private static func textColor(_ view: UITextView) -> UIColor {
    let getter = NSSelectorFromString("defaultTextAttributes")
    if view.responds(to: getter),
       let attributes = view.value(forKey: "defaultTextAttributes") as? [NSAttributedString.Key: Any],
       let color = attributes[.foregroundColor] as? UIColor
    {
      return color
    }
    return view.textColor ?? .label
  }

  /// The custom emoji the text writes, by where.
  private static func emojiIn(_ text: NSString) -> [(range: NSRange, url: URL)] {
    if urls.isEmpty { return [] }
    var found: [(range: NSRange, url: URL)] = []
    for index in 0..<text.length {
      let unit = text.character(at: index)
      guard (0xE000...0xF8FF).contains(unit),
            let url = urls[String(utf16CodeUnits: [unit], count: 1)] else { continue }
      found.append((NSRange(location: index, length: 1), url))
    }
    return found
  }

  private static func side(_ font: UIFont) -> CGFloat { (font.pointSize * InlineEmoji.scale).rounded() }
  private static func width(_ font: UIFont) -> CGFloat { side(font) + font.pointSize * 0.16 }

  private static func font(_ storage: NSTextStorage, at index: Int, _ view: UITextView) -> UIFont {
    storage.attribute(.font, at: index, effectiveRange: nil) as? UIFont
      ?? view.font ?? .preferredFont(forTextStyle: .body)
  }

  /// Makes each emoji's letters clear and as wide as its image, and puts
  /// back what an earlier pass changed. Only attributes: it runs while
  /// the text view processes an edit.
  fileprivate static func style(_ storage: NSTextStorage, in view: UITextView) {
    let whole = NSRange(location: 0, length: storage.length)
    let color = textColor(view)
    storage.removeAttribute(.kern, range: whole)
    storage.enumerateAttribute(.foregroundColor, in: whole) { value, range, _ in
      if let each = value as? UIColor, each == .clear {
        storage.addAttribute(.foregroundColor, value: color, range: range)
      }
    }
    let text = storage.string as NSString
    for emoji in emojiIn(text) {
      let font = font(storage, at: emoji.range.location, view)
      let natural = text.substring(with: emoji.range).size(withAttributes: [.font: font]).width
      storage.addAttributes(
        [.foregroundColor: UIColor.clear, .kern: (width(font) - natural) / CGFloat(emoji.range.length)],
        range: emoji.range
      )
    }
    schedulePlacing()
  }

  private static func schedulePlacing() {
    if placing { return }
    placing = true
    DispatchQueue.main.async {
      placing = false
      fields.allObjects.forEach(place)
    }
  }

  /// Lays each emoji's image over its letters, reusing the views last used,
  /// and keeps what's typed next from looking like an emoji's letters.
  private static func place(_ view: UITextView) {
    place(view, fadeIn: false)
  }

  /// `fadeIn`: an image that just loaded fades in over its empty place.
  private static func place(_ view: UITextView, fadeIn: Bool) {
    let storage = view.textStorage
    let drawn = emojiIn(storage.string as NSString)
    let layout = Layout(view)
    var overlays = objc_getAssociatedObject(view, &overlaysKey) as? [UIImageView] ?? []
    while overlays.count > drawn.count { overlays.removeLast().removeFromSuperview() }
    while overlays.count < drawn.count {
      let image = UIImageView()
      image.contentMode = .scaleAspectFit
      image.isUserInteractionEnabled = false
      view.addSubview(image)
      overlays.append(image)
    }
    for (image, emoji) in zip(overlays, drawn) {
      let font = font(storage, at: emoji.range.location, view)
      let line = layout.rect(emoji.range)
      let side = side(font)
      image.isHidden = line.isNull || line.isEmpty
      let loaded = InlineEmoji.image(emoji.url, side: side)
      if fadeIn, image.image == nil, loaded != nil {
        UIView.transition(with: image, duration: InlineEmoji.fade, options: .transitionCrossDissolve) {
          image.image = loaded
        }
      } else {
        image.image = loaded
      }
      image.frame = CGRect(
        x: line.minX + (width(font) - side) / 2,
        y: line.midY - side / 2,
        width: side,
        height: side
      )
    }
    objc_setAssociatedObject(view, &overlaysKey, overlays, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
    var typing = view.typingAttributes
    if typing[.kern] != nil || (typing[.foregroundColor] as? UIColor) == .clear {
      typing[.kern] = nil
      typing[.foregroundColor] = textColor(view)
      view.typingAttributes = typing
    }
  }
}

/// The field's text laid out on its own, at the field's width, to find
/// where each emoji is drawn. The text view's own layout can't be asked:
/// it lays out lazily, and answered with the letters' old widths.
private struct Layout {
  let manager = NSLayoutManager()
  let container: NSTextContainer
  let storage: NSTextStorage
  let inset: UIEdgeInsets

  init(_ view: UITextView) {
    storage = NSTextStorage(attributedString: view.textStorage)
    container = NSTextContainer(size: CGSize(width: view.textContainer.size.width, height: .greatestFiniteMagnitude))
    container.lineFragmentPadding = view.textContainer.lineFragmentPadding
    inset = view.textContainerInset
    manager.addTextContainer(container)
    storage.addLayoutManager(manager)
  }

  /// Where `range` is drawn in the text view, on its first line.
  func rect(_ range: NSRange) -> CGRect {
    let glyphs = manager.glyphRange(forCharacterRange: range, actualCharacterRange: nil)
    var first = CGRect.null
    manager.enumerateEnclosingRects(
      forGlyphRange: glyphs,
      withinSelectedGlyphRange: NSRange(location: NSNotFound, length: 0),
      in: container
    ) { rect, stop in
      first = rect
      stop.pointee = true
    }
    return first.offsetBy(dx: inset.left, dy: inset.top)
  }
}

/// Styles the field's emoji as each edit is processed (`FieldEmoji.style`).
private final class StorageDelegate: NSObject, NSTextStorageDelegate {
  static let shared = StorageDelegate()
  /// Each field's text view, by its text storage (by identity: a text
  /// storage's hash follows its text).
  let views = NSMapTable<NSTextStorage, UITextView>(
    keyOptions: [.weakMemory, .objectPointerPersonality],
    valueOptions: .weakMemory
  )

  func textStorage(
    _ textStorage: NSTextStorage,
    willProcessEditing editedMask: NSTextStorage.EditActions,
    range editedRange: NSRange,
    changeInLength delta: Int
  ) {
    // Not while the keyboard is composing (marked text), which changing
    // attributes would interrupt.
    guard let view = views.object(forKey: textStorage), view.markedTextRange == nil else { return }
    FieldEmoji.style(textStorage, in: view)
  }
}
