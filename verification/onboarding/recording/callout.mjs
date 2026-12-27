// Callout motion for the guide clips: a gold circle/rectangle around the target, a pointer line
// and a speech bubble. Shape comes from the Figma frame "Section 1" (node 10-23), colors from NeoPoly.
// `installCallout` runs inside the recorded page, so it must stay self-contained.

export const CALLOUT_MS = 520; // ring -> line -> bubble, fully visible after this

/** Reading time for a bubble before the action it describes starts. */
export const readMs = (text) => Math.min(1500, 450 + text.length * 32);

export const installCallout = () => {
  const install = () => {
    if (window.__callout) return;
    const ACCENT = '#FFC247'; // NeoPoly gold, a step brighter than the site's buttons
    const GAP = 34; // pointer length between ring and bubble
    const EDGE = 14;
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
    host.innerHTML = `<style>
      @keyframes co-ring { from { transform: scale(1.14); opacity: 0 } to { transform: scale(1); opacity: 1 } }
      @keyframes co-line { from { transform: scaleX(0) } to { transform: scaleX(1) } }
      @keyframes co-bubble { from { translate: var(--dx) var(--dy); opacity: 0 } to { translate: 0 0; opacity: 1 } }
      .co { position:absolute; inset:0; transition: opacity 160ms ease-in }
      .co-ring { position:absolute; box-sizing:border-box; box-shadow:0 0 0 1.5px rgba(0,0,0,.5), inset 0 0 0 1.5px rgba(0,0,0,.35); border:3px solid ${ACCENT}; animation: co-ring 260ms cubic-bezier(.2,0,0,1) both }
      .co-line { position:absolute; height:12px; transform-origin:0 50%; }
      .co-line svg { display:block; overflow:visible; transform-origin:0 50%; animation: co-line 180ms cubic-bezier(.2,0,0,1) 160ms both }
      .co-bubble { position:absolute; box-sizing:border-box; padding:12px 20px; border-radius:8px; border:1.5px solid ${ACCENT};
        background:#FFF7E6; box-shadow:0 6px 20px rgba(0,0,0,.45); color:#17120A;
        font:700 18px/1.35 Pretendard,'Pretendard Variable',-apple-system,'Apple SD Gothic Neo',sans-serif; white-space:nowrap;
        animation: co-bubble 220ms cubic-bezier(.2,0,0,1) 300ms both }
    </style>`;
    document.documentElement.appendChild(host);
    let current = null;
    const hide = () => {
      const old = current;
      current = null;
      if (old) { old.style.opacity = '0'; setTimeout(() => old.remove(), 180); }
    };
    window.__callout = {
      hide,
      /** box: target rect. shape: 'circle' | 'rect' | 'auto'. side: preferred bubble side or null. */
      show(box, text, { shape = 'auto', side = null, pad = null } = {}) {
        hide();
        const W = innerWidth, H = innerHeight;
        const long = Math.max(box.width, box.height), short = Math.min(box.width, box.height);
        const circle = shape === 'circle' || (shape === 'auto' && long <= 84 && long / Math.max(1, short) < 1.9);
        const p = pad ?? (circle ? 9 : 6);
        let r;
        if (circle) {
          const d = Math.max(44, long + p * 2);
          r = { x: box.x + box.width / 2 - d / 2, y: box.y + box.height / 2 - d / 2, w: d, h: d };
        } else {
          const x = Math.max(4, box.x - p), y = Math.max(4, box.y - p);
          r = { x, y, w: Math.min(W - 4, box.x + box.width + p) - x, h: Math.min(H - 4, box.y + box.height + p) - y };
        }
        const el = document.createElement('div');
        el.className = 'co';
        el.innerHTML = `<div class="co-ring"></div><div class="co-line"><svg height="12"><path fill="${ACCENT}"/></svg></div><div class="co-bubble"></div>`;
        const [ring, line, bubble] = el.children;
        ring.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${circle ? '50%' : '8px'}`;
        bubble.textContent = text;
        host.appendChild(el);
        const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        const fits = {
          right: r.x + r.w + GAP + bw + EDGE <= W,
          left: r.x - GAP - bw - EDGE >= 0,
          below: r.y + r.h + GAP + bh + EDGE <= H,
          above: r.y - GAP - bh - EDGE >= 0,
        };
        const order = [side, 'right', 'left', 'below', 'above'].filter(Boolean);
        // A target that fills the screen has no free side: put the bubble inside its top edge.
        const s = order.find((k) => fits[k]) || 'inside';
        const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const bx = { right: r.x + r.w + GAP, left: r.x - GAP - bw }[s] ?? cl(cx - bw / 2, EDGE, W - bw - EDGE);
        const by = { below: r.y + r.h + GAP, above: r.y - GAP - bh, inside: r.y + 22 }[s] ?? cl(cy - bh / 2, EDGE, H - bh - EDGE);
        bubble.style.left = `${bx}px`; bubble.style.top = `${by}px`;
        const from = { right: [r.x + r.w, cl(cy, by + 12, by + bh - 12), 0], left: [r.x, cl(cy, by + 12, by + bh - 12), 180],
          below: [cl(cx, bx + 16, bx + bw - 16), r.y + r.h, 90], above: [cl(cx, bx + 16, bx + bw - 16), r.y, 270] }[s];
        if (from) {
          line.style.left = `${from[0]}px`; line.style.top = `${from[1] - 6}px`;
          line.style.transform = `rotate(${from[2]}deg)`;
          line.firstChild.setAttribute('width', GAP);
          // Triangle whose base sits on the ring, thinning into a line that meets the bubble.
          line.querySelector('path').setAttribute('d', `M-1 0 L8 5 H${GAP + 1} V7 H8 L-1 12 Z`);
        } else line.remove();
        const d = { right: [-10, 0], left: [10, 0], below: [0, -10], above: [0, 10], inside: [0, 8] }[s];
        bubble.style.setProperty('--dx', `${d[0]}px`); bubble.style.setProperty('--dy', `${d[1]}px`);
        current = el;
        return s;
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
};
