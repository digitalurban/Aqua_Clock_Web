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
  varying vec3 vW;
  varying vec3 vN;
  varying float vWave;
  #include <fog_pars_vertex>

  // Calm aquarium capillary ripples — gentle micro-undulation damped smoothly at the glass walls
  // so the waterline stays level and realistic in Rimless mode instead of billowing like an ocean.
  vec3 waveSample(vec2 p, float t) {
    float h = 0.0;
    float dx = 0.0;
    float dz = 0.0;

    float p1 = dot(p, vec2(0.55, 0.28)) - t * 1.15;
    h += sin(p1) * 0.022;
    dx += cos(p1) * 0.045 * 0.55;
    dz += cos(p1) * 0.045 * 0.28;

    float p2 = dot(p, vec2(-0.42, 0.68)) - t * 1.45 + 1.3;
    h += sin(p2) * 0.015;
    dx += cos(p2) * 0.034 * -0.42;
    dz += cos(p2) * 0.034 * 0.68;

    float p3 = dot(p, vec2(1.05, -0.78)) - t * 1.95 + 2.7;
    h += sin(p3) * 0.009;
    dx += cos(p3) * 0.022 * 1.05;
    dz += cos(p3) * 0.022 * -0.78;

    float p4 = dot(p, vec2(-0.92, -1.15)) - t * 2.35 + 0.8;
    h += sin(p4) * 0.006;
    dx += cos(p4) * 0.016 * -0.92;
    dz += cos(p4) * 0.016 * -1.15;

    return vec3(h, dx, dz);
  }

  void main() {
    vec3 pos = position;
    vec4 worldBase = modelMatrix * vec4(pos, 1.0);
    vec3 w = waveSample(worldBase.xz, uTime);
    float edgeDamp = 1.0;
    if (uTankClip > 0.5) {
      float dxEdge = smoothstep(10.76, 9.6, abs(worldBase.x));
      float dzEdge = smoothstep(-7.06, -5.9, worldBase.z) * smoothstep(4.06, 2.9, worldBase.z);
      edgeDamp = 0.12 + 0.88 * dxEdge * dzEdge;
    }
    pos.y += w.x * edgeDamp;
    vec4 world = modelMatrix * vec4(pos, 1.0);
    vW = world.xyz;
    // Downward-facing normal (surface viewed from underwater)
    vN = normalize(vec3(w.y, -1.0, w.z));
    vWave = w.x * edgeDamp;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBright;
  uniform float uLite;
  uniform float uTankClip;
  uniform vec3 uTint;
  uniform vec3 uDeep;
  uniform vec3 uSheen;
  uniform vec3 uPlant;
  varying vec3 vW;
  varying vec3 vN;
  varying float vWave;
  #include <common>
  #include <fog_pars_fragment>

  // Domain-warped organic multi-octave FBM normals so the water underside looks like
  // real irregular liquid glass with zero repeating diamond patterns.
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbmWater(vec2 p, float t) {
    vec2 q = vec2(vnoise(p * 0.55 + vec2(t * 0.14, t * 0.09)), vnoise(p * 0.55 + vec2(-t * 0.11, t * 0.13) + 5.2));
    vec2 w = p + q * 1.15;
    float f = 0.54 * vnoise(w * 0.95 + vec2(t * 0.22, -t * 0.14));
    f += 0.30 * vnoise(w * 2.15 - vec2(t * 0.34, t * 0.26) + 3.1);
    f += 0.16 * vnoise(w * 4.30 + vec2(-t * 0.48, t * 0.38) + 8.7);
    return f;
  }
  vec3 organicNormal(vec2 p, float t) {
    float e = 0.09;
    float h = fbmWater(p, t);
    float hx = fbmWater(p + vec2(e, 0.0), t) - h;
    float hz = fbmWater(p + vec2(0.0, e), t) - h;
    return normalize(vec3(-hx * 2.6, -1.0, -hz * 2.6));
  }

  void main() {
    if (uTankClip > 0.5 && (abs(vW.x) > 10.76 || vW.z < -7.06 || vW.z > 4.06)) discard;
    vec3 rd = normalize(vW - cameraPosition);
    vec3 viewDir = -rd;
    bool fromAbove = cameraPosition.y > vW.y;

    // Fine organic liquid ripples + subtle concentric rings where the air-stone bubbles break the surface
    vec3 nOrg = organicNormal(vW.xz * 0.78, uTime * 1.15);
    vec2 bOff = vW.xz - vec2(5.6, -1.8);
    float bDist = length(bOff);
    float bRing = sin(bDist * 6.5 - uTime * 5.2) * exp(-bDist * 0.42);
    vec2 bGrad = (bDist > 0.01 ? bOff / bDist : vec2(0.0)) * bRing * 0.24;
    vec3 n = normalize(mix(vN, nOrg, 0.72) + vec3(bGrad.x, 0.0, bGrad.y));
    if (fromAbove) n = -n;

    float cosTheta = clamp(dot(n, viewDir), 0.0, 1.0);
    // Physical water Fresnel (Schlick) — glass-clear looking through, liquid mirror at grazing angles
    float fresnel = pow(1.0 - cosTheta, 4.2);
    float snell = smoothstep(0.16, 0.58, cosTheta);

    // Subtle reflected overhead LED bar & razor-sharp mercury-like wave-crest specular glints
    float ledStreak = exp(-pow((vW.z + 1.0 + n.z * 2.2) * 0.72, 2.0)) * smoothstep(9.6, 5.8, abs(vW.x));
    vec3 lightDir = normalize(vec3(0.08, fromAbove ? 0.94 : -0.94, 0.16));
    vec3 halfVec = normalize(lightDir + viewDir);
    float glintSharp = pow(max(dot(n, halfVec), 0.0), 128.0);
    float glintMed = pow(max(dot(n, halfVec), 0.0), 28.0);
    // Delicate wave-slope caustics / silver-teal liquid shimmer (no broad milky wash)
    float ridge = smoothstep(0.06, 0.24, length(n.xz));
    float sparkle = pow(ridge, 2.4) * (0.28 + 0.72 * fresnel);

    // Deep, clear aquatic reflection — rich jewel-teal mirror instead of milky white
    vec3 deepMirror = mix(uDeep * 0.68, uTint * 0.88, 0.30 + 0.50 * fresnel);
    deepMirror = mix(deepMirror, uPlant * 0.78, 0.12 * (1.0 - snell));
    vec3 windowCol = mix(uDeep * 0.85, uTint * 1.02, 0.45 + 0.35 * ledStreak);
    vec3 col = mix(deepMirror, windowCol, fromAbove ? (0.35 + 0.45 * fresnel) : snell * 0.55);

    // Crisp liquid-mercury glints, soft LED bar highlight & delicate bubble-break shimmer
    col += uSheen * (glintSharp * 1.20 + glintMed * 0.18 + ledStreak * 0.20 + sparkle * 0.22 + max(0.0, bRing) * 0.16);
    col *= mix(0.32, 1.04, uBright);

    // Razor-thin luminous meniscus line right where water surface tension meets the 4 glass walls
    float meniscus = 0.0;
    if (uTankClip > 0.5) {
      float ex = smoothstep(10.64, 10.76, abs(vW.x));
      float ez1 = smoothstep(-6.94, -7.06, vW.z);
      float ez2 = smoothstep(3.94, 4.06, vW.z);
      meniscus = max(ex, max(ez1, ez2));
      col += uSheen * meniscus * 0.45 * uBright;
    }

    // Ultra-clear glass transparency: see cleanly through from above & steep below, sleek mirror at grazing angles
    float distFade = uTankClip > 0.5 ? 1.0 : (1.0 - smoothstep(14.0, 28.0, length(vW.xz - vec2(0.0, 2.0))));
    float angleFade = uTankClip > 0.5 ? smoothstep(0.01, 0.06, abs(rd.y)) : smoothstep(0.08, 0.20, rd.y);
    float baseAlpha = fromAbove
      ? (0.14 + 0.46 * fresnel + glintSharp * 0.55 + sparkle * 0.14 + ledStreak * 0.12 + meniscus * 0.42)
      : (0.18 + 0.48 * fresnel + glintSharp * 0.55 + glintMed * 0.10 + sparkle * 0.14 + ledStreak * 0.14 + meniscus * 0.36);
    float alpha = clamp(angleFade * baseAlpha * (0.45 + 0.55 * distFade), 0.0, 0.72);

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
    update(time, s) {
      uniforms.uTime.value = time;
      uniforms.uBright.value = s.surface;
      uniforms.uDeep.value.copy(s.board);
      tint.copy(s.fog).lerp(cyan, 0.55);        // the fog's colour, pushed toward a bright blue
      uniforms.uTint.value.copy(tint);
      uniforms.uSheen.value.copy(s.keyC);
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
