import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Audio } from '@remotion/media';
import './primitives.css';

export function easeOut(frame, start, end) {
  return interpolate(frame, [start, end], [0, 1], {
    easing: Easing.bezier(0.22, 1, 0.36, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

export function Reveal({ children, delay = 0, distance = 20, className = '', style = {} }) {
  const frame = useCurrentFrame();
  const p = easeOut(frame, delay, delay + 16);
  return (
    <div
      className={className}
      style={{
        opacity: p,
        transform: `translateY(${(1 - p) * distance}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Inject target app palette tokens from tokens.css into CSS custom properties.
 */
export function ThemeRoot({ theme = {}, children }) {
  const style = {};
  const map = {
    bg: '--demo-bg',
    surface: '--demo-surface',
    ink: '--demo-ink',
    muted: '--demo-muted',
    accent: '--demo-accent',
    accentSoft: '--demo-accent-soft',
    warn: '--demo-warn',
    warnSoft: '--demo-warn-soft',
    rule: '--demo-rule',
    stageBg: '--demo-stage-bg',
    stageInk: '--demo-stage-ink',
    fontDisplay: '--demo-font-display',
    fontSans: '--demo-font-sans',
    fontMono: '--demo-font-mono',
  };
  for (const [k, cssVar] of Object.entries(map)) {
    if (theme[k]) style[cssVar] = theme[k];
  }
  return (
    <AbsoluteFill className="dr-theme" style={style}>
      {children}
    </AbsoluteFill>
  );
}

/**
 * Primitive 1: Real web-fetched photo opening with Ken Burns drift, scrim, and attribution badge.
 */
export function PhotoOpening({ brand, kicker, headline, subline, image, credit, durationFrames }) {
  const frame = useCurrentFrame();
  const total = durationFrames || 180;
  const drift = interpolate(frame, [0, total], [1.0, 1.08], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div className="dr-photo-opening">
      <Img
        className="dr-photo-img"
        src={image.startsWith('/') || image.startsWith('http') ? image : staticFile(image)}
        style={{ transform: `scale(${drift.toFixed(4)})` }}
      />
      <div className="dr-photo-scrim" />
      <div className="dr-photo-inner">
        <div className="dr-photo-top">
          <div className="dr-brand">
            <span className="dr-brand-dot" />
            <span>{brand}</span>
          </div>
          {kicker && <div className="dr-kicker-dark">{kicker}</div>}
        </div>

        <div className="dr-photo-copy">
          <Reveal delay={4}>
            <h1>{headline}</h1>
          </Reveal>
          {subline && (
            <Reveal delay={22}>
              <p>{subline}</p>
            </Reveal>
          )}
        </div>

        {credit ? <div className="dr-photo-credit">{credit}</div> : <div />}
      </div>
    </div>
  );
}

/**
 * Primitive 2: Studio 2-column browser stage supporting container-scoped zoom keyframes,
 * optional full-width expansion windows (for dense desktop UIs), click pulses, and click SFX.
 */
export function CameraStage({
  brand,
  chapter = 'Live Walkthrough',
  urlBar = '',
  videoSrc,
  zoomKeyframes = [],
  expandWindows = [],
  clickFrames = [],
  rail,
  children,
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Smooth zoom inside overflow:hidden container (DOM + cursor stay aligned)
  let scale = 1;
  let originX = 50;
  let originY = 45;
  for (const kf of zoomKeyframes) {
    const enter = easeOut(frame, kf.fromFrame, kf.fromFrame + 22);
    const leave = kf.toFrame != null ? easeOut(frame, kf.toFrame - 16, kf.toFrame) : 0;
    const w = enter * (1 - leave);
    if (w > 0.001) {
      scale = 1 + ((kf.scale || 1.2) - 1) * w;
      originX = kf.originX ?? 50;
      originY = kf.originY ?? 45;
    }
  }

  // Optional expansion from studio 2-col (1296px) to wide 16:9 (1422px) on dense screens
  let expandP = 0;
  for (const win of expandWindows) {
    const enter = spring({ frame: Math.max(0, frame - win.fromFrame), fps, config: { damping: 22, stiffness: 120 } });
    const leave = win.toFrame != null ? easeOut(frame, win.toFrame - 18, win.toFrame) : 0;
    expandP = Math.max(expandP, enter * (1 - leave));
  }
  const browserWidth = Math.round(1296 + (1422 - 1296) * expandP);

  let ringAlpha = 0;
  for (const cf of clickFrames) {
    const a = interpolate(frame, [cf - 2, cf + 6, cf + 24], [0, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    ringAlpha = Math.max(ringAlpha, a);
  }

  const resolvedVideo = videoSrc.startsWith('/') || videoSrc.startsWith('http') ? videoSrc : staticFile(videoSrc);

  return (
    <div className="dr-studio">
      <div className="dr-studio-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        <div className="dr-chapter">{chapter}</div>
      </div>

      <div className="dr-studio-body">
        <div
          className="dr-browser-shell"
          style={{
            width: browserWidth,
            boxShadow: `0 24px 64px rgba(0,0,0,0.48), 0 0 0 ${4 * ringAlpha}px rgba(130,226,180,${0.75 * ringAlpha})`,
          }}
        >
          <div className="dr-browser-chrome">
            <div className="dr-traffic">
              <i />
              <i />
              <i />
            </div>
            {urlBar && <div className="dr-url-bar">{urlBar}</div>}
            <div style={{ width: 42 }} />
          </div>
          <div className="dr-viewport">
            <div
              className="dr-video-wrap"
              style={{
                transform: `scale(${scale.toFixed(4)})`,
                transformOrigin: `${originX}% ${originY}%`,
              }}
            >
              <OffthreadVideo muted src={resolvedVideo} className="dr-video" />
              {children}
            </div>
          </div>
        </div>

        {rail && expandP < 0.85 && (
          <div className="dr-rail" style={{ opacity: Math.max(0, 1 - expandP * 1.35) }}>
            {rail}
          </div>
        )}
      </div>

      {clickFrames.map((cf, idx) => (
        <Sequence key={idx} from={Math.max(0, cf)} durationInFrames={8}>
          <Audio src={staticFile('audio/click.wav')} volume={0.48} />
        </Sequence>
      ))}
    </div>
  );
}

/**
 * Primitive 3: Viewport-percentage spotlight overlay synced inside CameraStage.
 * Prefers DOM-measured `rect` ({ xPct, yPct, wPct, hPct }) from timestamps.json/timeline.json.
 */
export function SpotlightCallout({
  xPct,
  yPct,
  wPct,
  hPct,
  rect,
  label,
  tagPosition,
  fromFrame = 0,
  toFrame = 9999,
}) {
  const frame = useCurrentFrame();
  if (frame < fromFrame || frame > toFrame) return null;
  const x = rect?.xPct ?? xPct;
  const y = rect?.yPct ?? yPct;
  const w = rect?.wPct ?? wPct;
  const h = rect?.hPct ?? hPct;
  if (x == null || y == null || w == null || h == null || w <= 0 || h <= 0) return null;
  const enter = easeOut(frame, fromFrame, fromFrame + 14);
  const exit = toFrame < 9000 ? easeOut(frame, toFrame - 12, toFrame) : 0;
  const opacity = enter * (1 - exit);
  const resolvedTagPos = tagPosition || (y < 9 ? 'bottom' : 'top');
  const alignRight = x > 55 && resolvedTagPos !== 'right';
  return (
    <div
      className="dr-spotlight"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        width: `${w}%`,
        height: `${h}%`,
        opacity,
      }}
    >
      {label && (
        <div
          className={`dr-spotlight-tag dr-spotlight-tag-${resolvedTagPos}${alignRight ? ' dr-spotlight-tag-align-right' : ''}`}
        >
          {label}
        </div>
      )}
    </div>
  );
}

/**
 * Primitive 4: Truthful multi-region architecture diagram with directed animated arrows.
 */
export function FlowDiagram({
  brand,
  kicker = 'How It Is Built',
  headline,
  stackPills = [],
  regions = [],
  arrows = [],
  footerStats = [],
}) {
  const frame = useCurrentFrame();
  const cols = regions.map((_, idx) => (idx < regions.length - 1 ? '1fr 136px' : '1fr')).join(' ');

  return (
    <div className="dr-flow-stage">
      <div className="dr-flow-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        <div className="dr-kicker-light">{kicker}</div>
      </div>

      <div className="dr-flow-header">
        <Reveal delay={4}>
          <h1>{headline}</h1>
        </Reveal>
        {stackPills.length > 0 && (
          <Reveal delay={12} className="dr-stack-pills">
            {stackPills.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </Reveal>
        )}
      </div>

      <div className="dr-flow-grid" style={{ gridTemplateColumns: cols }}>
        {regions.map((reg, idx) => {
          const arrowInfo = arrows[idx] || {};
          const arrowDelay = arrowInfo.delay ?? (regions[idx + 1]?.delay ?? 40) - 14;
          const arrowP = idx < regions.length - 1 ? easeOut(frame, arrowDelay, arrowDelay + 18) : 0;
          return (
            <React.Fragment key={reg.phase || reg.title}>
              <Reveal delay={reg.delay ?? idx * 45} className="dr-flow-card">
                {reg.phase && <span className="dr-flow-phase">{reg.phase}</span>}
                <h2>{reg.title}</h2>
                <p>{reg.body}</p>
                {reg.code && <div className="dr-flow-code">{reg.code}</div>}
              </Reveal>
              {idx < regions.length - 1 && (
                <div className="dr-flow-arrow">
                  {arrowInfo.label && (
                    <span className="dr-flow-arrow-label" style={{ opacity: arrowP }}>
                      {arrowInfo.label}
                    </span>
                  )}
                  <svg width="104" height="24" viewBox="0 0 104 24">
                    <line
                      x1="4"
                      y1="12"
                      x2={4 + 86 * arrowP}
                      y2="12"
                      stroke="var(--demo-accent)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    {arrowP > 0.72 && (
                      <polygon
                        points="86,5 100,12 86,19"
                        fill="var(--demo-accent)"
                        opacity={interpolate(arrowP, [0.72, 1], [0, 1])}
                      />
                    )}
                  </svg>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {footerStats.length > 0 && (
        <Reveal delay={135} className="dr-flow-footer">
          {footerStats.map((s) => (
            <span key={s.label}>
              {s.label}: <strong>{s.value}</strong>
            </span>
          ))}
        </Reveal>
      )}
    </div>
  );
}

/**
 * Primitive 5: Spring counter/state delta pill.
 */
export function MetricFlip({ label, value, keyPrefix = '' }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 18, stiffness: 160 } });
  return (
    <div key={`${keyPrefix}-${value}`} className="dr-metric" style={{ transform: `scale(${0.97 + 0.03 * pop})` }}>
      <span className="dr-metric-label">{label}</span>
      <span className="dr-metric-value">{value}</span>
    </div>
  );
}

/**
 * Primitive 6: Studio step tracker & beat explanation rail.
 */
export function StepRail({ steps = [], activeIndex = 0, headline, detail, children }) {
  return (
    <>
      {steps.length > 0 && (
        <div className="dr-steps">
          {steps.map((label, idx) => {
            const cls = idx === activeIndex ? 'active' : idx < activeIndex ? 'done' : '';
            return (
              <div key={label} className={`dr-step ${cls}`}>
                <span className="dr-step-num">{idx < activeIndex ? '✓' : `0${idx + 1}`}</span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      )}
      <Reveal delay={4} className="dr-rail-head">
        <h2>{headline}</h2>
        {detail && <p>{detail}</p>}
      </Reveal>
      {children}
    </>
  );
}

/**
 * Primitive 7: Synced bottom safe-area caption bar.
 */
export function CaptionBar({ captions = [], fps = 30 }) {
  const frame = useCurrentFrame();
  const ms = (frame / fps) * 1000;
  const cue = captions.find((c) => c.startMs <= ms && c.endMs > ms);
  if (!cue) return null;
  return (
    <div className="dr-caption-bar">
      <span className="dr-caption-pill">{cue.text}</span>
    </div>
  );
}
