// Renders the 60-second Aqua Clock 2 marketing showcase film frame by frame with a virtual clock
// using headless Google Chrome (Apple Metal GPU) over the DevTools protocol, then muxes the soundtrack.
//
//   node tools/record-movie.mjs --preview   -> media/preview-sheet.jpg (contact sheet every 2.5 s)
//   node tools/record-movie.mjs             -> media/aqua-clock-2-showcase.mp4 (1920x1080 30fps + audio)
//
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const PREVIEW = args.includes('--preview');
const FPS = 30;
const W = Number(process.env.W || 1920);
const H = Number(process.env.H || 1080);
const SECONDS = Number(process.env.SECONDS || 51.72);
const DSF = Number(process.env.DSF || 1);
const URL = process.env.URL || 'http://localhost:8765/tank.html?view=full&quality=rich&light=day';
const AUDIO = process.env.AUDIO || '/Users/andrewhudson-smith/.gemini/antigravity/brain/897e8c2a-667c-480f-9e3e-932c11ea816e/.user_uploaded/uploaded_media_1797338606745.mp3';
const START = new Date(2026, 11, 15, 12, 0, 30).getTime();
const WARMUP = 4; // seconds of simulation before filming starts
const OUT = join(ROOT, 'media');
const FRAMES = join(process.env.TMPDIR || '/tmp', 'aquaclock-movie-frames');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const timeShim = `(() => {
  const RD = Date;
  let vt = ${START};
  let vp = 1000;
  const q = [];
  class VDate extends RD {
    constructor(...a) { a.length ? super(...a) : super(vt); }
    static now() { return vt; }
  }
  window.Date = VDate;
  performance.now = () => vp;
  window.requestAnimationFrame = (cb) => (q.push(cb), q.length);
  window.cancelAnimationFrame = () => {};
  window.__setClock = (h, m, s = 0) => {
    const d = new RD(vt);
    d.setHours(h, m, s, 0);
    vt = d.getTime();
  };
  window.__step = (ms) => {
    vt += ms;
    vp += ms;
    const l = q.splice(0);
    for (const cb of l) cb(vp);
  };
})();`;

const port = 9344;
const profile = join(process.env.TMPDIR || '/tmp', 'aquaclock-movie-chrome');
rmSync(profile, { recursive: true, force: true });

const GL = process.env.GL === 'swiftshader'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
  : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`,
  ...GL,
  '--hide-scrollbars',
  '--mute-audio',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 60 && !wsUrl; i++) {
  await sleep(200);
  try {
    const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    wsUrl = l.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {}
}
if (!wsUrl) {
  chrome.kill();
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id;
  pending.set(i, (d) => (d.error ? rej(new Error(method + ': ' + d.error.message)) : res(d.result)));
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DSF, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: timeShim });
  await send('Page.navigate', { url: URL });

  for (let i = 0; i < 120; i++) {
    await sleep(200);
    if (await evaluate('!!window.__aqua').catch(() => false)) break;
  }
  if (!(await evaluate('!!window.__aqua'))) throw new Error('Aqua Clock did not initialize');

  console.log('GPU:', await evaluate(`(() => {
    const g = document.createElement('canvas').getContext('webgl2');
    const e = g && g.getExtension('WEBGL_debug_renderer_info');
    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
  })()`));

  // Warm up scene & fish positions before filming
  await evaluate(`(() => { for (let i = 0; i < ${WARMUP * FPS}; i++) __step(${1000 / FPS}); })()`);

  // Inject cinema director
  await evaluate(readFileSync(join(ROOT, 'tools', 'director.js'), 'utf8'));

  rmSync(FRAMES, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  mkdirSync(OUT, { recursive: true });

  const total = Math.round(FPS * SECONDS);
  const t0 = Date.now();
  let saved = 0;

  for (let f = 0; f < total; f++) {
    await evaluate(`__step(${1000 / FPS})`);
    if (f % 150 === 0) console.log(`frame ${f}/${total}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    const keep = PREVIEW ? (f % Math.round(FPS * 2.5) === Math.round(FPS * 1.25)) : true;
    if (!keep) continue;
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: false });
    writeFileSync(join(FRAMES, `${String(PREVIEW ? saved : f).padStart(5, '0')}.jpg`), Buffer.from(shot.data, 'base64'));
    saved++;
  }

  if (PREVIEW) {
    const sheet = join(OUT, 'preview-sheet.jpg');
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-i', join(FRAMES, '%05d.jpg'),
      '-vf', 'scale=480:-1,tile=4x6',
      '-frames:v', '1',
      sheet,
    ]);
    console.log('Wrote contact sheet:', sheet, `(${saved} stills)`);
  } else {
    const silentMp4 = join(OUT, 'showcase-silent.mp4');
    const finalMp4 = join(OUT, 'showcase.mp4');
    const poster = join(OUT, 'showcase-poster.jpg');

    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-framerate', String(FPS),
      '-i', join(FRAMES, '%05d.jpg'),
      '-vf', `scale=${W}:${H}:flags=lanczos`,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '22',
      '-maxrate', '6.5M', '-bufsize', '13M',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      silentMp4,
    ]);

    if (existsSync(AUDIO)) {
      execFileSync('ffmpeg', [
        '-y', '-loglevel', 'error',
        '-i', silentMp4,
        '-i', AUDIO,
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '192k',
        '-shortest',
        '-movflags', '+faststart',
        finalMp4,
      ]);
      rmSync(silentMp4, { force: true });
      console.log('Wrote final showcase film with soundtrack:', finalMp4);
    } else {
      console.log('Wrote silent video:', silentMp4);
    }

    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-ss', '28', '-i', finalMp4,
      '-frames:v', '1', '-q:v', '2',
      poster,
    ]);
    console.log('Wrote poster frame:', poster);
  }
} finally {
  ws.close();
  chrome.kill();
}
