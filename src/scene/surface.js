import * as THREE from 'three';
import { SURFACE_Y, tankClip } from './riverscape/water.js';

/*
 * What there is to see at the top of the water, and what comes down through it.
 *
 * The surface. Seen from below at a shallow angle, the surface of water is a mirror: it
 * reflects the tank back at you. The tank's lens, wide in full screen and on a phone, sees
 * a band of it at the top of the picture, so it is drawn: a rippled sheet that is brightest
 * toward the top of the screen, fading into the fog where it meets the back panel, with thin
 * bright lines where a ripple faces you and dark green wisps low in the band, which is the
 * grass tops reflected in it. It is a fake: no second render of the tank, which a phone
 * could not afford.
 *
 * The beams. Soft shafts of light from the surface, slanting the way the key light does, a
 * few of them, drifting a little, fading as they go down. They are additive and sit behind
 * the fish and the nearer plants.
 */

const rand = (a, b) => a + Math.random() * (b - a);

const SURFACE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uTankClip;
  uniform vec2 uBubblePos;
  uniform vec2 uPumpPos;
  uniform float uBubbleAmp;
  varying vec3 vW;
  varying vec3 vN;
  #include <fog_pars_vertex>

  void main() {
    vec3 pos = position;
    vec4 worldBase = modelMatrix * vec4(pos, 1.0);

    // Calm, level aquarium surface: only tiny physical micro-ripples right at the
    // air-stone bubble boil (scaled by bubble activity) and the water pump outflow jet.
    vec2 bOff = worldBase.xz - uBubblePos;
    float bDist = length(bOff);
    float bEnv = exp(-bDist * 0.72);
    float bWave = sin(bDist * 5.0 - uTime * 4.0) * 0.009 * bEnv * uBubbleAmp;

    vec2 pOff = worldBase.xz - uPumpPos;
    float pAlong = max(0.0, pOff.x);
    float pSpread = 0.85 + pAlong * 0.38;
    float pMask = smoothstep(-0.35, 0.55, pOff.x) * exp(-pAlong * 0.28) * exp(-(pOff.y * pOff.y) / (pSpread * pSpread));
    float pWave = sin(pOff.x * 3.6 - uTime * 4.8) * 0.011 * pMask;

    float edgeDamp = 1.0;
    if (uTankClip > 0.5) {
      float dxEdge = smoothstep(10.76, 10.1, abs(worldBase.x));
      float dzEdge = smoothstep(-7.06, -6.4, worldBase.z) * smoothstep(4.06, 3.4, worldBase.z);
      edgeDamp = dxEdge * dzEdge;
    }

    pos.y += (bWave + pWave) * edgeDamp;
    vec4 world = modelMatrix * vec4(pos, 1.0);
    vW = world.xyz;
    vN = vec3(0.0, -1.0, 0.0);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBright;
  uniform float uLite;
  uniform float uTankClip;
  uniform vec2 uBubblePos;
  uniform vec2 uPumpPos;
  uniform float uBubbleAmp;
  uniform vec3 uTint;
  uniform vec3 uDeep;
  uniform vec3 uSheen;
  uniform vec3 uPlant;
  varying vec3 vW;
  varying vec3 vN;
  #include <common>
  #include <fog_pars_fragment>

  // Physically motivated aquarium surface height field:
  // calm glass-smooth water everywhere, with gentle localized capillary ripples ONLY where
  // the air-stone bubbles break the surface (linked to bubble activity) and at the pump jet.
  float surfaceHeight(vec2 p, float t) {
    // 1) Air-stone bubble boil: soft concentric capillary dimples radiating from uBubblePos
    vec2 bOff = p - uBubblePos;
    float bDist = length(bOff);
    float bEnv = exp(-bDist * 0.68) * uBubbleAmp;
    float bRings = (
      sin(bDist * 4.8 - t * 3.9) * 0.011 +
      sin(bDist * 8.6 - t * 5.6 + 1.1) * 0.0045
    ) * bEnv * smoothstep(0.0, 0.30, bDist);
    // Soft organic dimpling right where the bubbles pop
    float bBoil = sin(bOff.x * 7.5 + t * 5.2) * cos(bOff.y * 7.5 - t * 4.6) * 0.0055 * exp(-bDist * bDist * 1.6) * uBubbleAmp;

    // 2) Water pump outflow jet: gentle directional wake streaming rightward from uPumpPos
    vec2 pOff = p - uPumpPos;
    float pAlong = max(0.0, pOff.x);
    float pSpread = 0.95 + pAlong * 0.42;
    float pMask = smoothstep(-0.4, 0.7, pOff.x) * exp(-pAlong * 0.22) * exp(-(pOff.y * pOff.y) / (pSpread * pSpread));
    float pWake = (
      sin(pOff.x * 3.4 - t * 4.6 + sin(pOff.y * 2.2 - t * 1.8) * 0.7) * 0.016 +
      sin(pOff.x * 6.8 - t * 7.2 - abs(pOff.y) * 2.6) * 0.007
    ) * pMask;

    // 3) Barely perceptible global liquid breath so calm water still feels softly alive
    float calm = sin(p.x * 0.45 - t * 0.75 + p.y * 0.22) * 0.0022
               + cos(p.x * 0.28 + p.y * 0.62 - t * 0.60) * 0.0018;

    return bRings + bBoil + pWake + calm;
  }

  vec3 surfaceNormal(vec2 p, float t) {
    float e = 0.04;
    float h = surfaceHeight(p, t);
    float hx = (surfaceHeight(p + vec2(e, 0.0), t) - h) / e;
    float hz = (surfaceHeight(p + vec2(0.0, e), t) - h) / e;
    return normalize(vec3(-hx, -1.0, -hz));
  }

  void main() {
    if (uTankClip > 0.5 && (abs(vW.x) > 10.76 || vW.z < -7.06 || vW.z > 4.06)) discard;
    vec3 rd = normalize(vW - cameraPosition);
    vec3 viewDir = -rd;
    bool fromAbove = cameraPosition.y > vW.y;

    vec3 n = surfaceNormal(vW.xz, uTime);
    if (fromAbove) n = -n;

    float cosTheta = clamp(dot(n, viewDir), 0.0, 1.0);
    // Physical water Fresnel (Schlick) — ultra-clear Snell's window looking through, sleek mirror at grazing angles
    float fresnel = pow(1.0 - cosTheta, 4.6);
    float snell = smoothstep(0.14, 0.52, cosTheta);

    // Local disturbance factor (only brightens ripples around bubbles & pump jet, calm elsewhere)
    float slope = length(n.xz);
    float bDist = length(vW.xz - uBubblePos);
    float bubbleSparkle = uBubbleAmp * exp(-bDist * bDist * 2.0) * (0.45 + 0.55 * sin(uTime * 6.5 + vW.x * 9.0) * cos(uTime * 5.8 + vW.z * 9.0));

    // Clean rectangular reflection of the suspended overhead LED bar, gently warped only where ripples disturb n
    vec2 refP = vW.xz + n.xz * 2.6;
    float ledRect = smoothstep(7.4, 6.2, abs(refP.x)) * smoothstep(1.35, 0.25, abs(refP.y + 1.5));

    // Crisp specular highlights from overhead LED catching the localized bubble & pump ripples
    vec3 lightDir = normalize(vec3(0.04, fromAbove ? 0.96 : -0.96, 0.12));
    vec3 halfVec = normalize(lightDir + viewDir);
    float glintSharp = pow(max(dot(n, halfVec), 0.0), 180.0);
    float rippleCatch = smoothstep(0.03, 0.18, slope) * (0.35 + 0.65 * fresnel);

    // Smooth, glass-clear aquatic water color (no blotchy noise, sleek dark-teal mirror at shallow angles)
    vec3 deepMirror = mix(uDeep * 0.62, uTint * 0.82, 0.25 + 0.55 * fresnel);
    deepMirror = mix(deepMirror, uPlant * 0.72, 0.12 * (1.0 - snell));
    vec3 windowCol = mix(uDeep * 0.78, uTint * 0.95, 0.35 + 0.40 * ledRect);
    vec3 col = mix(deepMirror, windowCol, fromAbove ? (0.30 + 0.45 * fresnel) : snell * 0.50);

    // Delicate speculars on the bubble rings, pump wake & overhead LED bar reflection
    col += uSheen * (glintSharp * 0.90 + rippleCatch * 0.28 + ledRect * 0.16 + max(0.0, bubbleSparkle) * 0.13);
    col *= mix(0.32, 1.02, uBright);

    // Razor-thin glass meniscus right where the water level hugs the 4 Rimless glass panes
    float meniscus = 0.0;
    if (uTankClip > 0.5) {
      float ex = smoothstep(10.68, 10.76, abs(vW.x));
      float ez1 = smoothstep(-6.98, -7.06, vW.z);
      float ez2 = smoothstep(3.98, 4.06, vW.z);
      meniscus = max(ex, max(ez1, ez2));
      col += uSheen * meniscus * 0.38 * uBright;
    }

    // Crystal-clear transparency: nearly invisible looking straight through, smooth mirror at grazing angles
    float distFade = uTankClip > 0.5 ? 1.0 : (1.0 - smoothstep(14.0, 28.0, length(vW.xz - vec2(0.0, 2.0))));
    float angleFade = uTankClip > 0.5 ? smoothstep(0.01, 0.05, abs(rd.y)) : smoothstep(0.08, 0.20, rd.y);
    float baseAlpha = fromAbove
      ? (0.09 + 0.44 * fresnel + glintSharp * 0.45 + rippleCatch * 0.18 + ledRect * 0.10 + meniscus * 0.38)
      : (0.12 + 0.46 * fresnel + glintSharp * 0.45 + rippleCatch * 0.18 + ledRect * 0.10 + meniscus * 0.32);
    float alpha = clamp(angleFade * baseAlpha * (0.45 + 0.55 * distFade), 0.0, 0.64);

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function createSurface(scene, { lite = false } = {}) {
  const segX = lite ? 48 : 88;
  const segZ = lite ? 24 : 44;
  const geometry = new THREE.PlaneGeometry(34, 18, segX, segZ);
  geometry.rotateX(Math.PI / 2); // lies flat, facing down into the water
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uBright: { value: 1 }, uLite: { value: lite ? 1 : 0 },
    uBubblePos: { value: new THREE.Vector2(6.5, 2.0) },
    uPumpPos: { value: new THREE.Vector2(-7.6, -6.3) },
    uBubbleAmp: { value: 1 },
    uTint: { value: new THREE.Color('#9fc8dc') }, uDeep: { value: new THREE.Color('#2a6688') },
    uSheen: { value: new THREE.Color('#ffffff') }, uPlant: { value: new THREE.Color('#2f6b3a') },
  }]);
  // Bind live shared uniform reference AFTER merge (merge clones objects) so Rimless clipping updates immediately
  uniforms.uTankClip = tankClip;
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, vertexShader: SURFACE_VERT, fragmentShader: SURFACE_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  // sits cleanly at SURFACE_Y, spanning the 3D tank ceiling
  mesh.position.set(0, SURFACE_Y, -0.8);
  scene.add(mesh);
  const tint = new THREE.Color(), cyan = new THREE.Color('#8fd0ee');
  return {
    mesh,
    update(time, s, stone, pump, bubbleActivity = 1) {
      uniforms.uTime.value = time;
      uniforms.uBright.value = s.surface;
      uniforms.uDeep.value.copy(s.board);
      tint.copy(s.fog).lerp(cyan, 0.55);        // the fog's colour, pushed toward a bright blue
      uniforms.uTint.value.copy(tint);
      uniforms.uSheen.value.copy(s.keyC);
      if (stone) uniforms.uBubblePos.value.set(stone.x, stone.z);
      if (pump) uniforms.uPumpPos.value.set(pump.x + (pump.outlet || 0), pump.z);
      // Smoothly map bubble intensity (0..2.5) to gentle surface ripple strength (0..1.65)
      const a = Math.max(0, Number.isFinite(+bubbleActivity) ? +bubbleActivity : 1);
      uniforms.uBubbleAmp.value = a <= 0 ? 0 : Math.min(1.65, Math.pow(a, 0.65));
    },
    dispose() { geometry.dispose(); material.dispose(); scene.remove(mesh); },
  };
}

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uSeed;
  uniform float uTankClip;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    // In Rimless 3D mode, beams pour straight down from the overhead LED bar (y <= SURFACE_Y + 2.22) inside the glass box
    if (uTankClip > 0.5 && (vWorldPos.y > ${(SURFACE_Y + 2.22).toFixed(2)} || abs(vWorldPos.x) > 10.72 || vWorldPos.z < -7.02 || vWorldPos.z > 4.02)) discard;
    float across = clamp(1.0 - abs(vUv.x - 0.5) * 2.0, 0.0, 1.0);
    float profile = pow(across, 2.0);
    float down = pow(vUv.y, 1.15);                     // uv.y is 1 at the source, 0 at the far end
    float shimmer = 0.72 + 0.28 * sin(vUv.y * 9.5 - uTime * 0.65 + uSeed) * sin(uTime * 0.27 + uSeed * 2.0 + vUv.x * 3.0);
    float a = profile * down * shimmer * uStrength;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

