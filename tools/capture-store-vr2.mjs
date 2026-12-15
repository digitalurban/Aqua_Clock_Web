// Captures 12 App Store Connect Vr2 screenshots (6 iPhone 6.9" 1320x2868 + 6 iPad 13" 2064x2752)
// into app/screens/store/ AND matching web gallery thumbnails into app/screens/.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORE = join(ROOT, 'app', 'screens', 'store');
const WEB = join(ROOT, 'app', 'screens');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9346;
const profile = join(process.env.TMPDIR || '/tmp', 'aq-store-chrome');
rmSync(profile, { recursive: true, force: true });
mkdirSync(STORE, { recursive: true });
mkdirSync(WEB, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--window-size=1032,1376',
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

const DEVICES = [
  { prefix: 'iphone', cssW: 440, cssH: 956, dpr: 3, thumbW: 552, thumbH: 1200, mobile: true, fovBoost: 14 },
  { prefix: 'ipad',   cssW: 1032, cssH: 1376, dpr: 2, thumbW: 900, thumbH: 1200, mobile: false, fovBoost: 6 },
];

const buildShots = (fovBoost) => [
  // 1: Freshwater 3D Fish Clock (Day)
  ['1-clock', `(() => {
    const H = window.__aqua;
    H.setBiome('freshwater'); H.setFreshStyle('angels'); H.setShoalStyle('freshwater','neon');
    H.setShowcase(true); H.setClownLegacy(false); H.setRimless(false); H.setLight('day');
    if (H.debug.pumpGroup) H.debug.pumpGroup.visible = true;
    for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
    H.setClockMode(true); H.showTime();
    window.__cine = () => {
      H.camera.fov = ${40 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(0.2, 4.9, 17.8); H.camera.lookAt(0, 5.1, 0.2);
    };
    H.advance(4.2);
  })()`],
  // 2: Rimless 3D Glass Tank in Golden Dusk
  ['2-dusk', `(() => {
    const H = window.__aqua;
    H.setBiome('freshwater'); H.setFreshStyle('angels'); H.setShoalStyle('freshwater','neon');
    H.setShowcase(true); H.setClownLegacy(false); H.setRimless(true); H.setLight('dusk'); H.setClockMode(false);
    if (H.debug.pumpGroup) H.debug.pumpGroup.visible = true;
    for (let k=0;k<55;k++) H.debug.daylight.update(0.1);
    window.__cine = () => {
      H.camera.fov = ${42 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(14.0, 9.5, 26.5); H.camera.lookAt(0, 4.5, -1.5);
    };
    H.advance(1.2);
  })()`],
  // 3: Moonlight Saltwater Coral Reef in Rimless 3D
  ['3-night', `(() => {
    const H = window.__aqua;
    H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
    H.setShowcase(true); H.setRimless(true); H.setLight('night'); H.setClockMode(false);
    for (let k=0;k<60;k++) H.debug.daylight.update(0.1);
    window.__cine = () => {
      H.camera.fov = ${42 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(-14.0, 9.6, 26.5); H.camera.lookAt(0, 4.6, -1.5);
    };
    H.advance(1.2);
  })()`],
  // 4: Koi Angelfish & Dawn Light
  ['4-dawn', `(() => {
    const H = window.__aqua;
    H.setBiome('freshwater'); H.setFreshStyle('koi'); H.setShoalStyle('freshwater','ember');
    H.setShowcase(true); H.setRimless(false); H.setLight('dawn'); H.setClockMode(false);
    for (let k=0;k<55;k++) H.debug.daylight.update(0.1);
    window.__cine = () => {
      H.camera.fov = ${38 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(-0.8, 4.9, 17.5); H.camera.lookAt(0, 5.0, -0.4);
    };
    H.advance(1.5);
  })()`],
  // 5: Saltwater Coral Reef (Day)
  ['5-shoal', `(() => {
    const H = window.__aqua;
    H.setBiome('saltwater'); H.setShoalStyle('saltwater','anthias');
    H.setShowcase(true); H.setRimless(false); H.setLight('day'); H.setClockMode(false);
    for (let k=0;k<55;k++) H.debug.daylight.update(0.1);
    window.__cine = () => {
      H.camera.fov = ${38 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(-0.4, 4.8, 17.4); H.camera.lookAt(-0.2, 4.7, -0.3);
    };
    H.advance(1.8);
  })()`],
  // 6: Double-Tap to Follow Red Claw Crab & Shrimp on sunlit open sand
  ['6-classic', `(() => {
    const H = window.__aqua;
    H.setBiome('freshwater'); H.setFreshStyle('discus'); H.setShoalStyle('freshwater','cardinal');
    H.setShowcase(true); H.setRimless(false); H.setLight('day'); H.setClockMode(false);
    for (let k=0;k<45;k++) H.debug.daylight.update(0.1);
    const crab = H.debug.crabs.list[0];
    if (crab) {
      crab.x = 0.25; crab.z = 1.85; crab.heading = -0.35; crab.state = 'pause'; crab.timer = 10;
      crab.root.position.set(0.25, 0.36, 1.85); crab.root.rotation.y = -0.35;
    }
    const sh = H.debug.shrimp[0];
    if (sh && sh.root) { sh.x = -1.15; sh.z = 1.65; sh.root.position.set(-1.15, 0.42, 1.65); }
    window.__cine = () => {
      const c = H.debug.crabs.list[0].root.position;
      H.camera.fov = ${38 + fovBoost}; H.camera.updateProjectionMatrix();
      H.camera.position.set(c.x + 0.55, c.y + 1.55, c.z + 4.0);
      H.camera.lookAt(c.x - 0.15, c.y + 0.22, c.z);
    };
    H.advance(0.15);
  })()`],
];

try {
  await send('Page.enable');
  await send('Runtime.enable');
  for (const dev of DEVICES) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: dev.cssW, height: dev.cssH, deviceScaleFactor: dev.dpr, mobile: dev.mobile,
    });
    await send('Page.navigate', { url: 'http://localhost:8765/tank.html?view=full&quality=rich&light=day' });
    for (let i = 0; i < 120; i++) { await sleep(150); if (await ev('!!window.__aqua').catch(() => false)) break; }
    await ev(`(() => {
      const s = document.createElement('style');
      s.textContent = 'body > *:not(#scene) { display: none !important; opacity: 0 !important; } #scene { opacity: 1 !important; transition: none !important; }';
      document.head.appendChild(s);
      const H = window.__aqua;
      H.setFullView(true); H.setFishCount(96); H.setBubbles(1.0);
      H.setCreature('shrimp', true); H.setCreature('crabs', true); H.setCreature('snails', true);
      H.advance(3.2);
    })()`);

    for (const [name, code] of buildShots(dev.fovBoost)) {
      await ev(code);
      await ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const fullPath = join(STORE, `${dev.prefix}-${name}.jpg`);
      writeFileSync(fullPath, Buffer.from(data, 'base64'));
      const thumbPath = join(WEB, `${dev.prefix}-${name}.jpg`);
      execFileSync('sips', ['-z', String(dev.thumbH), String(dev.thumbW), '-s', 'formatOptions', '86', fullPath, '--out', thumbPath], { stdio: 'ignore' });
      console.log(`Captured ${dev.prefix}-${name} (${dev.cssW * dev.dpr}x${dev.cssH * dev.dpr})`);
    }
  }
} finally {
  ws.close();
  chrome.kill('SIGTERM');
  rmSync(profile, { recursive: true, force: true });
}
