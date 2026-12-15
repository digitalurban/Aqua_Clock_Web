// Aqua Clock Vr2 — 51.72-second Cinematic Marketing Director
// Injected by tools/record-movie.mjs after window.__aqua is ready.
// Synchronized beat-for-beat to the 51.72s upbeat orchestral/marimba soundtrack (uploaded_media_1797338606745.mp3).
(() => {
  const H = window.__aqua;
  const cam = H.camera;
  const V = cam.position.constructor;

  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const easeIO = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * t));
  const lerp = (a, b, t) => a + (b - a) * t;
  const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const orbit = (cx, cy, cz, r, pitch, yaw) => ({
    p: [
      cx + Math.sin(yaw) * Math.cos(pitch) * r,
      cy + Math.sin(pitch) * r,
      cz + Math.cos(yaw) * Math.cos(pitch) * r,
    ],
    t: [cx, cy, cz],
  });

  // Hide all page UI so only the 3D tank and our cinema overlays show
  const css = document.createElement('style');
  css.textContent = `
    body.cine > *:not(#scene):not(#cine) { opacity: 0 !important; pointer-events: none !important; }
    #cine {
      position: fixed; inset: 0; pointer-events: none; z-index: 9999;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Helvetica Neue", sans-serif;
      color: #ffffff;
    }
    #cine .vig {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at center, rgba(0,0,0,0) 54%, rgba(3,12,20,0.34) 100%);
    }
    #cine .scrim {
      position: absolute; left: 0; right: 0; bottom: 0; height: 48%;
      background: linear-gradient(to top, rgba(3,14,24,0.84) 0%, rgba(3,14,24,0.42) 48%, rgba(3,14,24,0) 100%);
    }
    #cine .cap { position: absolute; left: 96px; bottom: 86px; max-width: 1320px; }
    #cine .bar {
      width: 76px; height: 5px; border-radius: 3px; margin-bottom: 18px;
      background: linear-gradient(90deg, #74e6ff, #30b6e4);
      box-shadow: 0 2px 16px rgba(108,224,248,0.55);
    }
    #cine .kick {
      font-size: 24px; font-weight: 700; letter-spacing: 0.28em;
      color: #82eaff; text-shadow: 0 2px 14px rgba(0,0,0,0.65);
    }
    #cine .title {
      font-size: 64px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.06;
      margin-top: 12px; text-shadow: 0 4px 28px rgba(0,0,0,0.68);
    }
    #cine .title:empty { display: none; }
    #cine .sub {
      font-size: 29px; font-weight: 400; opacity: 0.94; margin-top: 12px;
      color: #eaf7fc; text-shadow: 0 2px 16px rgba(0,0,0,0.70);
    }
    #cine .fpill {
      position: absolute; top: 52px; left: 50%; transform: translateX(-50%);
      display: inline-flex; align-items: center; gap: 12px;
      padding: 12px 26px; border-radius: 999px;
      background: rgba(8, 24, 36, 0.72); backdrop-filter: blur(18px);
      border: 1px solid rgba(130, 234, 255, 0.36);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.42);
      font-size: 24px; font-weight: 600; letter-spacing: 0.01em; color: #eef8fc;
      opacity: 0;
    }
    #cine .fpill i {
      width: 11px; height: 11px; border-radius: 50%;
      background: #62dcfa; box-shadow: 0 0 12px #62dcfa; display: inline-block;
    }
    #cine .cardbg {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at center, rgba(4,18,30,0.44), rgba(3,12,22,0.74));
    }
    #cine .card {
      position: absolute; inset: 0; display: flex; flex-direction: column;
      align-items: center; justify-content: center; text-align: center;
    }
    #cine .card .icon {
      width: 172px; height: 172px; border-radius: 38px; margin-bottom: 26px;
      box-shadow: 0 20px 58px rgba(0,0,0,0.58), 0 0 0 1.5px rgba(255,255,255,0.24);
      display: none;
    }
    #cine .card .big {
      font-size: 138px; font-weight: 850; letter-spacing: -0.03em; line-height: 1.02;
      text-shadow: 0 10px 44px rgba(0,0,0,0.48);
    }
    #cine .card .big span { color: #74e6ff; }
    #cine .card .tag {
      font-size: 40px; font-weight: 400; margin-top: 14px; color: #e8f7fd;
      text-shadow: 0 3px 20px rgba(0,0,0,0.55);
    }
    #cine .card .plat { display: flex; gap: 18px; margin-top: 32px; font-size: 26px; }
    #cine .card .plat b {
      padding: 11px 26px; border-radius: 15px; font-weight: 600;
      background: rgba(8,28,44,0.56); border: 1px solid rgba(124,230,255,0.38);
      backdrop-filter: blur(14px);
    }
    #cine .card .url {
      font-size: 27px; font-weight: 650; margin-top: 28px; padding: 14px 36px;
      border-radius: 44px; letter-spacing: 0.015em;
      background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.38);
      backdrop-filter: blur(14px);
    }
    #cine .fade { position: absolute; inset: 0; background: #04101a; }
  `;
  document.head.appendChild(css);

  const root = document.createElement('div');
  root.id = 'cine';
  root.innerHTML = `
    <div class="vig"></div>
    <div class="scrim"></div>
    <div class="cardbg"></div>
    <div class="fpill"><i></i><span>Following Red Claw Crab</span></div>
    <div class="cap">
      <div class="bar"></div>
      <div class="kick"></div>
      <div class="title"></div>
      <div class="sub"></div>
    </div>
    <div class="card">
      <img class="icon" src="./media/app-icon.png" alt="Aqua Clock icon" />
      <div class="big">Aqua Clock <span>Vr2</span></div>
      <div class="tag"></div>
      <div class="plat"></div>
      <div class="url"></div>
    </div>
    <div class="fade"></div>
  `;
  document.body.appendChild(root);
  document.body.classList.add('cine');

  const $ = (s) => root.querySelector(s);
  const capEl = $('.cap'), scrim = $('.scrim'), card = $('.card'), cardbg = $('.cardbg'), fade = $('.fade'), iconEl = $('.icon'), fpill = $('.fpill');

  // Ensure rich settings for the film
  H.setFullView(true);
  H.setClockMode(true);
  H.setFishCount(96);
  H.setBubbles(1.15);
  H.setCreature('shrimp', true);
  H.setCreature('crabs', true);
  H.setCreature('snails', true);

  // 51.72-second shot choreography timed to the exact beats of the upbeat marimba/orchestral score:
  // 0:00.0 - 0:04.8  Playful marimba intro: Aqua Clock Vr2 title over lush Freshwater tank
  // 0:04.8 - 0:11.8  Warm strings enter: IMMEDIATE 3D Rimless Glass Tank 360° orbit!
  // 0:11.8 - 0:19.8  Punchy beat drops at 0:11.8 -> soaring crescendo: Living 3D Fish Clock (12:00)
  // 0:19.8 - 0:24.0  Playful marimba breakdown: Tap-to-Follow Red Claw Crab & Ghost Shrimp close-up!
  // 0:24.0 - 0:31.2  Upbeat rhythm returns: Saltwater Coral Reef & Clownfish pair + Tangs & Flame Angel
  // 0:31.2 - 0:38.5  EPIC ORCHESTRAL CLIMAX: 3D Rimless Saltwater Reef 360° orbit, golden dusk -> actinic night!
  // 0:38.5 - 0:44.0  Sparkly chime interlude: Glowing Actinic Moonlight Reef Living Clock
  // 0:44.0 - 0:51.72 Final upbeat swell -> crisp finale chord: Sunlit Rimless 3D Reef + Aqua Clock Vr2 End Card
  const shots = [
    // 0:00 - 0:04.8 — Opening title over sunlit Freshwater planted tank
    {
      t0: 0, t1: 4.8,
      biome: 'freshwater', hero: 'angels', shoal: 'neon', showcase: true, clowns: false, rimless: false, light: 'day',
      introCard: true,
      fov: 35,
      cam(u) {
        const e = easeIO(u);
        return { p: L3([-1.8, 5.05, 21.0], [0.5, 4.85, 19.3], e), t: L3([0, 4.6, -0.8], [0, 4.7, -0.8], e) };
      },
    },
    // 0:04.8 - 0:11.8 — EARLY 3D REVEAL right as strings enter! Sweeping 360° Rimless 3D Glass Tank orbit
    {
      t0: 4.8, t1: 11.8,
      biome: 'freshwater', hero: 'angels', shoal: 'neon', showcase: true, clowns: false, rimless: true, light: 'day',
      cap: ['RIMLESS 3D · FULL 360°', 'Drag to orbit. Pinch to zoom.', 'Low-iron glass aquarium with suspended overhead LED'],
      fov: 37,
      cam(u) {
        const e = easeIO(u);
        const yaw = lerp(-0.34, Math.PI * 2 - 0.34, e);
        const pitch = lerp(0.18, 0.13, Math.sin(u * Math.PI));
        const r = lerp(29.2, 25.8, Math.sin(u * Math.PI));
        return orbit(0, 4.5, -1.5, r, pitch, yaw);
      },
    },
    // 0:11.8 - 0:19.8 — Beat drops at 0:11.8: Living Fish Clock assembling into crisp 12:00 3D digits
    {
      t0: 11.8, t1: 19.8,
      biome: 'freshwater', hero: 'koi', shoal: 'neon', showcase: true, clowns: false, rimless: false, light: 'day',
      showClock: true,
      cap: ['THE LIVING FISH CLOCK', 'Every minute, the shoal tells the time', 'Angelfish, Discus, Koi & customizable clock shoals'],
      fov: 35,
      cam(u) {
        const e = easeIO(u);
        return { p: L3([-2.6, 5.0, 19.8], [2.4, 4.9, 18.8], e), t: L3([-0.2, 4.8, 0.4], [0.1, 4.8, 0.4], e) };
      },
    },
    // 0:19.8 - 0:24.0 — Playful marimba breakdown: Tap-to-Follow Red Claw Crab close-up!
    {
      t0: 19.8, t1: 24.0,
      biome: 'freshwater', hero: 'discus', shoal: 'cardinal', showcase: true, clowns: false, rimless: false, light: 'day',
      followCrab: true,
      cap: ['TAP TO FOLLOW', 'Track any fish, crab, shrimp or snail', 'Smooth close-up camera that follows tank life'],
      fov: 34,
      cam(u) {
        const e = easeIO(u);
        const c = H.debug && H.debug.crabs && H.debug.crabs.list && H.debug.crabs.list[0];
        const cp = c ? c.root.position : { x: 1.5, y: 1.0, z: 0.4 };
        const yaw = lerp(-0.52, 0.58, e);
        const r = lerp(4.7, 3.55, e);
        const pitch = lerp(0.32, 0.24, e);
        return orbit(cp.x, cp.y + 0.26, cp.z, r, pitch, yaw);
      },
    },
    // 0:24.0 - 0:31.2 — Driving rhythm returns: Saltwater Coral Reef & Clownfish pair reveal
    {
      t0: 24.0, t1: 31.2,
      biome: 'saltwater', shoal: 'anthias', showcase: true, clowns: false, rimless: false, light: 'day',
      cap: ['SALTWATER CORAL REEF', 'A luminous coral reef in full 3D', 'Clownfish, Blue Tang, Yellow Tang & Flame Angel'],
      fov: 36,
      cam(u) {
        const e = easeIO(u);
        return {
          p: L3([-5.0, 3.0, 12.2], [1.8, 4.9, 19.6], e),
          t: L3([-4.4, 2.0, 0.8], [0.0, 4.6, -0.4], e),
        };
      },
    },
    // 0:31.2 - 0:38.5 — SOARING ORCHESTRAL CLIMAX: 3D Rimless Saltwater Reef 360° Dusk -> Actinic Night!
    {
      t0: 31.2, t1: 38.5,
      biome: 'saltwater', shoal: 'anthias', showcase: true, clowns: false, rimless: true, light: 'dusk',
      sweepToNightAt: 1.4,
      cap: ['REALTIME DAY & NIGHT', 'Sunbeams to glowing actinic moonlight', 'Full 3D coral reef wrapped in rimless glass'],
      fov: 37,
      cam(u) {
        const e = easeIO(u);
        const yaw = lerp(-0.38, Math.PI * 1.4, e);
        const pitch = lerp(0.14, 0.23, Math.sin(u * Math.PI));
        const r = lerp(26.4, 29.0, Math.sin(u * Math.PI * 0.85));
        return orbit(0, 4.6, -1.5, r, pitch, yaw);
      },
    },
    // 0:38.5 - 0:44.0 — Sparkly chime interlude: Glowing Actinic Moonlight Reef Clock!
    {
      t0: 38.5, t1: 44.0,
      biome: 'saltwater', shoal: 'anthias', showcase: true, clowns: false, rimless: false, light: 'night',
      showClock: true,
      cap: ['CALM BY DESIGN', 'Soothing bubble acoustics, day and night', 'Works offline · Zero ads · Zero tracking'],
      fov: 35,
      cam(u) {
        const e = easeIO(u);
        return { p: L3([-2.0, 4.8, 19.4], [2.0, 5.0, 18.8], e), t: L3([0, 4.7, -0.4], [0, 4.7, -0.4], e) };
      },
    },
    // 0:44.0 - 0:51.72 — Final upbeat swell -> crisp finale chord: Sunlit Rimless 3D Reef + Aqua Clock Vr2 End Card
    {
      t0: 44.0, t1: 51.72,
      biome: 'saltwater', shoal: 'anthias', showcase: true, clowns: false, rimless: true, light: 'day',
      endCard: true,
      fov: 37,
      cam(u) {
        const e = easeIO(u);
        return orbit(0, 4.6, -1.5, lerp(25.2, 30.8, e), lerp(0.10, 0.19, e), lerp(-0.18, 0.24, e));
      },
    },
  ];

  const END = shots[shots.length - 1].t1;
  const cuts = [4.8, 11.8, 19.8, 24.0, 31.2, 38.5, 44.0];

  let T = 0;
  let lastShot = -1;
  const v = (a) => new V(a[0], a[1], a[2]);

  function enterShot(S) {
    H.setBiome(S.biome);
    if (S.hero) H.setFreshStyle(S.hero);
    if (S.shoal) H.setShoalStyle(S.biome, S.shoal);
    H.setShowcase(S.showcase !== false);
    H.setClownLegacy(!!S.clowns);
    H.setRimless(!!S.rimless);
    if (H.debug && H.debug.pumpGroup) H.debug.pumpGroup.visible = !S.rimless;
    if (S.light) {
      H.setLight(S.light);
      for (let k = 0; k < 45; k++) H.debug.daylight.update(0.1);
    }
    if (S.showClock) {
      H.setClockMode(true);
      if (window.__setClock) window.__setClock(12, 0, 2);
      H.showTime();
    } else {
      H.setClockMode(false);
      H.setClockMode(true);
      if (window.__setClock) window.__setClock(12, 0, 30);
    }
    if (S.followCrab && H.debug && H.debug.crabs && H.debug.crabs.list && H.debug.crabs.list[0]) {
      // Stage the Red Claw Crab & Ghost Shrimp cleanly on the open sunlit front sand clearing (zero leaves blocking!)
      const c = H.debug.crabs.list[0];
      c.rock = null; c.x = 0.25; c.z = 1.85; c.gy = undefined;
      c.heading = 0.12; c.side = 1; c.face = -Math.PI / 2 + 0.15;
      c.state = 'walk'; c.timer = 8;
      if (H.debug.shrimp && H.debug.shrimp[0]) {
        const sh = H.debug.shrimp[0];
        sh.rock = null; sh.x = -1.25; sh.z = 1.65; sh.gy = undefined; sh.alt = 0;
        sh.heading = -0.35; sh.state = 'forage'; sh.timer = 8;
      }
    }
    S._clockTriggered = false;
    S._nightTriggered = false;
  }

  window.__cineLength = END;
  window.__cine = (dt) => {
    T += dt;
    let si = shots.findIndex((s) => T >= s.t0 && T < s.t1);
    if (si < 0) si = shots.length - 1;
    const S = shots[si];
    const localT = T - S.t0;
    const u = Math.min(1, localT / (S.t1 - S.t0));

    if (si !== lastShot) {
      enterShot(S);
      lastShot = si;
    }

    if (S.showClockAt != null && !S._clockTriggered && localT >= S.showClockAt) {
      S._clockTriggered = true;
      if (window.__setClock) window.__setClock(12, 0, 2);
      H.showTime();
    }
    if (S.sweepToNightAt != null && !S._nightTriggered && localT >= S.sweepToNightAt) {
      S._nightTriggered = true;
      H.setLight('night');
    }

    // Apply choreographed camera
    const target = S.cam(u);
    if (S.fov && cam.fov !== S.fov) {
      cam.fov = S.fov;
      cam.updateProjectionMatrix();
    }
    cam.position.copy(v(target.p));
    cam.lookAt(v(target.t));

    // Floating follow pill during the Tap-to-Follow crab shot
    if (S.followCrab) {
      const pa = ease((localT - 0.30) / 0.40) * ease((S.t1 - T - 0.30) / 0.35);
      fpill.style.opacity = String(pa);
    } else {
      fpill.style.opacity = '0';
    }

    // Lower-third captions
    let capAlpha = 0;
    if (S.cap) {
      const [k, t, sub] = S.cap;
      if ($('.kick').textContent !== k) {
        $('.kick').textContent = k;
        $('.title').textContent = t;
        $('.sub').textContent = sub;
      }
      const fadeIn = ease((localT - 0.35) / 0.50);
      const fadeOut = ease((S.t1 - T - 0.35) / 0.40);
      capAlpha = fadeIn * fadeOut;
    }
    capEl.style.opacity = String(capAlpha);
    capEl.style.transform = `translateY(${(1 - capAlpha) * 18}px)`;
    scrim.style.opacity = String(Math.min(1, capAlpha * 1.35));

    // Intro & Finale centered cards
    let cardA = 0;
    if (S.introCard) {
      cardA = ease((T - 0.55) / 0.70) * ease((S.t1 - T - 0.45) / 0.55);
      iconEl.style.display = 'none';
      $('.tag').textContent = 'Where the fish tell the time';
      $('.plat').innerHTML = '';
      $('.url').style.display = 'none';
    } else if (S.endCard) {
      cardA = ease((localT - 0.75) / 0.95);
      iconEl.style.display = 'block';
      $('.tag').textContent = 'Where the fish tell the time';
      $('.plat').innerHTML = '<b>iPhone</b><b>iPad</b><b>Mac</b><b>Web</b>';
      $('.url').style.display = '';
      $('.url').textContent = 'https://digitalurban.org/Aqua_Clock_Web/';
    }
    card.style.opacity = String(cardA);
    card.style.transform = `scale(${0.97 + 0.03 * cardA})`;
    cardbg.style.opacity = String(cardA * (S.introCard ? 0.54 : 0.90));

    // Crisp cinematic cross-fades on scene cuts & bookends
    let f = Math.max(0, 1 - T / 0.70, (T - (END - 0.80)) / 0.80);
    for (const c of cuts) {
      const half = 0.22;
      f = Math.max(f, 1 - Math.abs(T - c) / half);
    }
    fade.style.opacity = String(Math.min(1, f));
  };
})();
