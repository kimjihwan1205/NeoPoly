export const HOLD_MS = 360;
export type CollectTarget = "references" | "notes";
export type Press = { x: number; y: number; timeStamp: number; active: boolean; moved: boolean };
type Sample = Pick<PointerEvent, "clientX" | "clientY" | "pointerType" | "timeStamp">;

// Use input timestamps too. A busy tab can deliver pointerup before the timer runs.
export function collectMotion(start: Press, event: Sample) {
  const dx = Math.abs(event.clientX - start.x);
  const dy = Math.abs(event.clientY - start.y);
  const moved = Math.hypot(dx, dy) > 8;
  const held = start.active || event.timeStamp - start.timeStamp >= HOLD_MS;
  // The phone preview uses a mouse. Keep horizontal slides for turnarounds.
  const mouseDrag = event.pointerType === "mouse" && moved && dy > dx;
  if (held || mouseDrag) return moved || start.moved ? "drag" : "hold";
  return moved ? "swipe" : "tap";
}

export function collectDestination(start: Press, end: Sample, over?: CollectTarget) {
  const gesture = collectMotion(start, end);
  if (gesture === "hold") return "references";
  if (gesture === "drag" && start.active) return over;
}
