#!/usr/bin/env node
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const spawnAsync = (cmd, args, opts = {}) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, opts);
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => (stdout += d));
    child.stderr?.on('data', (d) => (stderr += d));
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });

const require = createRequire(import.meta.url);
const { validate } = require('../lib/schema');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-v2-test-'));

let passed = 0;
const ok = (msg) => {
  console.log(`  ✓ ${msg}`);
  passed++;
};

// ── 1. Schema validation for fastForward ──
console.log('1. Schema fastForward:');
assert.ok(validate([{ name: 'x', url: 'https://example.com', actions: [{ type: 'fastForward', actions: [] }] }]).length > 0);
assert.ok(validate([{ name: 'x', url: 'https://example.com', actions: [{ type: 'fastForward', speed: 99, actions: [{ type: 'wait', ms: 10 }] }] }]).length > 0);
assert.equal(validate([{ name: 'x', url: 'https://example.com', actions: [{ type: 'fastForward', speed: 5, label: '5x wait', actions: [{ type: 'wait', ms: 50 }] }] }]).length, 0);
ok('schema validates fastForward cleanly');

// ── 2. Playwright capture: detected-theme.json + fastForward + measure ──
console.log('2. Capture detected-theme + fastForward:');
const htmlPath = path.join(tmp, 'app.html');
fs.writeFileSync(
  htmlPath,
  `<!doctype html><html><body style="background:#f7f4ef;color:#1b1a17;font-family:Georgia,serif">
    <main style="background:#ffffff;border:1px solid #ddd;padding:24px">
      <h1>Test App</h1>
      <button id="go" style="background:#1f6f50;color:#fff;padding:12px 24px">Run Check</button>
      <div id="done" style="margin-top:20px;font-family:monospace">READY</div>
    </main>
  </body></html>`,
);
const capDir = path.join(tmp, 'capture');
const scenesPath = path.join(tmp, 'scenes.cjs');
fs.writeFileSync(
  scenesPath,
  `module.exports = [
    {
      name: "live-check",
      url: "file://${htmlPath}",
      session: "s",
      actions: [
        { type: "waitFor", sel: "#go" },
        { type: "fastForward", speed: 5, label: "5x fetch", actions: [{ type: "wait", ms: 450 }] },
        { type: "measure", id: "btn", sel: "#go", padPx: 8 },
        { type: "click", sel: "#go" },
        { type: "wait", ms: 350 }
      ]
    }
  ];`,
);
execFileSync('node', [path.join(ROOT, 'record-demo.js'), scenesPath, '--dry', `--out=${capDir}`], { stdio: 'pipe' });
const detectedTheme = JSON.parse(fs.readFileSync(path.join(capDir, 'detected-theme.json'), 'utf8'));
assert.equal(detectedTheme.mode, 'light');
assert.ok(detectedTheme.theme.bg.startsWith('#'));
assert.ok(detectedTheme.theme.accent.startsWith('#'));
ok(`detected-theme.json extracted (mode=${detectedTheme.mode}, accent=${detectedTheme.theme.accent})`);

const ts = JSON.parse(fs.readFileSync(path.join(capDir, 'timestamps.json'), 'utf8'));
assert.equal(ts.length, 1);
assert.ok(Array.isArray(ts[0].fastForwards) && ts[0].fastForwards.length === 1);
assert.ok(Array.isArray(ts[0].spotlights) && ts[0].spotlights.length === 1);
ok('timestamps.json recorded fastForwards and measured spotlight');

// ── 3. Multi-provider TTS router, 402 circuit breaker (fallback & pause exit 42), SHA-256 hash cache ──
console.log('3. TTS router, 402 circuit breaker & hash cache:');
const sampleWav = path.join(tmp, 'mock-voice.wav');
const sampleMp3 = path.join(tmp, 'mock-voice.mp3');
// Generate real 1.5s spoken-like modulated tone WAV/MP3 so silence/LUFS checks work cleanly
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=340:duration=1.6', '-af', 'volume=-14dB', '-ar', '48000', '-ac', '2', sampleWav],
);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', sampleWav, '-c:a', 'libmp3lame', '-q:a', '2', sampleMp3]);
const sampleWavBytes = fs.readFileSync(sampleWav);

