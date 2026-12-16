// Renders Apple App Store Connect-compliant 28-second Vr2 App Previews:
//   - app/screens/store/preview-iphone-vr2.mp4 (886x1920, 6.9" iPhone portrait, 30fps, H.264 High 4.0, AAC 48kHz)
//   - app/screens/store/preview-ipad-vr2.mp4   (1200x1600, 13" iPad portrait, 30fps, H.264 High 4.0, AAC 48kHz)
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'app', 'screens', 'store');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SOUND = '/Users/andrewhudson-smith/.gemini/antigravity/brain/897e8c2a-667c-480f-9e3e-932c11ea816e/.user_uploaded/uploaded_media_1797338606745.mp3';
const FALLBACK_SOUND = join(ROOT, 'classic', 'water-loop.mp3');
const AUDIO = existsSync(SOUND) ? SOUND : FALLBACK_SOUND;
const FPS = 30;
const DURATION = 28.0;
const FRAMES = Math.round(DURATION * FPS); // 840 frames

mkdirSync(OUT, { recursive: true });

const TARGETS = [
  { name: 'preview-iphone-vr2.mp4', width: 886, height: 1920, fovBoost: 14, mobile: true },
  { name: 'preview-ipad-vr2.mp4',   width: 1200, height: 1600, fovBoost: 6, mobile: false },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function renderTarget(target, portOffset) {
  const port = 9350 + portOffset;
  const profile = join(process.env.TMPDIR || '/tmp', `aq-preview-${portOffset}`);
  rmSync(profile, { recursive: true, force: true });

  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    `--window-size=${target.width},${target.height}`,
    '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    await sleep(150);
    try {
      const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = l.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {}
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, (d) => d.error ? rej(new Error(d.error.message)) : res(d.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };

  const outFile = join(OUT, target.name);
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', '-',
    '-i', AUDIO,
    '-filter_complex', `[1:a]atrim=0:${DURATION},afade=in:st=0:d=0.6,afade=out:st=${DURATION - 1.4}:d=1.4,aformat=sample_rates=48000:channel_layouts=stereo[a]`,
    '-map', '0:v', '-map', '[a]',
    '-t', String(DURATION),
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p',
    '-r', String(FPS), '-preset', 'medium', '-crf', '18',
    '-maxrate', '10M', '-bufsize', '20M',
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart',
    outFile,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

const START = new Date(2026, 11, 16, 10, 10, 0).getTime();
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
  window.__step = (ms) => {
    vt += ms;
    vp += ms;
    const l = q.splice(0);
    for (const cb of l) cb(vp);
  };
})();`;

  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: target.width, height: target.height, deviceScaleFactor: 1, mobile: target.mobile,
    });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: timeShim });
    await send('Page.navigate', { url: 'http://localhost:8766/tank.html?view=full&quality=rich&light=day' });
    for (let i = 0; i < 120; i++) {
      await sleep(150);
      if (await ev('window.__step && window.__step(33.333); !!window.__aqua').catch(() => false)) break;
    }

    await ev(`(() => {
      const s = document.createElement('style');
      s.textContent = \`
        body > *:not(#scene):not(#pv-ui) { display: none !important; opacity: 0 !important; pointer-events: none !important; }
        #scene { opacity: 1 !important; transition: none !important; }
        #pv-ui { position: fixed; inset: 0; pointer-events: none; z-index: 9999; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif; }
        #pv-cap { position: absolute; left: 6%; right: 6%; top: ${target.mobile ? '9%' : '6.5%'}; text-align: center; transition: opacity 0.25s; opacity: 0; }
        #pv-kicker { font-size: ${Math.round(target.width * 0.024)}px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #7be0f6; text-shadow: 0 2px 14px rgba(0,0,0,0.65); margin-bottom: ${Math.round(target.width * 0.012)}px; }
        #pv-title { font-size: ${Math.round(target.width * 0.062)}px; font-weight: 700; line-height: 1.08; color: #ffffff; letter-spacing: -0.02em; text-shadow: 0 4px 24px rgba(0,0,0,0.72); }
        #pv-end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(4,16,26,0.72); backdrop-filter: blur(10px); opacity: 0; }
        #pv-end img { width: ${Math.round(target.width * 0.22)}px; height: ${Math.round(target.width * 0.22)}px; border-radius: 22.5%; box-shadow: 0 18px 50px rgba(0,0,0,0.55); margin-bottom: ${Math.round(target.width * 0.04)}px; }
        #pv-end h1 { margin: 0; font-size: ${Math.round(target.width * 0.095)}px; font-weight: 800; color: #fff; letter-spacing: -0.03em; }
        #pv-end h1 span { color: #7be0f6; }
        #pv-end p { margin: ${Math.round(target.width * 0.018)}px 0 0; font-size: ${Math.round(target.width * 0.038)}px; color: rgba(235,244,250,0.88); }
      \`;
      document.head.appendChild(s);
      const ui = document.createElement('div');
      ui.id = 'pv-ui';
      ui.innerHTML = '<div id="pv-cap"><div id="pv-kicker"></div><div id="pv-title"></div></div><div id="pv-end"><img src="apple/AquaClock/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png" /><h1>Aqua Clock <span>Vr2</span></h1><p>Where the fish tell the time</p></div>';
      document.body.appendChild(ui);

      const H = window.__aqua;
      H.setFullView(true); H.setFishCount(96); H.setBubbles(1.0);
      H.setCreature('shrimp', true); H.setCreature('crabs', true); H.setCreature('snails', true);
      for (let w = 0; w < 60; w++) window.__step(33.333);

      const fovBoost = ${target.fovBoost};
      let phase = -1;
      window.__pvStep = (t, dt) => {
        const cap = document.getElementById('pv-cap');
        const kicker = document.getElementById('pv-kicker');
        const title = document.getElementById('pv-title');
        const end = document.getElementById('pv-end');
        const setCap = (k, txt, show) => {
          kicker.textContent = k; title.textContent = txt;
          cap.style.opacity = show ? '1' : '0';
        };
        end.style.opacity = '0';

        if (t < 6.5) {
          if (phase !== 0) {
            phase = 0;
            H.setBiome('freshwater'); H.setFreshStyle('angels'); H.setShoalStyle('freshwater','neon');
            H.setShowcase(true); H.setClownLegacy(false); H.setRimless(false); H.setLight('day');
            for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
            H.setClockMode(true); H.showTime();
          }
          const u = t / 6.5;
          setCap('AQUA CLOCK VR2', 'Every minute, the fish tell the time', t > 0.3 && t < 6.0);
          window.__cine = () => {
            H.camera.fov = 42 + fovBoost; H.camera.updateProjectionMatrix();
            H.camera.position.set(-0.5 + u * 1.0, 4.9, 21.0 - u * 1.2);
            H.camera.lookAt(0, 4.7, 0.2);
          };
        } else if (t < 12.5) {
          if (phase !== 1) {
            phase = 1;
            H.setRimless(true); H.setClockMode(false); H.setLight('day');
            for (let k=0;k<30;k++) H.debug.daylight.update(0.1);
          }
          const u = (t - 6.5) / 6.0;
          setCap('RIMLESS 3D · FULL 360°', 'Drag to orbit. Pinch to zoom.', u > 0.08 && u < 0.92);
          const ang = -0.45 + u * 0.95;
          window.__cine = () => {
            H.camera.fov = 42 + fovBoost; H.camera.updateProjectionMatrix();
            H.camera.position.set(Math.sin(ang) * 28.0, 9.2 + Math.sin(u * Math.PI) * 1.2, Math.cos(ang) * 26.0 - 1.5);
            H.camera.lookAt(0, 4.5, -1.5);
          };
        } else if (t < 18.0) {
          if (phase !== 2) {
            phase = 2;
            H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
            H.setShowcase(true); H.setRimless(false); H.setLight('day'); H.setClockMode(false);
            for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
          }
          const u = (t - 12.5) / 5.5;
          setCap('TWO LIVING BIOMES', 'Freshwater & Saltwater Coral Reef', u > 0.08 && u < 0.92);
          window.__cine = () => {
            H.camera.fov = 42 + fovBoost; H.camera.updateProjectionMatrix();
            H.camera.position.set(-1.5 + u * 3.0, 4.6, 20.5 - u * 1.5);
            H.camera.lookAt(0, 3.8, -0.3);
          };
        } else if (t < 22.5) {
          if (phase !== 3) {
            phase = 3;
            H.setBiome('freshwater'); H.setFreshStyle('discus'); H.setShoalStyle('freshwater','cardinal');
            H.setRimless(false); H.setLight('day'); H.setClockMode(false);
            for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
            const crab = H.debug.crabs.list[0];
            if (crab) {
              crab.x = 0.25; crab.z = 1.85; crab.heading = -0.3; crab.state = 'pause'; crab.timer = 10;
              crab.root.position.set(0.25, 0.36, 1.85); crab.root.rotation.y = -0.3;
            }
            const sh = H.debug.shrimp[0];
            if (sh && sh.root) { sh.x = -1.2; sh.z = 1.65; sh.root.position.set(-1.2, 0.42, 1.65); }
          }
          const u = (t - 18.0) / 4.5;
          setCap('DOUBLE-TAP TO FOLLOW', 'Track any fish, crab or shrimp', u > 0.08 && u < 0.92);
          window.__cine = () => {
            const c = H.debug.crabs.list[0].root.position;
            H.camera.fov = 38 + fovBoost; H.camera.updateProjectionMatrix();
            H.camera.position.set(c.x - 0.6 + u * 1.4, c.y + 1.5, c.z + 4.1 - u * 0.4);
            H.camera.lookAt(c.x, c.y + 0.22, c.z);
          };
        } else {
          if (phase !== 4) {
            phase = 4;
            H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
            H.setRimless(true); H.setLight('night'); H.setClockMode(false);
            for (let k=0;k<60;k++) H.debug.daylight.update(0.1);
          }
          const u = (t - 22.5) / 5.5;
          setCap('DAY · DUSK · NIGHT · DAWN', 'Light follows your day', t < 25.3);
          const endFade = t > 25.4 ? Math.min(1, (t - 25.4) / 0.5) : 0;
          end.style.opacity = String(endFade);
          window.__cine = () => {
            H.camera.fov = 42 + fovBoost; H.camera.updateProjectionMatrix();
            H.camera.position.set(-13.5 + u * 6.0, 9.5, 26.5);
            H.camera.lookAt(0, 4.6, -1.5);
          };
        }
        window.__step(dt * 1000);
      };
    })()`);

    const dt = 1 / FPS;
    for (let f = 0; f < FRAMES; f++) {
      const t = f * dt;
      await ev(`window.__pvStep(${t.toFixed(4)}, ${dt.toFixed(5)})`);
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      const buf = Buffer.from(data, 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (f % 150 === 0) console.log(`${target.name}: frame ${f}/${FRAMES}`);
    }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on('close', (c) => c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
    console.log(`Wrote App Preview: ${outFile}`);
  } finally {
    ws.close();
    chrome.kill('SIGTERM');
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

for (let i = 0; i < TARGETS.length; i++) {
  await renderTarget(TARGETS[i], i);
}
