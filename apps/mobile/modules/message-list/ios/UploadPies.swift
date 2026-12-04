import QuartzCore
import UIKit

/// Each sending photo's, video's or file's corner pie: how far its upload
/// has come, eased so it never jumps, always playing its whole fill (even
/// when the upload is already done), up for a moment, then fading and
/// shrinking as it goes. JavaScript reports progress and the end by the
/// item's upload ID (`setUploadProgress`, `endUpload`); the views showing
/// that item draw it. The motion matches
/// src/features/messaging/pie-motion.ts.
final class UploadPies {
  static let shared = UploadPies()

  struct State {
    var age: Double = 0
    var shown: Double = 0
    var target: Double = 0
    var ended: Bool? // true: sent, false: failed
    var leavingAt: Double?
  }

  // `DEFAULT_PIE` in pie-motion.ts.
  private let fillSeconds = 0.6
  private let inSeconds = 0.2
  private let minSeconds = 0.9
  private let outSeconds = 0.3
  private let outScale: CGFloat = 0.4

  private var states: [String: State] = [:]
  private let views = NSHashTable<PieView>.weakObjects()
  private var link: CADisplayLink?
  private var lastTick: CFTimeInterval = 0

  func progress(_ id: String, _ fraction: Double) {
    var state = states[id] ?? State()
    // A retry starts over.
    if state.ended != nil { state = State() }
    state.target = min(1, max(state.target, fraction))
    states[id] = state
    run()
  }

  func end(_ id: String, sent: Bool) {
    guard var state = states[id] else { return }
    state.ended = sent
    states[id] = state
    run()
  }

  func state(_ id: String) -> State? { states[id] }

  func attach(_ view: PieView) {
    views.add(view)
  }

  /// How a pie is drawn now: its fill, opacity and scale.
  func look(_ state: State) -> (fill: CGFloat, opacity: CGFloat, scale: CGFloat) {
    let coming = min(1, state.age / inSeconds)
    let enter = 1 - (1 - coming) * (1 - coming)
    guard let leavingAt = state.leavingAt, state.age >= leavingAt else {
      return (CGFloat(state.shown), CGFloat(enter), 0.6 + 0.4 * CGFloat(enter))
    }
    let going = min(1, (state.age - leavingAt) / outSeconds)
    let leave = CGFloat(going * going)
    return (CGFloat(state.shown), CGFloat(enter) * (1 - leave), 1 + (outScale - 1) * leave)
  }

  private func run() {
    for view in views.allObjects { view.refresh() }
    guard link == nil else { return }
    lastTick = CACurrentMediaTime()
    let link = CADisplayLink(target: self, selector: #selector(tick))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  @objc private func tick(_ link: CADisplayLink) {
    let now = CACurrentMediaTime()
    let dt = min(0.05, now - lastTick)
    lastTick = now
    for (id, state) in states {
      let next = step(state, dt)
      if let leavingAt = next.leavingAt, next.age >= leavingAt + outSeconds {
        states.removeValue(forKey: id)
      } else {
        states[id] = next
      }
    }
    for view in views.allObjects { view.refresh() }
    if states.isEmpty {
      link.invalidate()
      self.link = nil
    }
  }

  private func step(_ state: State, _ dt: Double) -> State {
    var next = state
    next.age += dt
    let target = state.ended == true ? 1 : state.target
    let easeIn = min(1, next.age / 0.25)
    let speed = min(1 / fillSeconds, max(0, target - state.shown) * 6)
    next.shown = min(target, state.shown + speed * (0.3 + 0.7 * easeIn) * dt)
    if target - next.shown < 0.004 { next.shown = target }
    next.target = target
    if next.leavingAt == nil {
      if state.ended == false {
        next.leavingAt = next.age
      } else if state.ended == true, next.shown >= 1 {
        next.leavingAt = max(next.age, minSeconds)
      }
    }
    return next
  }
}

/// A corner pie: a ring with a wedge that fills, over a dark disc on a
/// photo or video, or on its own on a file card.
final class PieView: UIView {
  static let size: CGFloat = 24
  private let disc = CAShapeLayer()
  private let ring = CAShapeLayer()
  private let wedge = CAShapeLayer()
  var uploadId: String? {
    didSet { if uploadId != oldValue { refresh() } }
  }

  init(backdrop: Bool) {
    super.init(frame: CGRect(x: 0, y: 0, width: Self.size, height: Self.size))
    isUserInteractionEnabled = false
    let bounds = CGRect(x: 0, y: 0, width: Self.size, height: Self.size)
    disc.path = UIBezierPath(ovalIn: bounds.insetBy(dx: -4, dy: -4)).cgPath
    disc.fillColor = UIColor.black.withAlphaComponent(backdrop ? 0.35 : 0).cgColor
    ring.path = UIBezierPath(ovalIn: bounds.insetBy(dx: 0.75, dy: 0.75)).cgPath
    ring.fillColor = nil
    ring.lineWidth = 1.5
    let radius = Self.size / 4
    wedge.path = UIBezierPath(
      arcCenter: CGPoint(x: Self.size / 2, y: Self.size / 2), radius: radius,
      startAngle: -.pi / 2, endAngle: 1.5 * .pi, clockwise: true
    ).cgPath
    wedge.fillColor = nil
    wedge.lineWidth = radius * 2
    wedge.strokeEnd = 0
    [disc, ring, wedge].forEach(layer.addSublayer)
    // Property observers don't run in an initializer.
    ring.strokeColor = UIColor.white.cgColor
    wedge.strokeColor = UIColor.white.cgColor
    isHidden = true
    UploadPies.shared.attach(self)
  }

  required init?(coder: NSCoder) { fatalError() }

  var color: UIColor = .white {
    didSet {
      ring.strokeColor = color.cgColor
      wedge.strokeColor = color.cgColor
    }
  }

  func refresh() {
    guard let uploadId, let state = UploadPies.shared.state(uploadId) else {
      isHidden = true
      return
    }
    let look = UploadPies.shared.look(state)
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    wedge.strokeEnd = look.fill
    CATransaction.commit()
    isHidden = false
    alpha = look.opacity
    transform = CGAffineTransform(scaleX: look.scale, y: look.scale)
  }
}
