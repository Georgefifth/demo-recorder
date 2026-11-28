"use strict";

// Screen Studio-style Floating macOS Desktop Window Frame generator.
// Inner viewport is locked to an EXACT 16:9 integer aspect ratio (1664x936 on 1080p)
// so scaled 1920x1080 browser footage has zero vertical squish and SAR remains 1:1.

const fs = require("fs");
const { chromium } = require("playwright");
const themes = require("../themes");

function getFrameGeometry(width = 1920, height = 1080) {
  // 1664x936 is exact 16:9 (104 * 16 x 104 * 9), ~86.7% of 1920x1080
  const unit = Math.round((width * 0.867) / 16 / 2) * 2; // 104 on 1080p
  const innerW = unit * 16;                              // 1664
  const innerH = unit * 9;                               // 936
  const barH = Math.round((height * 0.035) / 2) * 2;     // 38px titlebar
  const winW = innerW;                                   // 1664
  const winH = innerH + barH;                            // 974
  const winX = Math.round((width - winW) / 4) * 2;       // 128
  const winY = Math.round((height - winH) / 4) * 2;      // 52
  const innerX = winX;                                   // 128
  const innerY = winY + barH;                            // 90
  return { width, height, winX, winY, winW, winH, barH, innerX, innerY, innerW, innerH };
}

async function ensureFrameOverlay(outFile, opts = {}) {
  if (fs.existsSync(outFile)) return getFrameGeometry(opts.width, opts.height);
  const { width = 1920, height = 1080, preset = "dark-premium", label = "live application" } = opts;
  const t = themes[preset] || themes["dark-premium"];
  const geom = getFrameGeometry(width, height);

  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width, height } });
    await p.setContent(`<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">
      <canvas id="c" width="${width}" height="${height}"></canvas>
      <script>
        const G = ${JSON.stringify(geom)};
        const T = ${JSON.stringify(t)};
        const label = ${JSON.stringify(label)};
        const isLight = T.theme === "light";
        const c = document.getElementById("c");
        const ctx = c.getContext("2d");

        // 1. Paint themed desktop wallpaper
        const grad = ctx.createRadialGradient(G.width * 0.5, G.height * 0.4, 80, G.width * 0.5, G.height * 0.5, G.width * 0.85);
        grad.addColorStop(0, T.bg1 || "#0d1b2e");
        grad.addColorStop(1, T.bg2 || "#05080f");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, G.width, G.height);

        // Ambient accent corner glows
        const glow1 = ctx.createRadialGradient(G.width * 0.12, G.height * 0.08, 10, G.width * 0.12, G.height * 0.08, G.width * 0.48);
        glow1.addColorStop(0, (T.accent || "#5eead4") + (isLight ? "28" : "33"));
        glow1.addColorStop(1, "transparent");
        ctx.fillStyle = glow1;
        ctx.fillRect(0, 0, G.width, G.height);

        const glow2 = ctx.createRadialGradient(G.width * 0.88, G.height * 0.92, 10, G.width * 0.88, G.height * 0.92, G.width * 0.45);
        glow2.addColorStop(0, (T.accent || "#5eead4") + (isLight ? "22" : "26"));
        glow2.addColorStop(1, "transparent");
        ctx.fillStyle = glow2;
        ctx.fillRect(0, 0, G.width, G.height);

        // Subtle architectural grid on wallpaper
        ctx.strokeStyle = isLight ? "rgba(0,0,0,0.045)" : "rgba(255,255,255,0.035)";
        ctx.lineWidth = 1;
        for (let x = 0; x < G.width; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, G.height); ctx.stroke();
        }
        for (let y = 0; y < G.height; y += 64) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(G.width, y); ctx.stroke();
        }

        // 2. Draw floating window drop shadow
        const R = 16;
        ctx.save();
        ctx.shadowColor = isLight ? "rgba(15, 23, 42, 0.26)" : "rgba(0, 0, 0, 0.72)";
        ctx.shadowBlur = 64;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 26;
        ctx.fillStyle = isLight ? "#ffffff" : "#0b101b";
        ctx.beginPath();
        ctx.roundRect(G.winX, G.winY, G.winW, G.winH, R);
        ctx.fill();
        ctx.restore();

        // 3. Draw macOS Titlebar
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(G.winX, G.winY, G.winW, G.barH + R, [R, R, 0, 0]);
        ctx.clip();
        const barGrad = ctx.createLinearGradient(0, G.winY, 0, G.winY + G.barH);
        if (isLight) {
          barGrad.addColorStop(0, "#f8fafc");
          barGrad.addColorStop(1, "#eef2f6");
        } else {
          barGrad.addColorStop(0, "#161f30");
          barGrad.addColorStop(1, "#0f1726");
        }
        ctx.fillStyle = barGrad;
        ctx.fillRect(G.winX, G.winY, G.winW, G.barH);

        // Traffic light dots
        const dots = [["#ff5f56", "#e0443e"], ["#ffbd2e", "#dea123"], ["#27c93f", "#1aab29"]];
        dots.forEach(([fill, stroke], idx) => {
          const cx = G.winX + 24 + idx * 22;
          const cy = G.winY + G.barH / 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = stroke;
          ctx.stroke();
        });

        // Centered URL / App pill inside titlebar
        const pillW = 380, pillH = 24;
        const pillX = G.winX + (G.winW - pillW) / 2;
        const pillY = G.winY + (G.barH - pillH) / 2;
        ctx.fillStyle = isLight ? "rgba(0,0,0,0.055)" : "rgba(255,255,255,0.065)";
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 6);
        ctx.fill();

        ctx.fillStyle = isLight ? "#475569" : "#94a3b8";
        ctx.font = "600 12.5px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, G.winX + G.winW / 2, G.winY + G.barH / 2 + 0.5);

        // Bottom hairline of titlebar
        ctx.strokeStyle = isLight ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(G.winX, G.innerY - 0.5);
        ctx.lineTo(G.winX + G.winW, G.innerY - 0.5);
        ctx.stroke();
        ctx.restore();

        // 4. Punch out transparent hole for the inner video viewport
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.roundRect(G.innerX, G.innerY, G.innerW, G.innerH, [0, 0, R, R]);
        ctx.fill();
        ctx.restore();

        // 5. Crisp outer glass ring around the whole floating window
        ctx.strokeStyle = isLight ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.16)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(G.winX + 0.75, G.winY + 0.75, G.winW - 1.5, G.winH - 1.5, R);
        ctx.stroke();
      </script>
    </body></html>`);
    await p.screenshot({ path: outFile, omitBackground: true });
  } finally {
    await b.close();
  }
  return geom;
}

module.exports = { getFrameGeometry, ensureFrameOverlay };
