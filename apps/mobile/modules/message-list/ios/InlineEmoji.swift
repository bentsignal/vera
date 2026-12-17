import SDWebImage
import UIKit

// Custom emoji in a message's text: an attachment in place of the
// `:name:`, a little taller than the letters around it. Images are
// decoded once at the size drawn and kept; text that drew one before it
// loaded draws again when it does, fading it in.

/// A custom emoji drawn in text.
final class InlineEmojiAttachment: NSTextAttachment {
  let url: URL

  init(url: URL, font: UIFont) {
    self.url = url
    super.init(data: nil, ofType: nil)
    let side = (font.pointSize * InlineEmoji.scale).rounded()
    // Centered on the letters: between the baseline and the cap height.
    let y = (font.capHeight - side) / 2
    bounds = CGRect(x: 0, y: y, width: side, height: side)
    image = InlineEmoji.image(url, side: side) ?? InlineEmoji.blank
  }

  required init?(coder: NSCoder) { fatalError() }
}

enum InlineEmoji {
  /// How much of the font's size an emoji's image fills.
  static let scale: CGFloat = 1.2
  /// Posted on the main thread when an image loads; text views draw again.
  static let loaded = Notification.Name("veraInlineEmojiLoaded")
  static let blank = UIImage()
  /// Seconds an image that loaded after its text showed takes to fade in.
  static let fade: TimeInterval = 0.18

  private static let cache = NSCache<NSString, UIImage>()
  private static var loading = Set<String>()

  private static func key(_ url: URL, _ side: CGFloat) -> String { "\(side) \(url.absoluteString)" }

  /// The image at `side` points, or nil while it loads.
  static func image(_ url: URL, side: CGFloat) -> UIImage? {
    let key = key(url, side)
    if let image = cache.object(forKey: key as NSString) { return image }
    guard !loading.contains(key) else { return nil }
    loading.insert(key)
    let size = CGSize(width: side, height: side)
    SDWebImageManager.shared.loadImage(with: url, options: Images.options, context: Images.context(size), progress: nil) { image, _, _, _, finished, _ in
      guard finished else { return }
      DispatchQueue.main.async {
        loading.remove(key)
        guard let image else { return }
        cache.setObject(image, forKey: key as NSString)
        NotificationCenter.default.post(name: loaded, object: url)
      }
    }
    return nil
  }

  /// Puts loaded images into `text`'s emoji that were drawn without one.
  /// Whether any changed.
  @discardableResult
  static func fill(_ text: NSAttributedString) -> Bool {
    var changed = false
    text.enumerateAttribute(.attachment, in: NSRange(location: 0, length: text.length)) { value, _, _ in
      guard let emoji = value as? InlineEmojiAttachment, emoji.image === blank,
            let image = image(emoji.url, side: emoji.bounds.width) else { return }
      emoji.image = image
      changed = true
    }
    return changed
  }
}
