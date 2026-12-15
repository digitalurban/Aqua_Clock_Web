// Captures 6 clean UI-free 16:9 1280x720 Aqua Clock Vr2 gallery stills into app/screens/vr2-*.jpg
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'app', 'screens');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9345;
const profile = join(process.env.TMPDIR || '/tmp', 'aq-screens-chrome');
rmSync(profile, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--window-size=1280,720',
  '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://localhost:8765/tank.html?view=full&quality=rich&light=day' });
  for (let i = 0; i < 100; i++) { await sleep(150); if (await ev('!!window.__aqua').catch(() => false)) break; }
  await ev(`(() => {
    const s = document.createElement('style');
    s.textContent = 'body > *:not(#scene) { opacity: 0 !important; }';
    document.head.appendChild(s);
    const H = window.__aqua;
    H.setFullView(true); H.setFishCount(96); H.setBubbles(1.1);
    H.setCreature('shrimp', true); H.setCreature('crabs', true); H.setCreature('snails', true);
    H.advance(3.5);
  })()`);

  const shots = [
    ['vr2-rimless', `(() => {
      const H = window.__aqua;
      H.setBiome('freshwater'); H.setFreshStyle('angels'); H.setShoalStyle('freshwater','neon');
      H.setShowcase(true); H.setClownLegacy(false); H.setRimless(true); H.setLight('day');
      if (H.debug.pumpGroup) H.debug.pumpGroup.visible = false;
      for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
      window.__cine = () => {
        H.camera.fov = 37; H.camera.updateProjectionMatrix();
        H.camera.position.set(13.5, 9.2, 22.8); H.camera.lookAt(0, 4.5, -1.5);
      };
      H.advance(1.0);
    })()`],
    ['vr2-clock', `(() => {
      const H = window.__aqua;
      H.setBiome('freshwater'); H.setFreshStyle('angels'); H.setShoalStyle('freshwater','neon');
      H.setShowcase(true); H.setClownLegacy(false); H.setRimless(false); H.setLight('day');
      if (H.debug.pumpGroup) H.debug.pumpGroup.visible = true;
      for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
      H.setClockMode(true); H.showTime();
      window.__cine = () => {
        H.camera.fov = 35; H.camera.updateProjectionMatrix();
        H.camera.position.set(0.4, 4.9, 19.3); H.camera.lookAt(0, 4.8, 0.2);
      };
      H.advance(4.2);
    })()`],
    ['vr2-crab', `(() => {
      const H = window.__aqua;
      H.setBiome('freshwater'); H.setFreshStyle('discus'); H.setShoalStyle('freshwater','cardinal');
      H.setRimless(false); H.setLight('day'); H.setClockMode(false);
      for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
      window.__cine = () => {
        const c = H.debug.crabs.list[0].root.position;
        H.camera.fov = 34; H.camera.updateProjectionMatrix();
        H.camera.position.set(c.x + 1.2, c.y + 1.45, c.z + 3.6);
        H.camera.lookAt(c.x, c.y + 0.22, c.z);
      };
      H.advance(0.6);
    })()`],
    ['vr2-reef', `(() => {
      const H = window.__aqua;
      H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
      H.setShowcase(true); H.setRimless(false); H.setLight('day'); H.setClockMode(false);
      for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
      window.__cine = () => {
        H.camera.fov = 36; H.camera.updateProjectionMatrix();
        H.camera.position.set(-0.6, 4.6, 18.6); H.camera.lookAt(-0.4, 3.8, -0.3);
      };
      H.advance(1.5);
    })()`],
    ['vr2-night', `(() => {
      const H = window.__aqua;
      H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
      H.setShowcase(true); H.setRimless(true); H.setLight('night'); H.setClockMode(false);
      if (H.debug.pumpGroup) H.debug.pumpGroup.visible = false;
      for (let k=0;k<60;k++) H.debug.daylight.update(0.1);
      window.__cine = () => {
        H.camera.fov = 37; H.camera.updateProjectionMatrix();
        H.camera.position.set(-14.5, 9.6, 22.0); H.camera.lookAt(0, 4.6, -1.5);
      };
      H.advance(1.0);
    })()`],
    ['vr2-koi', `(() => {
      const H = window.__aqua;
      H.setBiome('freshwater'); H.setFreshStyle('koi'); H.setShoalStyle('freshwater','ember');
      H.setShowcase(true); H.setRimless(false); H.setLight('day'); H.setClockMode(false);
      if (H.debug.pumpGroup) H.debug.pumpGroup.visible = true;
      for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
      window.__cine = () => {
        H.camera.fov = 34; H.camera.updateProjectionMatrix();
        H.camera.position.set(1.2, 4.2, 16.0); H.camera.lookAt(0, 3.6, -0.3);
      };
      H.advance(1.2);
    })()`],
  ];

  for (const [name, code] of shots) {
    await ev(code);
    await sleep(220);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(shot.data, 'base64'));
    console.log('Captured', name);
  }
} finally {
  ws.close();
  chrome.kill();
}
