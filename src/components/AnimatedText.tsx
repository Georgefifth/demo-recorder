import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";

interface AnimatedTextProps {
  text: string;
  theme: DesignSystem;
  delayFrames?: number;
  fontSize?: number;
  fontWeight?: number;
  fontFamily?: string;
  color?: string;
  mode?: "words" | "line" | "typewriter";
  highlightTerms?: string[];
  style?: React.CSSProperties;
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({
  text,
  theme,
  delayFrames = 0,
  fontSize = 28,
  fontWeight = 600,
  fontFamily,
  color,
  mode = "words",
  highlightTerms = [],
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const localFrame = Math.max(0, frame - delayFrames);

  if (mode === "typewriter") {
    const charsToShow = Math.floor(
      interpolate(localFrame, [0, Math.max(12, text.length * 1.1)], [0, text.length], {
        extrapolateRight: "clamp",
      })
    );
    return (
      <span
        style={{
          fontFamily: fontFamily || theme.fontMono,
          fontSize,
          fontWeight,
          color: color || theme.ink,
          ...style,
        }}
      >
        {text.slice(0, charsToShow)}
        {localFrame > 0 && charsToShow < text.length && (
          <span style={{ color: theme.accent }}>▋</span>
        )}
      </span>
    );
  }

  if (mode === "line") {
    const progress = spring({
      frame: localFrame,
      fps,
      config: { damping: 18, stiffness: 120 },
    });
    return (
      <div
        style={{
          fontFamily: fontFamily || theme.fontDisplay,
          fontSize,
          fontWeight,
          color: color || theme.ink,
          opacity: progress,
          transform: `translateY(${(1 - progress) * 16}px)`,
          ...style,
        }}
      >
        {renderHighlightedTokens(text, theme, highlightTerms)}
      </div>
    );
  }

  const words = text.trim().split(/\s+/);
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.28em",
        fontFamily: fontFamily || theme.fontDisplay,
        fontSize,
        fontWeight,
        color: color || theme.ink,
        ...style,
      }}
    >
      {words.map((word, idx) => {
        const wSpring = spring({
          frame: Math.max(0, localFrame - idx * 2),
          fps,
          config: { damping: 18, stiffness: 140 },
        });
        const cleanWord = word.replace(/^['"]|['".,;!?]$/g, "");
        const isQuoted = /^'.+'$/.test(word);
        const isMetric = /^\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|Hz|W|V|mm|MB|GB)$/i.test(cleanWord);
        const isHighlighted =
          isQuoted ||
          isMetric ||
          highlightTerms.some((t) => cleanWord.toLowerCase() === t.toLowerCase());

        return (
          <span
            key={idx}
            style={{
              display: "inline-block",
              opacity: wSpring,
              transform: `translateY(${(1 - wSpring) * 12}px)`,
              color: isHighlighted ? theme.accent : color || theme.ink,
            }}
          >
            {word.replace(/^'|'$/g, "")}
          </span>
        );
      })}
    </div>
  );
};

function renderHighlightedTokens(
  text: string,
  theme: DesignSystem,
  highlightTerms: string[]
): React.ReactNode {
  const parts = text.split(/('[^']+'|\b\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|Hz|W|V|mm|MB|GB)\b)/g);
  return parts.map((part, i) => {
    const isQuoted = /^'[^']+'$/.test(part);
    const isMetric = /^\$?\d+(?:\.\d+)?(?:%|x|ms|s|k|Hz|W|V|mm|MB|GB)$/i.test(part);
    const isMatch = highlightTerms.some((h) => part.toLowerCase() === h.toLowerCase());
    if (isQuoted || isMetric || isMatch) {
      return (
        <span key={i} style={{ color: theme.accent, fontWeight: 700 }}>
          {part.replace(/^'|'$/g, "")}
        </span>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