let vultrHits = 0;
let alibabaHits = 0;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/vultr/')) {
    vultrHits++;
    res.writeHead(402, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'insufficient credit balance' } }));
    return;
  }
  if (req.url === '/ali-audio/sample.wav') {
    res.writeHead(200, { 'Content-Type': 'audio/wav' });
    res.end(sampleWavBytes);
    return;
  }
  if (req.url.startsWith('/ali/')) {
    alibabaHits++;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ output: { audio: { url: `${baseUrl}/ali-audio/sample.wav` } } }));
    return;
  }
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

try {
  const beatsFile = path.join(tmp, 'beats.json');
  fs.writeFileSync(
    beatsFile,
    JSON.stringify([
      { id: 'b1', kind: 'live', segment: 'live-check', vo: 'Verify every compose line.' },
      { id: 'b2', kind: 'proof', vo: 'All verified benchmarks pass.' },
    ]),
  );

  const audioOut1 = path.join(tmp, 'audio1');
  const cacheDir = path.join(tmp, 'tts-cache');
  const envBase = {
    ...process.env,
    VULTR_INFERENCE_API_KEY: 'test-vk',
    VULTR_BASE_URL: `${baseUrl}/vultr`,
    DASHSCOPE_API_KEY: 'test-dk',
    DASHSCOPE_BASE_URL: `${baseUrl}/ali`,
  };

  await execFileAsync(
    'python3',
    [
      path.join(ROOT, 'kit', 'tts-prep.py'),
      '--beats', beatsFile,
      '--out-dir', audioOut1,
      '--providers', 'vultr,alibaba,edge-tts',
      '--on-exhausted', 'fallback',
      '--cache-dir', cacheDir,
    ],
    { env: envBase },
  );

  assert.equal(vultrHits, 1, 'circuit breaker must stop calling vultr after first 402');
  assert.equal(alibabaHits, 2, 'alibaba must serve both uncached beats');
  const sum1 = JSON.parse(fs.readFileSync(path.join(audioOut1, 'tts-summary.json'), 'utf8'));
  assert.deepEqual(sum1.trippedProviders, ['vultr']);
  assert.equal(sum1.providerUsage.alibaba, 2);
  assert.ok(fs.existsSync(path.join(audioOut1, 'provider-errors.json')));
  assert.ok(fs.existsSync(path.join(audioOut1, 'sfx-stamp.wav')));
  assert.ok(fs.existsSync(path.join(audioOut1, 'click.wav')));
  ok('402 circuit breaker tripped Vultr after 1 call, fell back to Alibaba, logged provider-errors.json & SFX');

  // Re-run Alibaba-only to verify SHA-256 disk cache hits without HTTP calls
  const prevAliHits = alibabaHits;
  const audioOut2 = path.join(tmp, 'audio2');
  await execFileAsync(
    'python3',
    [
      path.join(ROOT, 'kit', 'tts-prep.py'),
      '--beats', beatsFile,
      '--out-dir', audioOut2,
      '--providers', 'alibaba,edge-tts',
      '--cache-dir', cacheDir,
    ],
    { env: envBase },
  );
  assert.equal(alibabaHits, prevAliHits, 'cache hits must make zero extra API calls');
  const sum2 = JSON.parse(fs.readFileSync(path.join(audioOut2, 'tts-summary.json'), 'utf8'));
  assert.equal(sum2.cacheHits, 2);
  ok('SHA-256 disk cache avoided duplicate paid TTS calls');

  // Pause mode exits with 42
  const audioPause = path.join(tmp, 'audio-pause');
  const pauseRes = await spawnAsync(
    'python3',
    [
      path.join(ROOT, 'kit', 'tts-prep.py'),
      '--beats', beatsFile,
      '--out-dir', audioPause,
      '--providers', 'vultr,edge-tts',
      '--on-exhausted', 'pause',
      '--cache-dir', cacheDir,
    ],
    { env: envBase, encoding: 'utf8' },
  );
  assert.equal(pauseRes.status, 42, 'pause mode must exit 42 on exhausted provider');
  assert.ok(fs.existsSync(path.join(audioPause, 'provider-errors.json')));
  ok('--on-exhausted pause exited cleanly with code 42 and persisted provider-errors.json');

  // ── 4. Retime + speed-ramp + BGM auto-ducking mix ──
  console.log('4. Retime clips + BGM ducking:');
  const pubDir = path.join(tmp, 'public');
  const prepBeats = path.join(tmp, 'beats.prepared.json');
  fs.mkdirSync(path.join(pubDir, 'audio'), { recursive: true });
  for (const f of fs.readdirSync(audioOut2)) {
    fs.copyFileSync(path.join(audioOut2, f), path.join(pubDir, 'audio', f));
  }
  const tlPath = path.join(tmp, 'timeline.json');
  const srtPath = path.join(tmp, 'captions.en.srt');
  execFileSync(
    'node',
    [
      path.join(ROOT, 'kit', 'retime-clips.mjs'),
      '--beats', prepBeats,
      '--out-timeline', tlPath,
      '--public-dir', pubDir,
      '--timestamps', path.join(capDir, 'timestamps.json'),
      '--out-srt', srtPath,
      '--bgm', 'editorial',
    ],
    { stdio: 'pipe' },
  );
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  assert.equal(tl.firstLiveSec, 0);
  assert.ok(tl.beats[0].breathGapSec >= 0.45, `expected breathGapSec >= 0.45, got ${tl.beats[0].breathGapSec}`);
  assert.ok(tl.beats[0].fastForwardWindows?.length === 1);
  assert.ok(fs.existsSync(path.join(pubDir, 'clip-live-check.mp4')));
  assert.ok(fs.existsSync(path.join(pubDir, 'audio', 'mix.m4a')));
  assert.ok(fs.existsSync(path.join(pubDir, 'audio', 'bgm-ducked-only.m4a')));
  ok('retime-clips produced piecewise fastForward clip + mix.m4a + bgm-ducked-only.m4a');

  // ── 5. Verify L1 checks + 24-frame contact sheet + retry cap logging ──
  console.log('5. verify-demo L1 checks & error logging:');
  const muxMp4 = path.join(tmp, 'mux.mp4');
  execFileSync(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      '-stream_loop', '-1', '-i', path.join(pubDir, 'clip-live-check.mp4'),
      '-i', path.join(pubDir, 'audio', 'mix.m4a'),
      '-map', '0:v', '-map', '1:a',
      '-t', String(tl.durationSec),
      '-c:v', 'libx264', '-preset', 'fast', '-c:a', 'aac',
      muxMp4,
    ],
    { stdio: 'pipe' },
  );

  const vDir = path.join(tmp, 'verify-pass');
  execFileSync(
    'node',
    [
      path.join(ROOT, 'kit', 'verify-demo.mjs'),
      '--video', muxMp4,
      '--out-dir', vDir,
      '--voice-only', path.join(pubDir, 'audio', 'voice-only.m4a'),
      '--timeline', tlPath,
      '--srt', srtPath,
    ],
    { stdio: 'pipe' },
  );
  const vReport = JSON.parse(fs.readFileSync(path.join(vDir, 'verification.json'), 'utf8'));
  assert.equal(vReport.ok, true);
  assert.ok(fs.existsSync(path.join(vDir, 'contact-24.jpg')));
  assert.ok(fs.existsSync(path.join(vDir, 'contact.jpg')));
  ok('verify-demo passed all L1 checks and generated timestamped 4x6 contact-24.jpg');

  // Force product-first failure on attempt 2/2 to confirm retry-cap persistence
  const badTlPath = path.join(tmp, 'bad-timeline.json');
  fs.writeFileSync(badTlPath, JSON.stringify({ ...tl, firstLiveSec: 62.0 }));
  const vFailDir = path.join(tmp, 'verify-fail');
  const failRes = await spawnAsync(
    'node',
    [
      path.join(ROOT, 'kit', 'verify-demo.mjs'),
      '--video', muxMp4,
      '--out-dir', vFailDir,
      '--timeline', badTlPath,
      '--attempt', '2',
      '--max-attempts', '2',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(failRes.status, 1);
  const badRep = JSON.parse(fs.readFileSync(path.join(vFailDir, 'verification.json'), 'utf8'));
  assert.equal(badRep.exhaustedRetries, true);
  assert.ok(fs.existsSync(path.join(vFailDir, 'demo-errors.json')));
  const rw = fs.readFileSync(path.join(vFailDir, 'review-warnings.md'), 'utf8');
  assert.match(rw, /STOP RETRYING/);
  ok('verify-demo persisted demo-errors.json and STOP RETRYING review-warnings.md on attempt 2/2');
} finally {
  server.close();
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nv2-kit tests: ${passed} passed, 0 failures`);
