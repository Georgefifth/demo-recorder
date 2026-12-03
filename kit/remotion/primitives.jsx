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
  if (end <= start) return frame >= start ? 1 : 0;
  return interpolate(frame, [start, end], [0, 1], {
    easing: Easing.bezier(0.22, 1, 0.36, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

function resolveSrc(src) {
  if (!src) return '';
  return src.startsWith('/') || src.startsWith('http') || src.startsWith('data:') ? src : staticFile(src);
}

export function Reveal({ children, delay = 0, distance = 18, className = '', style = {} }) {
  const frame = useCurrentFrame();
  const p = easeOut(frame, delay, delay + 15);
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
 * Smooth cross-dissolve + micro-slide wrapper between beats (zero external package dependency).
 */
export function SceneTransition({
  durationInFrames = 90,
  fadeInFrames = 8,
  fadeOutFrames = 8,
  slidePx = 10,
  children,
}) {
  const frame = useCurrentFrame();
  const inP = fadeInFrames > 0 ? easeOut(frame, 0, fadeInFrames) : 1;
  const outStart = Math.max(fadeInFrames + 1, durationInFrames - fadeOutFrames);
  const outP = fadeOutFrames > 0 ? easeOut(frame, outStart, durationInFrames) : 0;
  const opacity = Math.min(inP, 1 - outP);
  const y = (1 - inP) * slidePx - outP * (slidePx * 0.5);
  return (
    <AbsoluteFill style={{ opacity, transform: `translateY(${y.toFixed(2)}px)` }}>
      {children}
    </AbsoluteFill>
  );
}

/**
 * Inject target app palette tokens into CSS custom properties.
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
    danger: '--demo-danger',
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
 * Optional v1 fallback: Real web-fetched photo opening with Ken Burns drift.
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
      <Img className="dr-photo-img" src={resolveSrc(image)} style={{ transform: `scale(${drift.toFixed(4)})` }} />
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

/* ==========================================================================
 * v2 LIVE STAGES (FullBleedStage + MobileSplitStage + CornerPill + Legacy CameraStage)
 * ========================================================================== */

export function CornerPill({ kicker, text, position = 'bottom-right', delay = 6 }) {
  const frame = useCurrentFrame();
  const p = easeOut(frame, delay, delay + 14);
  if (!text) return null;
  return (
    <div
      className={`dr-corner-pill dr-corner-${position}`}
      style={{ opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}
    >
      {kicker && <span className="dr-corner-kicker">{kicker}</span>}
      <span className="dr-corner-text">{text}</span>
    </div>
  );
}

/**
 * v2 Default Desktop Stage: 100% full-bleed 16:9 product footage with smooth camera zooms,
 * subtle top context bar, non-intrusive CornerPill, and automatic fastForward speed badge.
 */
export function FullBleedStage({
  videoSrc,
  zoomKeyframes = [],
  clickFrames = [],
  fastForwardWindows = [],
  cornerPill = null,
  topBar = null,
  children,
}) {
  const frame = useCurrentFrame();

  let scale = 1;
  let originX = 50;
  let originY = 45;
  for (const kf of zoomKeyframes) {
    const enter = easeOut(frame, kf.fromFrame, kf.fromFrame + 20);
    const leave = kf.toFrame != null ? easeOut(frame, kf.toFrame - 16, kf.toFrame) : 0;
    const w = enter * (1 - leave);
    if (w > 0.001) {
      scale = 1 + ((kf.scale || 1.18) - 1) * w;
      originX = kf.originX ?? 50;
      originY = kf.originY ?? 45;
    }
  }

  const activeFf = (fastForwardWindows || []).find((w) => frame >= w.fromFrame && frame <= w.toFrame);
  const resolvedVideo = resolveSrc(videoSrc);

  return (
    <div className="dr-fullbleed">
      <div
        className="dr-fullbleed-wrap"
        style={{
          transform: `scale(${scale.toFixed(4)})`,
          transformOrigin: `${originX}% ${originY}%`,
        }}
      >
        <OffthreadVideo muted src={resolvedVideo} className="dr-video" />
        {children}
      </div>

      {topBar && (
        <div className="dr-fullbleed-topbar">
          <div className="dr-topbar-left">
            <span className="dr-brand-dot" />
            <strong>{topBar.brand}</strong>
            {topBar.context && <span className="dr-topbar-ctx">· {topBar.context}</span>}
          </div>
          {topBar.badge && <div className="dr-topbar-badge">{topBar.badge}</div>}
        </div>
      )}

      {activeFf && (
        <div className="dr-ff-badge">
          <span className="dr-ff-icon">▶▶</span>
          <span>{activeFf.label || `recorded session · ${Math.round(activeFf.speed || 5)}x waits sped up`}</span>
        </div>
      )}

      {cornerPill && (
        <CornerPill
          kicker={cornerPill.kicker}
          text={cornerPill.text}
          position={cornerPill.position || 'bottom-right'}
          delay={cornerPill.delay ?? 8}
        />
      )}

      {(clickFrames || []).map((cf, idx) => (
        <Sequence key={idx} from={Math.max(0, cf)} durationInFrames={8}>
          <Audio src={staticFile('audio/sfx-click.wav')} volume={0.45} />
        </Sequence>
      ))}
    </div>
  );
}

/**
 * v2 Portrait Mobile Stage (SuuS / Second Look pattern):
 * Phone frame on left + live streaming action/voice log checklist on right.
 */
export function MobileSplitStage({
  brand,
  kicker = 'Live Mobile Flow',
  deviceLabel = 'Mobile Preview',
  videoSrc,
  logItems = [],
  headline,
  subline,
  clickFrames = [],
  children,
}) {
  const frame = useCurrentFrame();
  const resolvedVideo = resolveSrc(videoSrc);

  return (
    <div className="dr-mobile-stage">
      <div className="dr-mobile-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        <div className="dr-kicker-light">{kicker}</div>
      </div>

      <div className="dr-mobile-grid">
        <div className="dr-phone-col">
          <div className="dr-phone-bezel">
            <div className="dr-phone-notch" />
            <div className="dr-phone-screen">
              <OffthreadVideo muted src={resolvedVideo} className="dr-video" />
              {children}
            </div>
          </div>
          {deviceLabel && <div className="dr-phone-label">{deviceLabel}</div>}
        </div>

        <div className="dr-mobile-log-col">
          <Reveal delay={4} className="dr-mobile-header">
            {headline && <h1>{headline}</h1>}
            {subline && <p>{subline}</p>}
          </Reveal>

          <div className="dr-stream-log">
            {logItems.map((item, idx) => {
              const showAt = item.fromFrame ?? idx * 32;
              const p = easeOut(frame, showAt, showAt + 12);
              const nextAt = logItems[idx + 1]?.fromFrame ?? 999999;
              const state = frame < showAt ? 'pending' : frame >= nextAt ? 'done' : item.status || 'active';
              if (frame < showAt && item.hideUntilActive) return null;
              return (
                <div
                  key={idx}
                  className={`dr-stream-item dr-stream-${state}`}
                  style={{
                    opacity: frame < showAt ? 0.35 : p,
                    transform: `translateY(${(1 - p) * 10}px)`,
                  }}
                >
                  <span className="dr-stream-dot">{state === 'done' ? '✓' : idx + 1}</span>
                  <div className="dr-stream-body">
                    {item.role && <span className="dr-stream-role">{item.role}</span>}
                    <div className="dr-stream-text">{item.text}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {(clickFrames || []).map((cf, idx) => (
        <Sequence key={idx} from={Math.max(0, cf)} durationInFrames={8}>
          <Audio src={staticFile('audio/sfx-click.wav')} volume={0.45} />
        </Sequence>
      ))}
    </div>
  );
}

/**
 * Legacy v1 Studio Stage (retained for backward compatibility).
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

  const resolvedVideo = resolveSrc(videoSrc);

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

      {(clickFrames || []).map((cf, idx) => (
        <Sequence key={idx} from={Math.max(0, cf)} durationInFrames={8}>
          <Audio src={staticFile('audio/click.wav')} volume={0.48} />
        </Sequence>
      ))}
    </div>
  );
}

/**
 * Optional measured spotlight callout. Defaults to low-intrusion 'subtle' variant;
 * 'classic' restores heavy dim-box styling for legacy callers.
 */
export function SpotlightCallout({
  xPct,
  yPct,
  wPct,
  hPct,
  rect,
  label,
  tagPosition,
  variant = 'subtle',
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
  const resolvedTagPos = tagPosition || (y < 10 ? 'bottom' : 'top');
  const alignRight = x > 55 && resolvedTagPos !== 'right';
  const cls = variant === 'classic' ? 'dr-spotlight dr-spotlight-classic' : 'dr-spotlight dr-spotlight-subtle';
  return (
    <div
      className={cls}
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

/* ==========================================================================
 * 4 DOMAIN-NATIVE OPENING HOOK PRIMITIVES
 * ========================================================================== */

/**
 * Hook 1: CardFlipStamp (SecondLook pattern)
 * Everyday scenario card flips in 3D to reveal hidden flaw/risk + slammed rubber stamp.
 */
export function CardFlipStamp({
  brand,
  kicker = 'The Hidden Catch',
  headline,
  subline,
  frontCard = {},
  backCard = {},
  stampText = 'FLAGGED',
  stampTone = 'danger',
  flipAtFrame = 42,
  stampAtFrame = 72,
  sfx = true,
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const flipP = interpolate(frame, [flipAtFrame, flipAtFrame + 20], [0, 1], {
    easing: Easing.bezier(0.32, 0.04, 0.22, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rotY = flipP * 180;
  const showBack = rotY >= 90;

  const stampSpring = spring({
    frame: Math.max(0, frame - stampAtFrame),
    fps,
    config: { damping: 14, stiffness: 220 },
  });
  const stampVisible = frame >= stampAtFrame;
  const stampScale = interpolate(stampSpring, [0, 1], [1.9, 1]);

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <div className="dr-flip-layout">
        <div className="dr-flip-copy">
          <Reveal delay={4}>
            <h1>{headline}</h1>
          </Reveal>
          {subline && (
            <Reveal delay={16}>
              <p>{subline}</p>
            </Reveal>
          )}
        </div>

        <div className="dr-flip-perspective">
          <div className="dr-flip-card" style={{ transform: `rotateY(${rotY.toFixed(1)}deg)` }}>
            {/* Front Face */}
            <div className="dr-flip-face dr-flip-front" style={{ opacity: showBack ? 0 : 1 }}>
              <div className="dr-card-header-row">
                {frontCard.tag && <span className="dr-pill-muted">{frontCard.tag}</span>}
                {frontCard.badge && <span className="dr-pill-accent">{frontCard.badge}</span>}
              </div>
              <h2>{frontCard.title}</h2>
              {frontCard.meta && <div className="dr-card-meta">{frontCard.meta}</div>}
              {Array.isArray(frontCard.rows) && frontCard.rows.length > 0 && (
                <div className="dr-card-rows">
                  {frontCard.rows.map((r, i) => (
                    <div key={i} className="dr-card-row">
                      <span>{r.label}</span>
                      <strong>{r.value}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Back Face */}
            <div className="dr-flip-face dr-flip-back" style={{ opacity: showBack ? 1 : 0 }}>
              <div className="dr-card-header-row">
                {backCard.tag && <span className="dr-pill-danger">{backCard.tag}</span>}
                {backCard.badge && <span className="dr-pill-muted">{backCard.badge}</span>}
              </div>
              <h2>{backCard.title}</h2>
              {backCard.detail && <p className="dr-card-detail">{backCard.detail}</p>}
              {backCard.quote && <blockquote className="dr-card-quote">{backCard.quote}</blockquote>}
              {backCard.source && <div className="dr-card-source">{backCard.source}</div>}

              {stampVisible && (
                <div
                  className={`dr-stamp-seal dr-stamp-${stampTone}`}
                  style={{
                    opacity: Math.min(1, stampSpring * 1.4),
                    transform: `rotate(-8deg) scale(${stampScale.toFixed(3)})`,
                  }}
                >
                  {stampText}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {sfx && (
        <>
          <Sequence from={Math.max(0, flipAtFrame)} durationInFrames={12}>
            <Audio src={staticFile('audio/sfx-whoosh.wav')} volume={0.55} />
          </Sequence>
          <Sequence from={Math.max(0, stampAtFrame)} durationInFrames={12}>
            <Audio src={staticFile('audio/sfx-stamp.wav')} volume={0.75} />
          </Sequence>
        </>
      )}
    </div>
  );
}

/**
 * Hook 2: DotMatrixScale (HalfTime / SuuS pattern)
 * Animated count + tactile dot grid visualizing scale or painful step count.
 */
export function DotMatrixScale({
  brand,
  kicker = 'Scale Of Problem',
  headline,
  subline,
  totalDots = 60,
  highlightCount = 12,
  columns = 15,
  statNumber,
  statLabel,
  highlightLegend = 'Affected / Manual steps',
  baselineLegend = 'Baseline units',
  sourceNote,
  sfx = true,
}) {
  const frame = useCurrentFrame();
  const countP = easeOut(frame, 8, 52);
  const activeLit = Math.round(highlightCount * countP);
  const displayStat = statNumber != null ? statNumber : activeLit;

  const dots = Array.from({ length: totalDots }, (_, i) => i < activeLit);

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <div className="dr-matrix-layout">
        <div className="dr-matrix-left">
          <Reveal delay={4}>
            <div className="dr-big-stat">{displayStat}</div>
            {statLabel && <div className="dr-big-stat-label">{statLabel}</div>}
          </Reveal>
          <Reveal delay={14}>
            <h1>{headline}</h1>
          </Reveal>
          {subline && (
            <Reveal delay={24}>
              <p className="dr-lead-muted">{subline}</p>
            </Reveal>
          )}
          <div className="dr-matrix-legend">
            <span><i className="dr-dot-swatch dr-dot-hot" /> {highlightLegend}</span>
            <span><i className="dr-dot-swatch" /> {baselineLegend}</span>
          </div>
          {sourceNote && <div className="dr-source-foot">{sourceNote}</div>}
        </div>

        <div className="dr-matrix-grid" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
          {dots.map((hot, idx) => (
            <span key={idx} className={`dr-matrix-dot ${hot ? 'hot' : ''}`} />
          ))}
        </div>
      </div>

      {sfx && (
        <Sequence from={46} durationInFrames={15}>
          <Audio src={staticFile('audio/sfx-chime.wav')} volume={0.42} />
        </Sequence>
      )}
    </div>
  );
}

/**
 * Hook 3: AlertWallQuiz (Sherlog pattern)
 * Animated multi-tile telemetry/alert grid posing a question before revealing the culprit.
 */
export function AlertWallQuiz({
  brand,
  kicker = 'Root Cause',
  headline,
  tiles = [],
  question = 'Which node triggered the cascade?',
  revealAnswer = '',
  revealAtFrame = 78,
  sfx = true,
}) {
  const frame = useCurrentFrame();
  const revealed = frame >= revealAtFrame;
  const cols = tiles.length <= 6 ? 3 : 4;

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <div className="dr-alertwall-head">
        <Reveal delay={4}>
          <h1>{headline}</h1>
        </Reveal>
        <div className={`dr-quiz-pill ${revealed ? 'revealed' : ''}`}>
          <span>{revealed ? revealAnswer : question}</span>
        </div>
      </div>

      <div className="dr-alertwall-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {tiles.map((t, idx) => {
          const p = easeOut(frame, 6 + idx * 3, 20 + idx * 3);
          const isCulprit = revealed && t.isCulprit;
          const isAlert = t.status === 'alert' || t.status === 'danger';
          const waveShift = (frame * 3 + idx * 11) % 60;
          return (
            <div
              key={t.name || idx}
              className={`dr-alert-tile ${isAlert ? 'is-alert' : ''} ${isCulprit ? 'is-culprit' : ''}`}
              style={{ opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}
            >
              <div className="dr-alert-tile-top">
                <strong>{t.name}</strong>
                <span className="dr-alert-badge">{isCulprit ? 'ROOT' : t.badge || t.status || 'WARN'}</span>
              </div>
              <div className="dr-alert-metric">{t.metric}</div>
              <svg width="100%" height="38" viewBox="0 0 180 38" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke={isCulprit ? 'var(--demo-accent)' : isAlert ? 'var(--demo-danger)' : 'var(--demo-muted)'}
                  strokeWidth="2.4"
                  strokeDasharray={isAlert ? '180' : undefined}
                  strokeDashoffset={isAlert ? -waveShift : 0}
                  points="0,28 24,26 46,29 66,14 88,24 112,8 136,18 160,11 180,15"
                />
              </svg>
            </div>
          );
        })}
      </div>

      {sfx && (
        <>
          <Sequence from={12} durationInFrames={12}>
            <Audio src={staticFile('audio/sfx-alert.wav')} volume={0.45} />
          </Sequence>
          <Sequence from={Math.max(0, revealAtFrame)} durationInFrames={14}>
            <Audio src={staticFile('audio/sfx-chime.wav')} volume={0.5} />
          </Sequence>
        </>
      )}
    </div>
  );
}

/**
 * Hook 4: WaveformStat (Septris pattern)
 * Animated live waveform paired with cited numerical columns.
 */
export function WaveformStat({
  brand,
  kicker = 'Clinical / Telemetry Signal',
  headline,
  subline,
  stats = [],
  waveType = 'ecg',
  sourceNote,
}) {
  const frame = useCurrentFrame();
  const sweep = easeOut(frame, 4, 58);
  const pathD =
    waveType === 'ecg'
      ? 'M0,75 L70,75 L90,70 L105,78 L120,20 L134,112 L150,62 L175,75 L250,75 L270,69 L286,78 L302,16 L316,116 L332,58 L358,75 L450,75 L472,70 L488,77 L504,22 L518,110 L535,60 L560,75 L660,75'
      : 'M0,92 Q60,84 115,62 T230,52 T345,28 T460,44 T575,18 L660,24';
  const totalLen = 960;

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <div className="dr-wave-body">
        <Reveal delay={4}>
          <h1 className="dr-wave-headline">{headline}</h1>
          {subline && <p className="dr-lead-muted" style={{ marginTop: 14 }}>{subline}</p>}
        </Reveal>

        <div className="dr-wave-panel">
          <svg width="100%" height="140" viewBox="0 0 660 130" preserveAspectRatio="none">
            <line x1="0" y1="75" x2="660" y2="75" stroke="var(--demo-rule)" strokeWidth="1" strokeDasharray="4 6" />
            <path
              d={pathD}
              fill="none"
              stroke="var(--demo-accent)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={totalLen}
              strokeDashoffset={(1 - sweep) * totalLen}
            />
          </svg>
        </div>

        <div className="dr-wave-stats" style={{ gridTemplateColumns: `repeat(${Math.max(1, stats.length)}, 1fr)` }}>
          {stats.map((st, idx) => (
            <Reveal key={idx} delay={16 + idx * 10} className="dr-wave-stat-card">
              <div className="dr-wave-val">{st.value}</div>
              <div className="dr-wave-lbl">{st.label}</div>
              {st.citation && <div className="dr-wave-cite">{st.citation}</div>}
            </Reveal>
          ))}
        </div>

        {sourceNote && <div className="dr-source-foot">{sourceNote}</div>}
      </div>
    </div>
  );
}

/* ==========================================================================
 * 3 ENGINEERING PROOF PRIMITIVES + 1 CALLBACK CLOSING
 * ========================================================================== */

/**
 * Proof 1: BenchmarkBars (HalfTime / Septris / Sherlog + origin/master DataChart heritage)
 */
export function BenchmarkBars({
  brand,
  kicker = 'Measured Benchmark',
  headline,
  bars = [],
  limitations = [],
  sourceNote,
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalMax = Math.max(1, ...bars.map((b) => Number(b.maxValue ?? b.value) || 0));

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <Reveal delay={4}>
        <h1 className="dr-bench-headline">{headline}</h1>
      </Reveal>

      <div className={`dr-bench-grid ${limitations.length > 0 ? 'has-limits' : ''}`}>
        <div className="dr-bench-panel">
          {bars.map((b, idx) => {
            const grow = spring({
              frame: Math.max(0, frame - 8 - idx * 6),
              fps,
              config: { damping: 18, stiffness: 110 },
            });
            const pct = Math.min(100, Math.max(2, ((Number(b.value) || 0) / (b.maxValue || globalMax)) * 100)) * grow;
            return (
              <div key={b.label || idx} className={`dr-bar-row ${b.isOurs ? 'is-ours' : ''}`}>
                <div className="dr-bar-meta">
                  <div>
                    <span className="dr-bar-label">{b.label}</span>
                    {b.note && <span className="dr-bar-note">{b.note}</span>}
                  </div>
                  <span className="dr-bar-val">{b.displayValue ?? `${Math.round((Number(b.value) || 0) * grow)}`}</span>
                </div>
                <div className="dr-bar-track">
                  <div className="dr-bar-fill" style={{ width: `${pct.toFixed(2)}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {limitations.length > 0 && (
          <div className="dr-limits-panel">
            <div className="dr-limits-title">Honest Scope & Boundaries</div>
            {limitations.map((lim, idx) => (
              <Reveal key={idx} delay={18 + idx * 8} className="dr-limit-item">
                {lim}
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {sourceNote && <div className="dr-source-foot">{sourceNote}</div>}
    </div>
  );
}

/**
 * Proof 2: CodePipelineSync (Septris pattern)
 * Animated architecture steps on left synchronized with real syntax-highlighted source code on right.
 */
export function CodePipelineSync({
  brand,
  kicker = 'Architecture & Real Code',
  headline,
  steps = [],
  activeStepFrames = [0, 45, 90, 135],
  codeFile = 'src/pipeline.ts',
  codeLines = [],
  highlightRanges = [[1, 4]],
}) {
  const frame = useCurrentFrame();
  let activeIdx = 0;
  for (let i = 0; i < activeStepFrames.length; i++) {
    if (frame >= activeStepFrames[i]) activeIdx = i;
  }
  const activeRange = highlightRanges[activeIdx] || highlightRanges[0] || [1, 1];
  const [hlStart, hlEnd] = activeRange;

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <Reveal delay={4}>
        <h1 className="dr-bench-headline">{headline}</h1>
      </Reveal>

      <div className="dr-code-sync-grid">
        <div className="dr-code-steps">
          {steps.map((st, idx) => {
            const state = idx === activeIdx ? 'active' : idx < activeIdx ? 'done' : 'idle';
            return (
              <div key={st.title || idx} className={`dr-sync-step dr-sync-${state}`}>
                <div className="dr-sync-num">{state === 'done' ? '✓' : `0${idx + 1}`}</div>
                <div>
                  <div className="dr-sync-title">{st.title}</div>
                  {st.detail && <div className="dr-sync-detail">{st.detail}</div>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="dr-code-pane">
          <div className="dr-code-pane-head">
            <span className="dr-code-file">{codeFile}</span>
            <span className="dr-code-range">L{hlStart}–L{hlEnd}</span>
          </div>
          <div className="dr-code-lines">
            {codeLines.map((line, idx) => {
              const ln = idx + 1;
              const isLit = ln >= hlStart && ln <= hlEnd;
              return (
                <div key={ln} className={`dr-code-line ${isLit ? 'lit' : 'dim'}`}>
                  <span className="dr-code-ln">{String(ln).padStart(2, ' ')}</span>
                  <code>{line}</code>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Proof 3: LiveDataFlow (SecondLook pattern)
 * Horizontal pipeline on top + live transforming JSON/record inspector tray underneath.
 */
export function LiveDataFlow({
  brand,
  kicker = 'Data Transformation Pipeline',
  headline,
  steps = [],
  sampleStates = [],
  stepFrames = [0, 42, 84, 126],
  footerStats = [],
}) {
  const frame = useCurrentFrame();
  let activeIdx = 0;
  for (let i = 0; i < stepFrames.length; i++) {
    if (frame >= stepFrames[i]) activeIdx = i;
  }
  const activeSample = sampleStates[Math.min(activeIdx, Math.max(0, sampleStates.length - 1))] || {};
  const cols = steps.map((_, idx) => (idx < steps.length - 1 ? '1fr 56px' : '1fr')).join(' ');

  return (
    <div className="dr-stage-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        {kicker && <div className="dr-kicker-light">{kicker}</div>}
      </div>

      <Reveal delay={4}>
        <h1 className="dr-bench-headline">{headline}</h1>
      </Reveal>

      <div className="dr-liveflow-grid" style={{ gridTemplateColumns: cols }}>
        {steps.map((st, idx) => {
          const isActive = idx === activeIdx;
          const isDone = idx < activeIdx;
          return (
            <React.Fragment key={st.title || idx}>
              <div className={`dr-liveflow-card ${isActive ? 'active' : isDone ? 'done' : ''}`}>
                <span className="dr-flow-phase">{st.phase || `0${idx + 1}`}</span>
                <h3>{st.title}</h3>
                <p>{st.body}</p>
              </div>
              {idx < steps.length - 1 && (
                <div className="dr-liveflow-arrow">→</div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="dr-sample-tray">
        <div className="dr-sample-tray-head">
          <span>LIVE RECORD PAYLOAD · STEP 0{activeIdx + 1}</span>
          <strong>{activeSample.label || steps[activeIdx]?.title || ''}</strong>
        </div>
        <div className="dr-sample-chips">
          {Object.entries(activeSample.fields || {}).map(([k, v]) => (
            <div key={k} className="dr-sample-chip">
              <span className="dr-chip-k">{k}</span>
              <span className="dr-chip-v">{String(v)}</span>
            </div>
          ))}
        </div>
      </div>

      {footerStats.length > 0 && (
        <div className="dr-flow-footer">
          {footerStats.map((s) => (
            <span key={s.label}>
              {s.label}: <strong>{s.value}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Closing Primitive: CallbackClosing (HalfTime / SecondLook / SuuS pattern)
 * Visual callback delta + side-by-side Live URL + GitHub Repo badges (+ optional verified QR image).
 */
export function CallbackClosing({
  brand,
  headline,
  subline,
  delta = null,
  liveUrl = '',
  repoUrl = '',
  qrSrc = null,
  footnote = '',
}) {
  return (
    <div className="dr-stage-canvas dr-closing-canvas">
      <div className="dr-stage-top">
        <div className="dr-brand">
          <span className="dr-brand-dot" />
          <span>{brand}</span>
        </div>
        <div className="dr-kicker-light">Verified & Shipped</div>
      </div>

      <div className="dr-closing-center">
        {delta && (
          <Reveal delay={4} className="dr-closing-delta">
            <div className="dr-delta-box before">
              <span>{delta.beforeLabel}</span>
              <strong>{delta.beforeValue}</strong>
            </div>
            <div className="dr-delta-arrow">→</div>
            <div className="dr-delta-box after">
              <span>{delta.afterLabel}</span>
              <strong>{delta.afterValue}</strong>
            </div>
          </Reveal>
        )}

        <Reveal delay={12}>
          <h1 className="dr-closing-headline">{headline}</h1>
        </Reveal>
        {subline && (
          <Reveal delay={20}>
            <p className="dr-closing-sub">{subline}</p>
          </Reveal>
        )}

        <Reveal delay={28} className="dr-closing-links">
          {liveUrl && (
            <div className="dr-link-badge primary">
              <span className="dr-link-kicker">TRY IT LIVE</span>
              <strong>{liveUrl.replace(/^https?:\/\//, '')}</strong>
            </div>
          )}
          {repoUrl && (
            <div className="dr-link-badge">
              <span className="dr-link-kicker">SOURCE CODE</span>
              <strong>{repoUrl.replace(/^https?:\/\//, '')}</strong>
            </div>
          )}
          {qrSrc && (
            <div className="dr-closing-qr">
              <Img src={resolveSrc(qrSrc)} style={{ width: 96, height: 96 }} />
            </div>
          )}
        </Reveal>
      </div>

      {footnote ? <div className="dr-source-foot">{footnote}</div> : <div />}
    </div>
  );
}

/* ==========================================================================
 * v1 ARCHITECTURE / METRIC / RAIL / CAPTION EXPORTS (Retained & Enhanced)
 * ========================================================================== */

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
 * Synced caption bar supporting 'slim-bottom' (default v2), 'pill' (legacy), or 'off'.
 */
export function CaptionBar({ captions = [], fps = 30, mode = 'slim-bottom' }) {
  if (mode === 'off') return null;
  const frame = useCurrentFrame();
  const ms = (frame / fps) * 1000;
  const cue = captions.find((c) => c.startMs <= ms && c.endMs > ms);
  if (!cue) return null;
  if (mode === 'pill') {
    return (
      <div className="dr-caption-bar">
        <span className="dr-caption-pill">{cue.text}</span>
      </div>
    );
  }
  return (
    <div className="dr-caption-slim-wrap">
      <span className="dr-caption-slim">{cue.text}</span>
    </div>
  );
}
