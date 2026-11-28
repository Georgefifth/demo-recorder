import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { CaptionCue } from "../types/storyboard";

interface CaptionsOverlayProps {
  narration?: string;
  captions?: CaptionCue[];
  theme: DesignSystem;
}

function buildFallbackCues(narration: string, durationSec: number): CaptionCue[] {
  const clean = narration.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?;—]+[.!?;—]?\s*/g) || [clean];
  const chunks: string[] = [];
  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    if (s.length <= 88) {
      chunks.push(s);
    } else {
      const words = s.split(/\s+/);
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > 82 && cur) {
          chunks.push(cur.trim());
          cur = w;
        } else {
          cur = cur ? `${cur} ${w}` : w;
        }
      }
      if (cur.trim()) chunks.push(cur.trim());
    }
  }
  const totalChars = chunks.reduce((acc, c) => acc + c.length, 0) || 1;
  const usableDur = Math.max(0.5, durationSec - 0.35);
  let cursor = 0.15;
  return chunks.map((text) => {
    const segDur = usableDur * (text.length / totalChars);
    const cue = { start: cursor, end: Math.min(durationSec - 0.1, cursor + segDur), text };
    cursor += segDur;
    return cue;
  });
}

export const CaptionsOverlay: React.FC<CaptionsOverlayProps> = ({
  narration,
  captions,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const durationSec = durationInFrames / fps;

  const resolvedCues =
    captions && captions.length > 0
      ? captions
      : narration
      ? buildFallbackCues(narration, durationSec)
      : [];

  const activeCue = resolvedCues.find(
    (c) => currentSec >= c.start && currentSec <= c.end
  );

  if (!activeCue) return null;

  const cueStartFrame = activeCue.start * fps;
  const cueEndFrame = Math.max(cueStartFrame + 2, activeCue.end * fps);
  const fadeFrames = Math.min(4, Math.max(0.5, (cueEndFrame - cueStartFrame) / 3));
  const opacity = interpolate(
    frame,
    [cueStartFrame, cueStartFrame + fadeFrames, cueEndFrame - fadeFrames, cueEndFrame],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const tokens = activeCue.text.split(
    /('[^']+'|\b\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|Hz|W|V|mm|MB|GB)\b)/g
  );

  return (
    <div
      style={{
        position: "absolute",
        left: 140,
        right: 140,
        bottom: 48,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        opacity,
      }}
    >
      <div
        style={{
          background: "rgba(6, 10, 18, 0.92)",
          border: `1px solid rgba(255, 255, 255, 0.18)`,
          borderRadius: 12,
          padding: "10px 24px",
          fontFamily: theme.fontBody,
          fontSize: 27,
          fontWeight: 600,
          color: "#F8FAFC",
          textAlign: "center",
          lineHeight: 1.35,
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
          maxWidth: 1320,
        }}
      >
        {tokens.map((tok, idx) => {
          const isQuoted = /^'[^']+'$/.test(tok);
          const isMetric = /^\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|Hz|W|V|mm|MB|GB)$/i.test(tok);
          if (isQuoted || isMetric) {
            return (
              <span key={idx} style={{ color: theme.accent, fontWeight: 700 }}>
                {tok.replace(/^'|'$/g, "")}
              </span>
            );
          }
          return <React.Fragment key={idx}>{tok}</React.Fragment>;
        })}
      </div>
    </div>
  );
};
