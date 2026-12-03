export const THEME_PRESETS = {
  'editorial-light': {
    bg: '#f6f3ee',
    surface: '#ffffff',
    ink: '#1b1a17',
    muted: '#5f5a51',
    accent: '#1f6f50',
    accentSoft: '#e4efe8',
    warn: '#b45309',
    warnSoft: '#fef3c7',
    danger: '#b91c1c',
    rule: '#e2dbd0',
    stageBg: '#121917',
    stageInk: '#f6f3ee',
    fontDisplay: '"Liberation Serif", "DejaVu Serif", Georgia, serif',
    fontSans: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
    fontMono: '"DejaVu Sans Mono", monospace',
  },
  'clinical-dark': {
    bg: '#0c1117',
    surface: '#141c24',
    ink: '#eef3f8',
    muted: '#93a4b8',
    accent: '#10b981',
    accentSoft: '#0f2d24',
    warn: '#f59e0b',
    warnSoft: '#2e210b',
    danger: '#ef4444',
    rule: '#24303e',
    stageBg: '#080c11',
    stageInk: '#eef3f8',
    fontDisplay: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
    fontSans: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
    fontMono: '"DejaVu Sans Mono", monospace',
  },
  'terminal-dark': {
    bg: '#0a0d12',
    surface: '#121821',
    ink: '#f1f5f9',
    muted: '#8ea0b5',
    accent: '#38bdf8',
    accentSoft: '#10283a',
    warn: '#fb923c',
    warnSoft: '#2e1d0f',
    danger: '#f87171',
    rule: '#212b38',
    stageBg: '#07090d',
    stageInk: '#f1f5f9',
    fontDisplay: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
    fontSans: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
    fontMono: '"DejaVu Sans Mono", monospace',
  },
};

export function resolveTheme(detected, presetName, overrides = {}) {
  const detectedMode = detected?.mode;
  const fallbackKey = presetName || (detectedMode === 'dark' ? 'terminal-dark' : 'editorial-light');
  const base = THEME_PRESETS[fallbackKey] || THEME_PRESETS['editorial-light'];
  const detTheme = detected?.theme || (detected && !detected.theme ? detected : {});
  return { ...base, ...detTheme, ...overrides };
}
