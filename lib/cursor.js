"use strict";

// Human-like cursor movement, smooth trackpad scrolling & micro-interaction engine.
// Uses dynamic theme accent color (window.__DEMO_ACCENT__) for ripples & spotlights.

const CURSOR_INIT_SCRIPT = `(() => {
  const getAccent = () => window.__DEMO_ACCENT__ || '#5eead4';

  const ensureCursor = () => {
    if (window.__demoCur && document.documentElement.contains(window.__demoCur.el)) return window.__demoCur;
    const accent = getAccent();
    const st = document.createElement('style');
    st.textContent = \`
      @keyframes __demoRip {
        0%   { transform: translate(-50%, -50%) scale(0.3); opacity: 0.92; }
        100% { transform: translate(-50%, -50%) scale(2.6); opacity: 0; }
      }
      @keyframes __demoRing {
        0%   { transform: translate(-50%, -50%) scale(0.6); opacity: 0.65; }
        100% { transform: translate(-50%, -50%) scale(1.85); opacity: 0; }
      }
      @keyframes __demoSpotPulse {
        0%, 100% { box-shadow: 0 0 0 9999px rgba(5, 8, 15, 0.34), 0 0 24px \${accent}88; }
        50%      { box-shadow: 0 0 0 9999px rgba(5, 8, 15, 0.34), 0 0 38px \${accent}cc; }
      }
    \`;
    (document.head || document.documentElement).appendChild(st);

    const wrap = document.createElement('div');
    wrap.id = '__demoCursorWrap';
    wrap.style.cssText = [
      'position:fixed', 'left:0', 'top:0', 'z-index:2147483646',
      'pointer-events:none', 'will-change:transform',
      'filter:drop-shadow(0 4px 10px rgba(0,0,0,0.42)) drop-shadow(0 1px 2px rgba(0,0,0,0.35))'
    ].join(';');

    const inner = document.createElement('div');
    inner.style.cssText = 'transition:transform 0.11s cubic-bezier(0.22, 1, 0.36, 1);transform-origin:4px 2px;';
    inner.innerHTML = \`<svg viewBox="0 0 28 28" width="27" height="27">
      <path d="M4.2 2.2L21.5 14.3L13.6 15.6L17.5 23.2L14.3 24.8L10.4 17.1L4.2 22.1Z"
            fill="#111827" stroke="#ffffff" stroke-width="2.1" stroke-linejoin="round"/>
    </svg>\`;
    wrap.appendChild(inner);
    document.documentElement.appendChild(wrap);

    const startX = Math.round((window.innerWidth || 1920) * 0.68);
    const startY = Math.round((window.innerHeight || 1080) * 0.38);
    wrap.style.transform = \`translate3d(\${startX}px, \${startY}px, 0)\`;
    window.__demoCur = { el: wrap, inner, x: startX, y: startY };
    return window.__demoCur;
  };

  const bezier = (t, p0, p1, p2, p3) => {
    const u = 1 - t;
    const tt = t * t, uu = u * u;
    const uuu = uu * u, ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
  };

  const humanEase = (t) => t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;

  window.__demoMove = (targetX, targetY, opts = {}) => new Promise((resolve) => {
    const cur = ensureCursor();
    const p0 = { x: cur.x, y: cur.y };
    const p3 = { x: targetX, y: targetY };
    const dx = p3.x - p0.x, dy = p3.y - p0.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      cur.x = targetX; cur.y = targetY;
      cur.el.style.transform = \`translate3d(\${targetX.toFixed(1)}px, \${targetY.toFixed(1)}px, 0)\`;
      return resolve();
    }

    const dur = opts.duration || Math.min(520, Math.max(240, 180 + Math.log2(dist + 1) * 34));
    const spread = Math.min(140, Math.max(12, dist * 0.22));
    const nx = -dy / dist, ny = dx / dist;
    const side = (Math.sin(p0.x * 0.13 + p3.y * 0.07) >= 0 ? 1 : -1);
    const arc1 = spread * (0.45 + 0.35 * Math.abs(Math.cos(dist * 0.05))) * side;
    const arc2 = spread * (0.25 + 0.35 * Math.abs(Math.sin(dist * 0.08))) * side;

    const doOvershoot = dist > 220 && !opts.noOvershoot;
    const overMag = doOvershoot ? Math.min(11, dist * 0.035) : 0;
    const p1 = { x: p0.x + dx * 0.28 + nx * arc1, y: p0.y + dy * 0.28 + ny * arc1 };
    const p2 = {
      x: p0.x + dx * 0.76 + nx * arc2 + (dx / dist) * overMag,
      y: p0.y + dy * 0.76 + ny * arc2 + (dy / dist) * overMag,
    };

    const t0 = performance.now();
    const step = (now) => {
      const raw = Math.min(1, (now - t0) / dur);
      const e = humanEase(raw);
      const pt = bezier(e, p0, p1, p2, p3);
      cur.el.style.transform = \`translate3d(\${pt.x.toFixed(1)}px, \${pt.y.toFixed(1)}px, 0)\`;
      if (raw < 1) {
        requestAnimationFrame(step);
      } else {
        cur.x = p3.x; cur.y = p3.y;
        resolve();
      }
    };
    requestAnimationFrame(step);
  });

  // Smooth human trackpad scroll to bring an element comfortably into view
  window.__demoSmoothScroll = (el, dur = 460) => new Promise((resolve) => {
    if (!el) return resolve();
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 1080;
    // If already comfortably visible in the middle 75% of the viewport, no scroll needed
    if (rect.top >= vh * 0.12 && rect.bottom <= vh * 0.86) return resolve();

    // Find nearest scrollable ancestor or fallback to document.scrollingElement
    let scroller = document.scrollingElement || document.documentElement;
    let p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      const st = getComputedStyle(p);
      if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 4) {
        scroller = p;
        break;
      }
      p = p.parentElement;
    }

    const startTop = scroller.scrollTop;
    const scrollerRect = scroller === (document.scrollingElement || document.documentElement)
      ? { top: 0, height: vh }
      : scroller.getBoundingClientRect();
    const targetDelta = (rect.top - scrollerRect.top) - (scrollerRect.height * 0.32);
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    const endTop = Math.max(0, Math.min(maxScroll, startTop + targetDelta));

    if (Math.abs(endTop - startTop) < 6) return resolve();

    const t0 = performance.now();
    const step = (now) => {
      const raw = Math.min(1, (now - t0) / dur);
      const e = humanEase(raw);
      scroller.scrollTop = startTop + (endTop - startTop) * e;
      if (raw < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });

  // Subtle idle breathing / reading drift so long waits never freeze the cursor
  window.__demoIdleDrift = (ms = 1200) => new Promise((resolve) => {
    const cur = ensureCursor();
    const base = { x: cur.x, y: cur.y };
    const t0 = performance.now();
    const step = (now) => {
      const elapsed = now - t0;
      if (elapsed >= ms) {
        cur.el.style.transform = \`translate3d(\${base.x.toFixed(1)}px, \${base.y.toFixed(1)}px, 0)\`;
        return resolve();
      }
      const phase = elapsed / 1000;
      const ox = Math.sin(phase * 2.4) * 5.5 + Math.cos(phase * 1.3) * 2.5;
      const oy = Math.cos(phase * 2.1) * 4.0;
      cur.el.style.transform = \`translate3d(\${(base.x + ox).toFixed(1)}px, \${(base.y + oy).toFixed(1)}px, 0)\`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  // Non-click visual spotlight ring + optional floating callout badge (uses theme accent)
  window.__demoSpotlight = (box, label = "", holdMs = 1400) => new Promise((resolve) => {
    const accent = getAccent();
    const pad = 10;
    const sp = document.createElement('div');
    sp.style.cssText = [
      'position:fixed',
      \`left:\${Math.max(4, box.x - pad)}px\`,
      \`top:\${Math.max(4, box.y - pad)}px\`,
      \`width:\${box.width + pad * 2}px\`,
      \`height:\${box.height + pad * 2}px\`,
      \`border:2.5px solid \${accent}\`,
      'border-radius:12px',
      'z-index:2147483644',
      'pointer-events:none',
      'opacity:0',
      'transition:opacity 0.22s ease, transform 0.22s cubic-bezier(.16,1,.3,1)',
      'transform:scale(0.97)',
      'animation:__demoSpotPulse 1.6s ease-in-out infinite'
    ].join(';');

    if (label) {
      const badge = document.createElement('div');
      const placeBelow = box.y < 58;
      badge.style.cssText = [
        'position:absolute',
        'left:0',
        placeBelow ? 'top:calc(100% + 10px)' : 'bottom:calc(100% + 10px)',
        'background:#0b111e',
        \`color:\${accent}\`,
        \`border:1.5px solid \${accent}99\`,
        'border-radius:999px',
        'padding:6px 16px',
        'font:700 14px/1.2 monospace, system-ui, sans-serif',
        'letter-spacing:0.06em',
        'white-space:nowrap',
        'box-shadow:0 10px 25px rgba(0,0,0,0.45)'
      ].join(';');
      badge.textContent = label;
      sp.appendChild(badge);
    }

    document.documentElement.appendChild(sp);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      sp.style.opacity = '1';
      sp.style.transform = 'scale(1)';
    }));

    if (window.__demoIdleDrift) window.__demoIdleDrift(holdMs);

    setTimeout(() => {
      sp.style.opacity = '0';
      sp.style.transform = 'scale(0.98)';
      setTimeout(() => { sp.remove(); resolve(); }, 220);
    }, Math.max(300, holdMs - 220));
  });

  // Tactile click compression + dual concentric ripple in theme accent color
  window.__demoFx = (x, y) => {
    const cur = ensureCursor();
    const accent = getAccent();
    cur.inner.style.transform = 'scale(0.82)';
    setTimeout(() => { if (cur.inner) cur.inner.style.transform = 'scale(1)'; }, 135);

    const r1 = document.createElement('div');
    r1.style.cssText = \`position:fixed;left:\${x}px;top:\${y}px;width:20px;height:20px;
      border:2.5px solid \${accent};border-radius:50%;z-index:2147483645;pointer-events:none;
      animation:__demoRip .48s cubic-bezier(.16,1,.3,1) forwards\`;
    const r2 = document.createElement('div');
    r2.style.cssText = \`position:fixed;left:\${x}px;top:\${y}px;width:12px;height:12px;
      background:\${accent}59;border-radius:50%;z-index:2147483645;pointer-events:none;
      animation:__demoRing .32s ease-out forwards\`;
    document.documentElement.appendChild(r1);
    document.documentElement.appendChild(r2);
    setTimeout(() => { r1.remove(); r2.remove(); }, 520);
  };

  ensureCursor();
})();`;

