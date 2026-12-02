package chat.vera.messagelist

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import android.view.View
import java.util.WeakHashMap
import kotlin.math.max
import kotlin.math.min

/**
 * Each sending photo's, video's or file's corner pie: how far its upload
 * has come, eased so it never jumps, always playing its whole fill (even
 * when the upload is already done), up for a moment, then fading and
 * shrinking as it goes. JavaScript reports progress and the end by the
 * item's upload ID (`setUploadProgress`, `endUpload`); the views showing
 * that item draw it (`drawPie`). The motion matches
 * src/features/messaging/pie-motion.ts. Main thread only.
 */
object UploadPies {
  class State(
    var age: Double = 0.0,
    var shown: Double = 0.0,
    var target: Double = 0.0,
    /** true: sent, false: failed. */
    var ended: Boolean? = null,
    var leavingAt: Double? = null,
  )

  data class Look(val fill: Float, val opacity: Float, val scale: Float)

  // `DEFAULT_PIE` in pie-motion.ts.
  private const val FILL_SECONDS = 0.6
  private const val IN_SECONDS = 0.2
  private const val MIN_SECONDS = 0.9
  private const val OUT_SECONDS = 0.3
  private const val OUT_SCALE = 0.4f

  private val states = HashMap<String, State>()
  private val views = WeakHashMap<View, Unit>()
  private val main = Handler(Looper.getMainLooper())
  private var running = false
  private var lastNanos = 0L

  fun progress(id: String, fraction: Double) = main.post {
    var state = states[id] ?: State()
    // A retry starts over.
    if (state.ended != null) state = State()
    state.target = min(1.0, max(state.target, fraction))
    states[id] = state
    run()
  }

  fun end(id: String, sent: Boolean) = main.post {
    states[id]?.let {
      it.ended = sent
      run()
    }
  }

  /** A view that draws pies, redrawn as they move. */
  fun attach(view: View) {
    views[view] = Unit
  }

  fun look(id: String?): Look? {
    val state = id?.let(states::get) ?: return null
    val coming = min(1.0, state.age / IN_SECONDS)
    val enter = (1 - (1 - coming) * (1 - coming)).toFloat()
    val leavingAt = state.leavingAt
    if (leavingAt == null || state.age < leavingAt) {
      return Look(state.shown.toFloat(), enter, 0.6f + 0.4f * enter)
    }
    val going = min(1.0, (state.age - leavingAt) / OUT_SECONDS)
    val leave = (going * going).toFloat()
    return Look(state.shown.toFloat(), enter * (1 - leave), 1 + (OUT_SCALE - 1) * leave)
  }

  private fun run() {
    redraw()
    if (running) return
    running = true
    lastNanos = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(::tick)
  }

  private fun tick(frameNanos: Long) {
    val dt = min(0.05, max(0.0, (frameNanos - lastNanos) / 1e9))
    lastNanos = frameNanos
    val iterator = states.entries.iterator()
    while (iterator.hasNext()) {
      val state = iterator.next().value
      step(state, dt)
      val leavingAt = state.leavingAt
      if (leavingAt != null && state.age >= leavingAt + OUT_SECONDS) iterator.remove()
    }
    redraw()
    if (states.isEmpty()) {
      running = false
    } else {
      Choreographer.getInstance().postFrameCallback(::tick)
    }
  }

  private fun redraw() {
    for (view in views.keys.toList()) view.invalidate()
  }

  private fun step(state: State, dt: Double) {
    state.age += dt
    val target = if (state.ended == true) 1.0 else state.target
    val easeIn = min(1.0, state.age / 0.25)
    val speed = min(1 / FILL_SECONDS, max(0.0, target - state.shown) * 6)
    state.shown = min(target, state.shown + speed * (0.3 + 0.7 * easeIn) * dt)
    if (target - state.shown < 0.004) state.shown = target
    state.target = target
    if (state.leavingAt == null) {
      if (state.ended == false) {
        state.leavingAt = state.age
      } else if (state.ended == true && state.shown >= 1) {
        state.leavingAt = max(state.age, MIN_SECONDS)
      }
    }
  }
}

private val pieDisc = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x59000000 }
private val pieRing = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
private val pieWedge = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
private val pieOval = RectF()

/** The corner pie for `uploadId`, centered at (cx, cy), if it's showing. */
internal fun drawPie(canvas: Canvas, units: Units, uploadId: String?, cx: Float, cy: Float, color: Int, backdrop: Boolean) {
  val look = UploadPies.look(uploadId) ?: return
  if (look.opacity <= 0f) return
  val size = units.pxf(24f) * look.scale
  val alpha = (look.opacity * 255).toInt()
  if (backdrop) {
    pieDisc.alpha = (0x59 * look.opacity).toInt()
    canvas.drawCircle(cx, cy, size / 2 + units.pxf(4f) * look.scale, pieDisc)
  }
  pieRing.color = color
  pieRing.alpha = alpha
  pieRing.strokeWidth = units.pxf(1.5f) * look.scale
  canvas.drawCircle(cx, cy, size / 2 - pieRing.strokeWidth / 2, pieRing)
  pieWedge.color = color
  pieWedge.alpha = alpha
  val radius = size / 2 * 0.62f
  pieOval.set(cx - radius, cy - radius, cx + radius, cy + radius)
  canvas.drawArc(pieOval, -90f, 360f * look.fill, true, pieWedge)
}
