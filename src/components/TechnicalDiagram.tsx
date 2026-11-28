import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { DiagramEdge, DiagramNode, TimedAnimation } from "../types/storyboard";

interface TechnicalDiagramProps {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  animations?: TimedAnimation[];
  theme: DesignSystem;
}

export const TechnicalDiagram: React.FC<TechnicalDiagramProps> = ({
  nodes,
  edges,
  animations = [],
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  // Auto-layout nodes in a clean 1- or 2-row engineering schematic if x/y not supplied
  const positionedNodes = nodes.map((n, idx) => {
    if (typeof n.x === "number" && typeof n.y === "number") {
      return { ...n, cx: n.x, cy: n.y };
    }
    const cols = Math.min(4, nodes.length);
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const totalRows = Math.ceil(nodes.length / cols);
    const spanX = 1140;
    const cx = cols === 1 ? 700 : 130 + col * (spanX / (cols - 1));
    const cy = totalRows === 1 ? 260 : 165 + row * 210;
    return { ...n, cx, cy };
  });

  const nodeMap = new Map(positionedNodes.map((n) => [n.id, n]));

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        viewBox="0 0 1400 540"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
      >
        <defs>
          <marker
            id="diag-arrow"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="5"
            orient="auto"
          >
            <path d="M0,1 L9,5 L0,9 Z" fill={theme.accent} />
          </marker>
          <marker
            id="diag-arrow-warn"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="5"
            orient="auto"
          >
            <path d="M0,1 L9,5 L0,9 Z" fill={theme.danger} />
          </marker>
        </defs>

        {/* Edges with animated signal packets */}
        {edges.map((edge, idx) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;

          const edgeEnter = spring({
            frame: Math.max(0, frame - idx * 6 - 6),
            fps,
            config: { damping: 20, stiffness: 110 },
          });

          const x1 = from.cx + 115;
          const y1 = from.cy;
          const x2 = to.cx - 115;
          const y2 = to.cy;
          const midX = (x1 + x2) / 2;
          const pathD = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

          const isBottleneck = edge.status === "bottleneck";
          const strokeColor = isBottleneck
            ? theme.danger
            : edge.status === "optimized"
            ? theme.success
            : theme.accent;

          // Signal packet moving along curve
          const packetT = ((frame * 0.022 + idx * 0.27) % 1);
          const px = interpolate(packetT, [0, 1], [x1, x2]);
          const py = interpolate(packetT, [0, 1], [y1, y2]);

          return (
            <g key={`edge-${idx}`} opacity={edgeEnter}>
              <path
                d={pathD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isBottleneck ? 3.5 : 2.5}
                strokeDasharray={isBottleneck ? "8 6" : "none"}
                markerEnd={isBottleneck ? "url(#diag-arrow-warn)" : "url(#diag-arrow)"}
              />
              <circle
                cx={px}
                cy={py}
                r={5}
                fill={strokeColor}
              />
              {edge.label && (
                <g transform={`translate(${midX}, ${(y1 + y2) / 2 - 28})`}>
                  <rect
                    x={-64}
                    y={-13}
                    width={128}
                    height={22}
                    rx={6}
                    fill={theme.bg2}
                    stroke={strokeColor}
                    strokeWidth={1.2}
                  />
                  <text
                    x={0}
                    y={2}
                    textAnchor="middle"
                    fill={strokeColor}
                    fontFamily={theme.fontMono}
                    fontSize={11}
                    fontWeight={700}
                  >
                    {edge.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Nodes */}
        {positionedNodes.map((node, idx) => {
          const nodeEnter = spring({
            frame: Math.max(0, frame - idx * 5),
            fps,
            config: { damping: 16, stiffness: 130 },
          });

          const activeAnim = animations.find(
            (a) =>
              a.target === node.id &&
              currentSec >= a.start &&
              currentSec <= a.start + a.duration
          );

          const isBottleneck = node.category === "bottleneck";
          const borderColor = activeAnim
            ? activeAnim.color || theme.accent
            : isBottleneck
            ? theme.danger
            : theme.border;

          const scale = nodeEnter * (activeAnim ? 1.05 : 1);

          return (
            <g
              key={node.id}
              transform={`translate(${node.cx}, ${node.cy}) scale(${scale})`}
              opacity={nodeEnter}
            >
              {/* Outer glow when highlighted */}
              {(activeAnim || isBottleneck) && (
                <rect
                  x={-118}
                  y={-58}
                  width={236}
                  height={116}
                  rx={theme.radius + 4}
                  fill="none"
                  stroke={isBottleneck ? theme.danger : theme.accent}
                  strokeWidth={2}
                  opacity={0.45}
                />
              )}

              <rect
                x={-110}
                y={-50}
                width={220}
                height={100}
                rx={theme.radius}
                fill={theme.surfaceElevated}
                stroke={borderColor}
                strokeWidth={activeAnim || isBottleneck ? 3 : 1.5}
              />

              {/* Category Tag */}
              <text
                x={-92}
                y={-24}
                fill={isBottleneck ? theme.danger : theme.accent}
                fontFamily={theme.fontMono}
                fontSize={11}
                fontWeight={700}
                letterSpacing="0.08em"
              >
                {(node.category || `STAGE 0${idx + 1}`).toUpperCase()}
              </text>

              {/* Metric Pill */}
              {node.metric && (
                <text
                  x={92}
                  y={-24}
                  textAnchor="end"
                  fill={isBottleneck ? theme.danger : theme.secondary}
                  fontFamily={theme.fontMono}
                  fontSize={12}
                  fontWeight={700}
                >
                  {node.metric}
                </text>
              )}

              {/* Primary Node Label */}
              <text
                x={-92}
                y={4}
                fill={theme.ink}
                fontFamily={theme.fontDisplay}
                fontSize={18}
                fontWeight={700}
              >
                {node.label}
              </text>

              {/* Sublabel */}
              {node.sublabel && (
                <text
                  x={-92}
                  y={28}
                  fill={theme.muted}
                  fontFamily={theme.fontBody}
                  fontSize={13}
                >
                  {node.sublabel}
                </text>
              )}

              {/* Timed Animation Callout Pill above node */}
              {activeAnim && activeAnim.text && (() => {
                const pillW = Math.max(230, activeAnim.text.length * 8.2 + 40);
                return (
                  <g transform="translate(0, -76)">
                    <rect
                      x={-pillW / 2}
                      y={-18}
                      width={pillW}
                      height={30}
                      rx={999}
                      fill={theme.accent}
                    />
                    <text
                      x={0}
                      y={2}
                      textAnchor="middle"
                      fill={theme.isLight ? "#FFFFFF" : "#041019"}
                      fontFamily={theme.fontMono}
                      fontSize={12}
                      fontWeight={800}
                    >
                      ★ {activeAnim.text}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
