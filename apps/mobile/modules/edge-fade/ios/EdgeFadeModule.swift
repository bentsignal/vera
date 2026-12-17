import ExpoModulesCore
import UIKit

/// Fades the scroll view inside it out at its edges, with a gradient to
/// clear, where there's more to scroll to: a mask, so it works over any
/// background, glass included. Android's scroll views do this themselves
/// (`fadingEdgeLength`). See src/components/fading-edges.tsx.
public class EdgeFadeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VeraEdgeFade")

    View(EdgeFadeView.self) {
      Prop("horizontal") { (view: EdgeFadeView, value: Bool?) in
        view.horizontal = value ?? false
      }
      Prop("fadeStart") { (view: EdgeFadeView, value: Double?) in
        view.startLength = CGFloat(value ?? 0)
      }
      Prop("fadeEnd") { (view: EdgeFadeView, value: Double?) in
        view.endLength = CGFloat(value ?? 0)
      }
    }
  }
}

final class EdgeFadeView: ExpoView {
  var horizontal = false {
    didSet { update() }
  }
  /// How long the fade at the start (left or top) is, in points; 0 for none.
  var startLength: CGFloat = 0 {
    didSet { update() }
  }
  var endLength: CGFloat = 0 {
    didSet { update() }
  }

  /// Stops on each side's curve: enough that it reads as one smooth fade.
  private static let steps = 8
  private let gradient = CAGradientLayer()
  private weak var scrollView: UIScrollView?
  private var observations: [NSKeyValueObservation] = []

  override func didAddSubview(_ subview: UIView) {
    super.didAddSubview(subview)
    watch()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    watch()
    update()
  }

  override func willRemoveSubview(_ subview: UIView) {
    if let scroll = scrollView, scroll.isDescendant(of: subview) { release() }
    super.willRemoveSubview(subview)
  }

  override func removeFromSuperview() {
    release()
    super.removeFromSuperview()
  }

  /// Masks the scroll view inside, which React may replace (a list
  /// remounted by its key). The mask is the scroll view's, not this
  /// view's: React clears a component view's own mask when it lays out.
  private func watch() {
    let found = Self.scrollView(in: self)
    guard found !== scrollView else { return }
    release()
    scrollView = found
    guard let found else { return }
    found.layer.mask = gradient
    observations = [
      found.observe(\.contentOffset) { [weak self] _, _ in self?.update() },
      found.observe(\.contentSize) { [weak self] _, _ in self?.update() },
    ]
    update()
  }

  /// Takes the mask off the scroll view, which React recycles elsewhere.
  private func release() {
    observations = []
    if scrollView?.layer.mask === gradient { scrollView?.layer.mask = nil }
    scrollView = nil
  }

  /// The newest scroll view under `view`, not looking inside scroll views.
  private static func scrollView(in view: UIView) -> UIScrollView? {
    for child in view.subviews.reversed() {
      if let scroll = child as? UIScrollView { return scroll }
      if let scroll = scrollView(in: child) { return scroll }
    }
    return nil
  }

  /// How far each edge fades, from 0 to 1: by how much there is past it,
  /// up to its length, so a fade grows in as you scroll rather than popping.
  private func strengths() -> (start: CGFloat, end: CGFloat) {
    guard let scroll = scrollView else { return (0, 0) }
    let inset = scroll.adjustedContentInset
    let offset =
      horizontal ? scroll.contentOffset.x + inset.left : scroll.contentOffset.y + inset.top
    let visible = horizontal ? scroll.bounds.width : scroll.bounds.height
    let content =
      horizontal
      ? scroll.contentSize.width + inset.left + inset.right
      : scroll.contentSize.height + inset.top + inset.bottom
    let past = max(content - visible - offset, 0)
    return (
      startLength > 0 ? min(max(offset, 0) / startLength, 1) : 0,
      endLength > 0 ? min(past / endLength, 1) : 0
    )
  }

  private func update() {
    guard let scroll = scrollView else { return }
    // In the scroll view's own coordinates, so it moves with the scroll.
    let frame = scroll.bounds
    let size = horizontal ? frame.width : frame.height
    let (start, end) = strengths()
    var colors: [CGColor] = []
    var locations: [NSNumber] = []
    if size > 0 {
      let startShare = min(startLength / size, 0.5)
      let endShare = min(endLength / size, 0.5)
      for step in 0...Self.steps {
        let t = CGFloat(step) / CGFloat(Self.steps)
        colors.append(Self.mask(start, t))
        locations.append(NSNumber(value: Double(startShare * t)))
      }
      for step in (0...Self.steps).reversed() {
        let t = CGFloat(step) / CGFloat(Self.steps)
        colors.append(Self.mask(end, t))
        locations.append(NSNumber(value: Double(1 - endShare * t)))
      }
    }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    gradient.frame = frame
    gradient.startPoint = horizontal ? CGPoint(x: 0, y: 0.5) : CGPoint(x: 0.5, y: 0)
    gradient.endPoint = horizontal ? CGPoint(x: 1, y: 0.5) : CGPoint(x: 0.5, y: 1)
    gradient.colors = colors
    gradient.locations = locations
    CATransaction.commit()
  }

  /// The mask at `t` of the way in from an edge fading by `strength`:
  /// eased, so the fade has no visible start or end.
  private static func mask(_ strength: CGFloat, _ t: CGFloat) -> CGColor {
    let eased = t * t * (3 - 2 * t)
    return UIColor(white: 0, alpha: 1 - strength * (1 - eased)).cgColor
  }
}
