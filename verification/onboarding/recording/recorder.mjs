// Shared recorder for the onboarding clips.
// Drives the real app with Playwright, draws a fake cursor / numbered badges / captions as an
// overlay (headless capture has no OS cursor), captures CDP screencast frames and encodes them
// with ffmpeg into the same format as public/onboarding/*.mp4 (H.264, 1024x576, 30fps).
//
// Pacing rules (so the text list never runs ahead of the clip):
//  - an action "starts" when its badge appears and the cursor starts moving to it,
//  - every action stays current for at least MIN_STEP_MS,
//  - typed text appears one character at a time.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

export const W = 1440;
export const H = 810;
export const MIN_STEP_MS = 1700;

const OVERLAY_INIT = () => {
  try { localStorage.setItem('neopoly_onboarding_v1', JSON.stringify({ dismissedAt: '2026-01-01T00:00:00.000Z' })); } catch {}
  const install = () => {
    if (window.__ov) return;
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
    root.innerHTML = `
      <style>
        @keyframes np-badge-in { from { transform: translate(-50%,-50%) scale(.55); opacity: 0 } to { transform: translate(-50%,-50%) scale(1); opacity: 1 } }
        @keyframes np-cap-in { from { transform: translate(-50%, 8px); opacity: 0 } to { transform: translate(-50%, 0); opacity: 1 } }
        @keyframes np-click { from { transform: translate(-50%,-50%) scale(.4); opacity: .9 } to { transform: translate(-50%,-50%) scale(1.5); opacity: 0 } }
      </style>
      <div id="ov-ghost" style="position:absolute;left:0;top:0;width:132px;height:84px;border-radius:8px;overflow:hidden;border:2px solid rgba(255,255,255,.75);box-shadow:0 10px 30px rgba(0,0,0,.55);opacity:0;transition:opacity .12s;">
        <img style="width:100%;height:100%;object-fit:cover;display:block" alt="">
      </div>
      <div id="ov-ring" style="position:absolute;left:0;top:0;width:44px;height:44px;border-radius:50%;border:3px solid #EDB24D;opacity:0;"></div>
      <div id="ov-badge" style="position:absolute;left:0;top:0;display:none;box-sizing:border-box;width:44px;height:44px;border-radius:50%;border:3px solid #E4AA45;background:#17120A;color:#EDB24D;font:700 22px/1 -apple-system,'Apple SD Gothic Neo',sans-serif;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.6);transform:translate(-50%,-50%);"></div>
      <div id="ov-cap" style="position:absolute;left:50%;bottom:28px;display:none;align-items:center;gap:10px;padding:12px 22px;border-radius:12px;border:2px solid #E4AA45;background:rgba(23,18,10,.94);color:#F4E6C8;font:600 20px/1.2 -apple-system,'Apple SD Gothic Neo',sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.55);white-space:nowrap;transform:translateX(-50%);"></div>
      <svg id="ov-cursor" width="30" height="30" viewBox="0 0 24 24" style="position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))">
        <path d="M3 2 L3 19.5 L7.6 15.4 L10.6 22 L13.6 20.7 L10.7 14.2 L16.8 14.2 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/>
      </svg>`;
    document.documentElement.appendChild(root);
    const $ = (id) => root.querySelector(id);
    const cursor = $('#ov-cursor'), ghost = $('#ov-ghost'), badge = $('#ov-badge'), cap = $('#ov-cap'), ring = $('#ov-ring');
    window.__ov = {
      move(x, y) {
        cursor.style.transform = `translate(${x - 3}px, ${y - 2}px)`;
        ghost.style.transform = `translate(${x + 12}px, ${y + 14}px)`;
      },
      ghost(src) {
        if (src) { ghost.querySelector('img').src = src; ghost.style.opacity = '.88'; }
        else ghost.style.opacity = '0';
      },
      badge(n, x, y) {
        if (n == null) { badge.style.display = 'none'; return; }
        badge.textContent = String(n);
        badge.style.left = `${x}px`; badge.style.top = `${y}px`;
        badge.style.display = 'flex';
        badge.style.animation = 'none'; void badge.offsetWidth; badge.style.animation = 'np-badge-in .22s ease-out';
      },
      click(x, y) {
        ring.style.left = `${x}px`; ring.style.top = `${y}px`;
        ring.style.animation = 'none'; void ring.offsetWidth; ring.style.animation = 'np-click .45s ease-out forwards';
      },
      caption(text, pos) {
        if (!text) { cap.style.display = 'none'; return; }
        cap.innerHTML = `<span style="color:#EDB24D;font-size:22px">✓</span><span></span>`;
        cap.lastChild.textContent = text;
        cap.style.top = pos === 'top' ? '96px' : '';
        cap.style.bottom = pos === 'top' ? '' : '28px';
        cap.style.display = 'flex';
        cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = 'np-cap-in .25s ease-out';
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
};

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Recorder {
  constructor(page) {
    this.page = page;
    this.cur = { x: W / 2, y: H / 2 };
    this.marks = [];
    this.frames = [];
    this.wallStart = 0;
  }

  ov(fn, ...args) { return this.page.evaluate(([f, a]) => window.__ov[f](...a), [fn, args]); }
  pause(ms) { return this.page.waitForTimeout(ms); }

  async box(target) {
    if (target && typeof target.x === 'number' && typeof target.width === 'number') return target;
    if (target && typeof target.x === 'number') return { x: target.x - 1, y: target.y - 1, width: 2, height: 2 };
    const loc = target.first();
    await loc.waitFor({ state: 'visible', timeout: 15000 });
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    const b = await loc.boundingBox();
    if (!b) throw new Error(`no box for ${target}`);
    return b;
  }

  // Time-based so a glide really takes `ms` (a fixed step count ran 2-3x faster than intended).
  async glide(x, y, ms = 650) {
    const from = { ...this.cur };
    const t0 = Date.now();
    for (;;) {
      const k = Math.min(1, (Date.now() - t0) / ms);
      const e = ease(k);
      const px = from.x + (x - from.x) * e, py = from.y + (y - from.y) * e;
      await this.ov('move', px, py);
      await this.page.mouse.move(px, py);
      if (k >= 1) break;
      await this.page.waitForTimeout(10);
    }
    this.cur = { x, y };
  }

  // Native drag delivers the last dragover one move late; a small wiggle lets the target see it.
  async settle() { await this.glide(this.cur.x + 3, this.cur.y + 1, 60); await this.glide(this.cur.x - 3, this.cur.y - 1, 60); }

  badgeAt(b, where = 'above') {
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const p = {
      above: { x: cx, y: b.y - 24 },
      below: { x: cx, y: b.y + b.height + 24 },
      left: { x: b.x - 26, y: cy },
      right: { x: b.x + b.width + 26, y: cy },
      tr: { x: b.x + b.width - 6, y: b.y - 6 },
      tl: { x: b.x + 6, y: b.y - 6 },
      inside: { x: b.x + 30, y: b.y + 30 },
    }[where] || where;
    return { x: clamp(p.x, 26, W - 26), y: clamp(p.y, 26, H - 26) };
  }

  /** One numbered action. `fn` performs it; the action stays current for at least MIN_STEP_MS. */
  async step(n, label, fn, { min = MIN_STEP_MS } = {}) {
    const t0 = Date.now();
    this.marks.push({ n, label, wall: t0 / 1000 });
    this.currentStep = n;
    await fn();
    const left = min - (Date.now() - t0);
    if (left > 0) await this.pause(left);
  }

  async showBadge(target, where = 'above') {
    const b = await this.box(target);
    const p = this.badgeAt(b, where);
    await this.ov('badge', this.currentStep, p.x, p.y);
    return b;
  }

  hideBadge() { return this.ov('badge', null); }

  /** Badge the target, glide there, click it. `at` picks the click point inside the box (0..1). */
  async clickOn(target, { badge = 'above', ms = 750, at = [0.5, 0.5], hold = 220, after = 450, keepBadge = false } = {}) {
    const b = badge ? await this.showBadge(target, badge) : await this.box(target);
    const x = b.x + b.width * at[0], y = b.y + b.height * at[1];
    await this.glide(x, y, ms);
    await this.pause(hold);
    await this.ov('click', x, y);
    await this.page.mouse.down(); await this.page.mouse.up();
    if (!keepBadge) { await this.pause(120); await this.hideBadge(); }
    await this.pause(after);
    return b;
  }

  async moveTo(target, { badge = null, ms = 700, at = [0.5, 0.5] } = {}) {
    const b = badge ? await this.showBadge(target, badge) : await this.box(target);
    await this.glide(b.x + b.width * at[0], b.y + b.height * at[1], ms);
    return b;
  }

  async type(text, perChar = 95) {
    for (const ch of text) { await this.page.keyboard.insertText(ch); await this.pause(perChar); }
  }

  async wheel(distance, steps = 50, gap = 22) {
    let moved = 0;
    for (let i = 1; i <= steps; i++) {
      const target = Math.round(distance * ease(i / steps));
      await this.page.mouse.wheel(0, target - moved);
      moved = target;
      await this.pause(gap);
    }
  }

  caption(text, pos = 'bottom') { return this.ov('caption', text, pos); }

  // Wait for the images on screen only: lazy images below the fold never load until scrolled to.
  async waitImages(timeout = 8000) {
    await this.page.evaluate(async (timeout) => {
      const onScreen = [...document.images].filter((i) => {
        const r = i.getBoundingClientRect();
        return !i.complete && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      });
      await Promise.race([
        Promise.all(onScreen.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))),
        new Promise((r) => setTimeout(r, timeout)),
      ]);
    }, timeout);
  }

  async startCapture(dir) {
    this.dir = dir;
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
      const file = `${dir}/frames/${String(this.frames.length).padStart(5, '0')}.jpg`;
      writeFileSync(file, Buffer.from(data, 'base64'));
      this.frames.push({ file, t: metadata.timestamp, wall: Date.now() / 1000 });
      await this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await this.ov('move', this.cur.x, this.cur.y);
    await this.page.mouse.move(this.cur.x, this.cur.y);
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
    await this.pause(400);
    this.wallStart = Date.now() / 1000;
  }

  async finish(id, publicDir) {
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    await this.pause(200);
    const frames = this.frames;
    const offset = frames.map((f) => f.t - f.wall).sort((a, b) => a - b)[Math.floor(frames.length / 2)];
    const startT = this.wallStart + offset;
    const used = frames.filter((f) => f.t >= startT - 0.001);
    if (frames.some((f) => f.t < startT - 0.001)) used.unshift(frames.filter((f) => f.t < startT - 0.001).at(-1));
    const lines = [];
    used.forEach((f, i) => {
      const from = Math.max(f.t, startT);
      const next = used[i + 1];
      lines.push(`file '${f.file}'`, `duration ${next ? Math.max(0.005, next.t - from).toFixed(4) : '0.04'}`);
    });
    lines.push(`file '${used.at(-1).file}'`);
    writeFileSync(`${this.dir}/concat.txt`, lines.join('\n'));
    const mp4 = path.join(publicDir, `${id}.mp4`);
    const jpg = path.join(publicDir, `${id}.jpg`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${this.dir}/concat.txt`,
      '-vf', 'fps=30,scale=1024:576:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high',
      '-preset', 'slow', '-crf', '28', '-movflags', '+faststart', '-an', mp4]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-frames:v', '1', '-q:v', '4', jpg]);
    const duration = +(used.at(-1).t - startT).toFixed(2);
    const timeline = this.marks.map((m) => ({ n: m.n, label: m.label, start: +(m.wall + offset - startT).toFixed(2) }));
    timeline[0].start = 0;
    const result = { id, duration, frames: used.length, timeline };
    writeFileSync(`${this.dir}/timeline.json`, JSON.stringify(result, null, 2));
    return result;
  }
}

/**
 * Record one chapter.
 * setup(page): bring the app to the chapter's first screen (not captured).
 * run(rec): perform the numbered actions (captured).
 */
export async function record({ id, base, setup, run, startCursor, publicDir, workDir }) {
  const dir = path.join(workDir, id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(`${dir}/frames`, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(OVERLAY_INIT);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'networkidle' });
    const rec = new Recorder(page);
    if (startCursor) rec.cur = { ...startCursor };
    if (setup) await setup(page, rec);
    await rec.waitImages();
    await page.waitForTimeout(500);
    await rec.startCapture(dir);
    await run(rec, page);
    await rec.pause(300);
    const result = await rec.finish(id, publicDir);
    result.errors = errors;
    return result;
  } catch (error) {
    await page.screenshot({ path: `${dir}/failed.jpg` }).catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
}

/** CLI helper: node ch1-discover.mjs [baseUrl] [publicDir] [workDir] */
export function cliArgs(importMetaUrl) {
  const here = path.dirname(new URL(importMetaUrl).pathname);
  const repo = path.resolve(here, '../../..');
  const [base = 'http://localhost:3000/', publicDir = path.join(repo, 'public/onboarding'), workDir = path.join(here, 'out')] = process.argv.slice(2);
  mkdirSync(workDir, { recursive: true });
  return { base, publicDir, workDir };
}