async function aim(page, sel) {
  try {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) return null;
    const seed = Math.abs(Math.sin(box.x * 12.9898 + box.y * 78.233));
    const rx = (seed - 0.5) * Math.min(24, box.width * 0.26);
    const ry = (((seed * 9301) % 1) - 0.5) * Math.min(12, box.height * 0.22);
    const p = [
      Math.round((box.x + box.width / 2 + rx) * 10) / 10,
      Math.round((box.y + box.height / 2 + ry) * 10) / 10,
    ];
    await page.evaluate((v) => window.__demoMove ? window.__demoMove(v[0], v[1]) : null, p);
    await page.waitForTimeout(80);
    return p;
  } catch {
    return null;
  }
}

async function smoothScrollIntoView(page, sel) {
  try {
    const loc = page.locator(sel).first();
    const handle = await loc.elementHandle({ timeout: 5000 });
    if (!handle) return;
    await page.evaluate((el) => window.__demoSmoothScroll ? window.__demoSmoothScroll(el, 460) : el.scrollIntoView({ behavior: "smooth", block: "center" }), handle);
    await page.waitForTimeout(120);
  } catch {
    try { await page.locator(sel).first().scrollIntoViewIfNeeded(); } catch {}
  }
}

async function runSpotlight(page, sel, label = "", ms = 1400) {
  try {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) return;
    await page.evaluate(
      ({ b, l, d }) => window.__demoSpotlight ? window.__demoSpotlight(b, l, d) : new Promise(r => setTimeout(r, d)),
      { b: box, l: label, d: ms }
    );
  } catch {}
}

module.exports = { CURSOR_INIT_SCRIPT, aim, smoothScrollIntoView, runSpotlight };
