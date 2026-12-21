// Small spring + gesture helpers, following Apple's fluid-interface guidance:
// springs are set by damping ratio and response (seconds), always start from the
// live on-screen value, carry the finger's velocity and can be interrupted.

export const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

// Apple's momentum projection (Designing Fluid Interfaces sample code).
export const project = (velocity, rate = 0.99) =>
  ((velocity / 1000) * rate) / (1 - rate);

export function rubberband(overshoot, dimension, constant = 0.55) {
  return (
    (overshoot * dimension * constant) /
    (dimension + constant * Math.abs(overshoot))
  );
}

// Drives one number towards a target. Re-targeting keeps position and velocity,
// so a reversal never hits a "brick wall".
export function spring(apply, { damping = 1, response = 0.35 } = {}) {
  let value = 0,
    velocity = 0,
    target = 0,
    frame = 0,
    last = 0,
    done = null;
  const k = (2 * Math.PI / response) ** 2,
    c = (4 * Math.PI * damping) / response;
  function tick(now) {
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      velocity += (-k * (value - target) - c * velocity) * h;
      value += velocity * h;
      dt -= h;
    }
    if (Math.abs(value - target) < 0.4 && Math.abs(velocity) < 8) {
      value = target;
      velocity = 0;
      apply(value);
      frame = 0;
      const callback = done;
      done = null;
      callback?.();
      return;
    }
    apply(value);
    frame = requestAnimationFrame(tick);
  }
  return {
    get value() {
      return value;
    },
    // Jump without animating (used while the finger is down).
    set(v) {
      this.stop();
      value = v;
      velocity = 0;
      apply(v);
    },
    to(t, { from, initialVelocity } = {}, then) {
      if (from !== undefined) value = from;
      if (initialVelocity !== undefined) velocity = initialVelocity;
      target = t;
      done = then || null;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      done = null;
    },
  };
}

// Horizontal pager gesture with 1:1 tracking, ~10px direction hysteresis,
// velocity history and a projected release. Vertical drags are left to scrolling.
export function horizontalDrag(el, { onStart, onMove, onEnd }) {
  let id = null,
    x0 = 0,
    y0 = 0,
    locked = null,
    history = [];
  el.style.touchAction = "pan-y";
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || id !== null) return;
    id = e.pointerId;
    x0 = e.clientX;
    y0 = e.clientY;
    locked = null;
    history = [[e.clientX, e.timeStamp]];
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0,
      dy = e.clientY - y0;
    if (!locked) {
      if (Math.hypot(dx, dy) < 10) return;
      locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (locked === "y") return;
      el.setPointerCapture(id);
      x0 = e.clientX;
      onStart();
    }
    if (locked !== "x") return;
    history.push([e.clientX, e.timeStamp]);
    if (history.length > 6) history.shift();
    onMove(e.clientX - x0);
  });
  const finish = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    if (locked !== "x") return;
    const [a, b] = [history[0], history[history.length - 1]];
    const velocity = b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;
    onEnd(e.clientX - x0, e.type === "pointercancel" ? 0 : velocity);
  };
  el.addEventListener("pointerup", finish);
  el.addEventListener("pointercancel", finish);
}