export function createShafts(scene, { lite = false } = {}) {
  const count = lite ? 5 : 9;
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.translate(0, -0.5, 0); // hangs down from its top edge
  const group = new THREE.Group();
  group.position.y = SURFACE_Y + 4;   // normal mode: starts above the top of the picture
  scene.add(group);
  const beams = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uSeed: { value: rand(0, 100) }, uTankClip: tankClip, uColor: { value: new THREE.Color() } },
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(rand(1.35, 3.1), rand(12.8, 14.2), 1);
    const pivot = new THREE.Group();
    pivot.add(mesh);
    group.add(pivot);
    const ledFrac = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // -1..+1 evenly along the overhead LED bar
    beams.push({
      pivot, material,
      x0: rand(-9, 9), z0: rand(-5, 0.5),
      ledX: ledFrac * 6.8, ledZ: -0.9 + rand(-0.45, 0.45), ledTilt: ledFrac * -0.14,
      drift: rand(0.2, 0.5), phase: rand(0, 6.28), speed: rand(0.04, 0.09), base: rand(0.65, 1),
    });
  }
  const colour = new THREE.Color(), pale = new THREE.Color('#cfe9f2');
  return {
    beams,
    update(time, s) {
      const rimless = tankClip.value > 0.5;
      // In Rimless 3D mode, anchor the shafts directly to the underside of the overhead LED bar (SURFACE_Y + 2.22)
      group.position.y = rimless ? SURFACE_Y + 2.22 : SURFACE_Y + 4;
      const sunTilt = Math.atan2(-s.keyPos.x, s.keyPos.y - 1);
      colour.copy(pale).lerp(s.keyC, 0.5);
      for (const b of beams) {
        if (rimless) {
          b.pivot.position.set(b.ledX + Math.sin(time * b.speed + b.phase) * 0.14, 0, b.ledZ);
          b.pivot.rotation.z = b.ledTilt + 0.015 * Math.sin(time * 0.07 + b.phase);
        } else {
          b.pivot.position.set(b.x0 + Math.sin(time * b.speed + b.phase) * b.drift, 0, b.z0);
          b.pivot.rotation.z = sunTilt + 0.02 * Math.sin(time * 0.07 + b.phase);
        }
        const u = b.material.uniforms;
        u.uTime.value = time;
        u.uStrength.value = s.shafts * b.base * (rimless ? 0.16 : 0.21);
        u.uColor.value.copy(colour);
      }
    },
    dispose() { for (const b of beams) b.material.dispose(); geometry.dispose(); scene.remove(group); },
  };
}
