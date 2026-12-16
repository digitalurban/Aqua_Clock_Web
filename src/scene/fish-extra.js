import * as THREE from 'three';
import { waterLitShader, waterTime } from './riverscape/water.js';

/*
 * High-detail anatomical centerpiece fish matching the craft of riverscape.js's
 * Clownfish and Neon Tetras:
 *  - High-resolution lofted bodies (48 x 32) from anatomical station tables
 *  - Multi-ray Bezier-swept translucent fins with bony striations & trailing filaments
 *  - Subsurface tissue backlighting (waterLitShader perLight scatter) so thin backs & fins
 *    glow naturally under overhead aquarium lighting
 *  - Fragment-shader overlapping micro-scales, crisp gill-cover (operculum) curves,
 *    species-authentic markings, and glossy multi-ring eyes with specular catchlights
 *
 * Freshwater options:
 *   - 'angels' : Silver-Striped Angelfish pair + Koi-Marble Angelfish
 *   - 'discus' : Royal Turquoise & Red-Melon Discus pair + Silver Angelfish
 *   - 'koi'    : Golden / Koi-Marble Angelfish trio
 * Saltwater options (always paired with the untouched Clownfish in riverscape.js):
 *   - Regal Blue Tang, Yellow Tang & Flame Reef Angelfish
 */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

function sampleStations(stations, u) {
  let i = 0;
  while (i < stations.length - 2 && u > stations[i + 1][0]) i++;
  const a = stations[i], b = stations[i + 1];
  const t = clamp((u - a[0]) / Math.max(1e-5, b[0] - a[0]), 0, 1);
  const s = t * t * (3 - 2 * t);
  return {
    dorsal: a[1] + (b[1] - a[1]) * s,
    ventral: a[2] + (b[2] - a[2]) * s,
    halfW: a[3] + (b[3] - a[3]) * s,
  };
}

function buildAnatomicalFish(spec) {
  const pos = [], norm = [], uv = [], flex = [], part = [], idx = [];
  const rows = 48, cols = 32;
  const L = spec.length;

  // 1. Sculpted body loft (part = 0)
  for (let r = 0; r <= rows; r++) {
    let u = r / rows;
    // Cluster stations near snout and peduncle for razor-smooth profiles
    u = clamp(u - 0.085 * Math.sin(u * Math.PI * 2), 0, 1);
    const x = (0.5 - u) * L;
    const st = sampleStations(spec.stations, u);
    const height = Math.max(0.001, st.dorsal - st.ventral);
    for (let c = 0; c <= cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      const y = sn >= 0
        ? st.dorsal * Math.pow(sn, 0.85)
        : st.ventral * Math.pow(-sn, 0.85);
      let z = Math.sign(cs) * st.halfW * Math.pow(Math.abs(cs), 0.78);
      // Sculpted 3D eye dome integrated seamlessly into the skull
      const eyeD = Math.hypot((x - spec.eye.x) / spec.eye.r, (y - spec.eye.y) / spec.eye.r);
      if (eyeD < 1 && Math.abs(cs) > 0.38) {
        z += Math.sign(z) * spec.eye.r * 0.28 * Math.sqrt(1 - eyeD * eyeD);
      }
      const depthT = clamp((y - st.ventral) / height, 0, 1);
      pos.push(x, y, z);
      norm.push(0, sn, cs);
      uv.push(u, depthT);
      flex.push(Math.pow(u, 1.85));
      part.push(0);
      if (r < rows && c < cols) {
        const k = r * (cols + 1) + c;
        idx.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
  }

  // 2. Bezier-swept multi-ray fins (part 1: dorsal/anal/ventral, 2: caudal, 3: pectoral)
  function addCurvedFin(fin) {
    const start = pos.length / 3;
    const rays = fin.rays;
    const steps = fin.steps || 10;
    for (let i = 0; i <= rays; i++) {
      const t = i / rays;
      const h = fin.hinge(t);
      const tip = fin.tip(t);
      const mid = fin.mid ? fin.mid(t) : [
        (h[0] + tip[0]) * 0.5 + (fin.sweepX || 0),
        (h[1] + tip[1]) * 0.5 + (fin.sweepY || 0),
        (h[2] + tip[2]) * 0.5,
      ];
      for (let j = 0; j <= steps; j++) {
        const p = j / steps;
        const om = 1 - p;
        const x = om * om * h[0] + 2 * om * p * mid[0] + p * p * tip[0];
        const y = om * om * h[1] + 2 * om * p * mid[1] + p * p * tip[1];
        const z = om * om * h[2] + 2 * om * p * mid[2] + p * p * tip[2];
        pos.push(x, y, z);
        norm.push(0, 0, 1);
        uv.push(t, p);
        flex.push(fin.flexBase + (fin.flexTip - fin.flexBase) * Math.pow(p, 1.25));
        part.push(fin.part);
        if (i < rays && j < steps) {
          const k = start + i * (steps + 1) + j;
          idx.push(k, k + 1, k + steps + 1, k + 1, k + steps + 2, k + steps + 1);
        }
      }
    }
  }

  for (const fin of spec.fins) addCurvedFin(fin);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aFlex', new THREE.Float32BufferAttribute(flex, 1));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeSpeciesMaterial(species, phase) {
  const isMetallic = species === 'angel' || species === 'angel_koi' || species === 'discus' || species === 'goldfish' || species === 'goldfish_calico';
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: isMetallic ? 0.22 : 0.26,
    metalness: isMetallic ? 0.34 : 0.16,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const phaseUniform = { value: phase };
  mat.customProgramCacheKey = () => `hero-species-v2-${species}`;

  // Common operculum gill curve helper in GLSL
  const gillGLSL = /* glsl */ `
    float gillArc = exp(-pow((vUv.x - (0.26 + 0.03 * sin((vUv.y - 0.45) * 4.5))) / 0.012, 2.0))
                  * smoothstep(0.16, 0.30, vUv.y) * (1.0 - smoothstep(0.68, 0.80, vUv.y));
    col *= (1.0 - gillArc * 0.26);
  `;

  const bodyGLSL = species === 'angel' ? /* glsl */ `
    // Classic Silver-Striped Freshwater Angelfish (Pterophyllum scalare)
    vec3 silver = vec3(0.86, 0.89, 0.91);
    vec3 gold = vec3(0.84, 0.68, 0.32);
    vec3 belly = vec3(0.95, 0.96, 0.98);
    vec3 col = mix(belly, silver, smoothstep(0.08, 0.44, vUv.y));
    col = mix(col, gold, smoothstep(0.56, 0.96, vUv.y) * smoothstep(0.08, 0.62, vUv.x));
    vec3 vDir = normalize(vViewPosition);
    float ndv = abs(dot(normalize(vNormal), vDir));
    col += vec3(0.05, 0.16, 0.22) * pow(1.0 - ndv, 2.0);
    float u = vUv.x;
    float bar =
      exp(-pow((u - 0.17) / 0.028, 2.0)) * 0.94 +
      exp(-pow((u - 0.41) / 0.035, 2.0)) * 0.98 +
      exp(-pow((u - 0.67) / 0.040, 2.0)) * 0.98 +
      exp(-pow((u - 0.88) / 0.026, 2.0)) * 0.88;
    col = mix(col, vec3(0.038, 0.044, 0.058), smoothstep(0.18, 0.72, clamp(bar, 0.0, 1.0)) * 0.90);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 38.0, vUv.y * 30.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.16, 0.52, length(fract(sg) - 0.5));
    col *= 0.93 + sc * 0.14;
    float eDist = length((vLocal.xy - vec2(0.285, 0.055)) / 0.052);
    if (eDist < 1.0 && abs(vLocal.z) > 0.014) {
      vec3 iris = mix(vec3(0.92, 0.14, 0.06), vec3(0.38, 0.05, 0.02), smoothstep(0.42, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.80, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.018), col, smoothstep(0.34, 0.54, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.24, length((vLocal.xy - vec2(0.298, 0.068)) / 0.052));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.90);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'angel_koi' ? /* glsl */ `
    // Sunset Gold & Calico Koi Angelfish (rich golden-tangerine body, vibrant orange forehead & bold ink marble patches)
    vec3 goldBody = vec3(1.0, 0.78, 0.24);
    vec3 tangerine = vec3(1.0, 0.34, 0.02);
    vec3 pearl = vec3(0.98, 0.93, 0.80);
    vec3 col = mix(pearl, goldBody, smoothstep(0.10, 0.56, vUv.y));
    // Rich sunset tangerine blaze across head, crown, and upper back
    float blaze = smoothstep(0.32, 0.72, vUv.y) * (1.0 - smoothstep(0.45, 0.82, vUv.x));
    col = mix(col, tangerine, blaze * 0.94);
    // Bold artistic ink-black calico koi patches
    float m1 = exp(-pow((vUv.x - 0.52) / 0.095, 2.0)) * exp(-pow((vUv.y - 0.54) / 0.16, 2.0));
    float m2 = exp(-pow((vUv.x - 0.74) / 0.075, 2.0)) * exp(-pow((vUv.y - 0.34) / 0.14, 2.0));
    float m3 = exp(-pow((vUv.x - 0.34) / 0.055, 2.0)) * exp(-pow((vUv.y - 0.26) / 0.10, 2.0));
    float ink = smoothstep(0.28, 0.58, clamp(m1 + m2 + m3, 0.0, 1.0));
    col = mix(col, vec3(0.025, 0.028, 0.036), ink * 0.95);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 38.0, vUv.y * 30.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.16, 0.52, length(fract(sg) - 0.5));
    col *= 0.94 + sc * 0.12;
    float eDist = length((vLocal.xy - vec2(0.285, 0.055)) / 0.052);
    if (eDist < 1.0 && abs(vLocal.z) > 0.014) {
      vec3 iris = mix(vec3(1.0, 0.28, 0.04), vec3(0.48, 0.08, 0.02), smoothstep(0.42, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.80, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.018), col, smoothstep(0.34, 0.54, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.24, length((vLocal.xy - vec2(0.298, 0.068)) / 0.052));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.92);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'discus' ? /* glsl */ `
    // Royal Turquoise Discus (Symphysodon): rich mahogany-crimson flanks with electric turquoise striations
    vec3 crimson = vec3(0.76, 0.20, 0.10);
    vec3 amber = vec3(0.86, 0.42, 0.16);
    vec3 turq = vec3(0.08, 0.86, 0.98);
    vec3 col = mix(crimson, amber, smoothstep(0.25, 0.72, vUv.y) * 0.55);
    // Flowing horizontal iridescent turquoise wave bands
    float wave = sin(vUv.y * 42.0 + sin(vUv.x * 11.0) * 2.2) * 0.5 + 0.5;
    float bandMask = smoothstep(0.42, 0.74, wave) * (0.55 + 0.45 * smoothstep(0.10, 0.85, vUv.x));
    vec3 vDir = normalize(vViewPosition);
    float ndv = abs(dot(normalize(vNormal), vDir));
    vec3 iridTurq = mix(vec3(0.06, 0.52, 1.0), turq, pow(ndv, 0.7));
    col = mix(col, iridTurq, bandMask * 0.82);
    // Faint natural stress/mood vertical bars
    float moodBar = pow(0.5 + 0.5 * sin(vUv.x * 26.0), 8.0);
    col *= 1.0 - moodBar * 0.18;
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 42.0, vUv.y * 36.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.16, 0.52, length(fract(sg) - 0.5));
    col *= 0.94 + sc * 0.12;
    // Iconic deep ruby-red Discus eye
    float eDist = length((vLocal.xy - vec2(0.30, 0.06)) / 0.056);
    if (eDist < 1.0 && abs(vLocal.z) > 0.015) {
      vec3 iris = mix(vec3(1.0, 0.14, 0.06), vec3(0.48, 0.04, 0.02), smoothstep(0.40, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.82, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.016), col, smoothstep(0.34, 0.54, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.24, length((vLocal.xy - vec2(0.314, 0.075)) / 0.056));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.92);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'flameangel' ? /* glsl */ `
    // Flame Reef Angelfish (Centropyge loricula): blazing scarlet-orange, ink-black vertical bars, cobalt rear
    vec3 flame = vec3(1.0, 0.24, 0.04);
    vec3 bright = vec3(1.0, 0.48, 0.06);
    vec3 col = mix(flame, bright, smoothstep(0.25, 0.72, vUv.y) * smoothstep(0.15, 0.75, vUv.x));
    // 5 crisp vertical ink-black flank bars
    float u = vUv.x;
    float bars =
      exp(-pow((u - 0.28) / 0.026, 2.0)) +
      exp(-pow((u - 0.42) / 0.024, 2.0)) +
      exp(-pow((u - 0.55) / 0.022, 2.0)) +
      exp(-pow((u - 0.67) / 0.020, 2.0)) +
      exp(-pow((u - 0.78) / 0.018, 2.0));
    float barMask = smoothstep(0.25, 0.65, clamp(bars, 0.0, 1.0)) * smoothstep(0.18, 0.34, vUv.y) * (1.0 - smoothstep(0.82, 0.94, vUv.y));
    col = mix(col, vec3(0.018, 0.02, 0.03), barMask * 0.94);
    // Electric cobalt-blue edge along rear dorsal & anal edge
    float cobaltEdge = smoothstep(0.66, 0.88, u) * smoothstep(0.72, 0.94, abs(vUv.y - 0.5) * 2.0);
    col = mix(col, vec3(0.06, 0.28, 1.0), cobaltEdge * 0.88);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 42.0, vUv.y * 30.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.18, 0.52, length(fract(sg) - 0.5));
    col *= 0.95 + sc * 0.10;
    float eDist = length((vLocal.xy - vec2(0.25, 0.055)) / 0.048);
    if (eDist < 1.0 && abs(vLocal.z) > 0.016) {
      vec3 iris = mix(vec3(1.0, 0.62, 0.12), vec3(0.65, 0.16, 0.02), smoothstep(0.44, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.82, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.016), col, smoothstep(0.32, 0.52, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.26, length((vLocal.xy - vec2(0.262, 0.068)) / 0.048));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.90);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'bluetang' ? /* glsl */ `
    // Regal Blue Tang (Paracanthurus hepatus)
    vec3 royal = vec3(0.028, 0.22, 0.96);
    vec3 deep = vec3(0.012, 0.08, 0.52);
    vec3 yellow = vec3(1.0, 0.88, 0.04);
    vec3 col = mix(royal, deep, smoothstep(0.62, 1.0, vUv.y));
    float u = vUv.x, d = vUv.y;
    float upperArc = exp(-pow((d - (0.64 + 0.06 * sin(u * 4.5))) / 0.11, 2.0)) * smoothstep(0.10, 0.20, u) * (1.0 - smoothstep(0.82, 0.94, u));
    float tailFork = exp(-pow((d - 0.34) / 0.075, 2.0)) * smoothstep(0.62, 0.74, u);
    float ovalCut = exp(-pow((u - 0.50) / 0.14, 2.0)) * exp(-pow((d - 0.56) / 0.095, 2.0));
    float blackMask = smoothstep(0.28, 0.55, clamp(upperArc + tailFork - ovalCut * 1.15, 0.0, 1.0));
    col = mix(col, vec3(0.014, 0.018, 0.028), blackMask);
    float yWedge = smoothstep(0.75, 0.84, u) * smoothstep(0.18, 0.34, d) * (1.0 - smoothstep(0.66, 0.82, d));
    col = mix(col, yellow, yWedge);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 52.0, vUv.y * 32.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.2, 0.55, length(fract(sg) - 0.5));
    col *= 0.96 + sc * 0.08;
    float eDist = length((vLocal.xy - vec2(0.41, 0.06)) / 0.046);
    if (eDist < 1.0 && abs(vLocal.z) > 0.02) {
      vec3 iris = mix(vec3(0.10, 0.34, 0.92), vec3(0.02, 0.06, 0.28), smoothstep(0.45, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.82, 1.0, eDist));
      col = mix(vec3(0.01, 0.01, 0.015), col, smoothstep(0.32, 0.52, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.26, length((vLocal.xy - vec2(0.422, 0.072)) / 0.046));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.90);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'goldfish' ? /* glsl */ `
    // Classic Metallic Fancy Fantail Goldfish (Carassius auratus)
    vec3 burntOrange = vec3(0.98, 0.26, 0.02);
    vec3 liquidGold = vec3(1.0, 0.58, 0.06);
    vec3 pearlBelly = vec3(1.0, 0.88, 0.62);
    vec3 col = mix(pearlBelly, liquidGold, smoothstep(0.08, 0.48, vUv.y));
    col = mix(col, burntOrange, smoothstep(0.54, 0.96, vUv.y));
    // Subtle metallic sheen along the flank
    vec3 vDir = normalize(vViewPosition);
    float ndv = abs(dot(normalize(vNormal), vDir));
    col += vec3(0.24, 0.14, 0.02) * pow(1.0 - ndv, 2.2);
    ${gillGLSL}
    // Larger carp-style pearlescent overlapping scales
    vec2 sg = vec2(vUv.x * 26.0, vUv.y * 18.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.14, 0.50, length(fract(sg) - 0.5));
    col *= 0.90 + sc * 0.20;
    float eDist = length((vLocal.xy - vec2(0.355, 0.065)) / 0.056);
    if (eDist < 1.0 && abs(vLocal.z) > 0.025) {
      vec3 iris = mix(vec3(1.0, 0.78, 0.22), vec3(0.52, 0.26, 0.04), smoothstep(0.45, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.80, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.018), col, smoothstep(0.34, 0.56, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.25, length((vLocal.xy - vec2(0.370, 0.080)) / 0.056));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.92);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : species === 'goldfish_calico' ? /* glsl */ `
    // Sarasa Red-and-White Fancy Fantail Goldfish
    vec3 pearlWhite = vec3(0.98, 0.96, 0.93);
    vec3 silverSide = vec3(0.92, 0.93, 0.95);
    vec3 crimsonOrange = vec3(0.98, 0.22, 0.03);
    vec3 col = mix(pearlWhite, silverSide, smoothstep(0.25, 0.85, vUv.y) * 0.45);
    // Bold Sarasa crimson-orange cap on crown & sweeping dorsal saddle
    float cap = smoothstep(0.55, 0.25, vUv.x) * smoothstep(0.36, 0.68, vUv.y);
    float saddle = exp(-pow((vUv.x - 0.58) / 0.20, 2.0)) * smoothstep(0.32, 0.64, vUv.y);
    float tailPatch = smoothstep(0.76, 0.92, vUv.x) * smoothstep(0.20, 0.55, vUv.y);
    float mask = clamp(cap * 1.05 + saddle * 1.05 + tailPatch * 0.85, 0.0, 1.0);
    col = mix(col, crimsonOrange, smoothstep(0.35, 0.62, mask));
    vec3 vDir = normalize(vViewPosition);
    float ndv = abs(dot(normalize(vNormal), vDir));
    col += vec3(0.14, 0.14, 0.16) * pow(1.0 - ndv, 2.2);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 26.0, vUv.y * 18.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.14, 0.50, length(fract(sg) - 0.5));
    col *= 0.91 + sc * 0.18;
    float eDist = length((vLocal.xy - vec2(0.355, 0.065)) / 0.056);
    if (eDist < 1.0 && abs(vLocal.z) > 0.025) {
      vec3 iris = mix(vec3(0.96, 0.82, 0.45), vec3(0.45, 0.28, 0.10), smoothstep(0.45, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.80, 1.0, eDist));
      col = mix(vec3(0.012, 0.012, 0.018), col, smoothstep(0.34, 0.56, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.25, length((vLocal.xy - vec2(0.370, 0.080)) / 0.056));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.92);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  ` : /* glsl */ `
    // Yellow Tang (Zebrasoma flavescens)
    vec3 lemon = vec3(1.0, 0.88, 0.05);
    vec3 gold = vec3(0.96, 0.68, 0.02);
    vec3 col = mix(lemon, gold, smoothstep(0.65, 1.0, vUv.y) * 0.60);
    float lat = exp(-pow((vUv.y - 0.52) / 0.055, 2.0)) * smoothstep(0.2, 0.4, vUv.x) * (1.0 - smoothstep(0.75, 0.9, vUv.x));
    col = mix(col, vec3(1.0, 0.98, 0.72), lat * 0.38);
    float scalpel = smoothstep(0.84, 0.90, vUv.x) * exp(-pow((vUv.y - 0.50) / 0.07, 2.0));
    col = mix(col, vec3(0.98, 0.99, 1.0), scalpel);
    ${gillGLSL}
    vec2 sg = vec2(vUv.x * 46.0, vUv.y * 34.0);
    sg.x += mod(floor(sg.y), 2.0) * 0.5;
    float sc = 1.0 - smoothstep(0.2, 0.55, length(fract(sg) - 0.5));
    col *= 0.96 + sc * 0.08;
    float eDist = length((vLocal.xy - vec2(0.28, 0.085)) / 0.044);
    if (eDist < 1.0 && abs(vLocal.z) > 0.015) {
      vec3 iris = mix(vec3(0.98, 0.80, 0.12), vec3(0.55, 0.36, 0.04), smoothstep(0.45, 1.0, eDist));
      col = mix(iris, col, smoothstep(0.82, 1.0, eDist));
      col = mix(vec3(0.015, 0.015, 0.02), col, smoothstep(0.32, 0.52, eDist));
      float glint = 1.0 - smoothstep(0.0, 0.26, length((vLocal.xy - vec2(0.292, 0.098)) / 0.044));
      col = mix(col, vec3(1.0, 1.0, 0.98), glint * 0.90);
    }
    diffuseColor.rgb = col;
    diffuseColor.a = 1.0;
  `;

  const finGLSL = species === 'angel' ? /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 115.0), 6.0);
    float band = 0.5 + 0.5 * sin(vUv.y * 18.0 + vUv.x * 4.0);
    vec3 baseC = mix(vec3(0.18, 0.21, 0.25), vec3(0.78, 0.85, 0.88), smoothstep(0.0, 0.85, vUv.y));
    baseC = mix(baseC, vec3(0.08, 0.10, 0.12), band * 0.30 * (1.0 - vUv.y * 0.6));
    baseC = mix(baseC, vec3(0.90, 0.94, 0.98), rays * 0.36);
    float alpha = mix(0.88, 0.26, smoothstep(0.15, 1.0, vUv.y)) + rays * 0.18;
    alpha *= (1.0 - smoothstep(0.86, 1.0, vUv.y) * 0.65);
    diffuseColor.rgb = baseC;
    diffuseColor.a = clamp(alpha, 0.0, 0.94);
  ` : species === 'angel_koi' ? /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 115.0), 6.0);
    vec3 baseC = mix(vec3(1.0, 0.46, 0.06), vec3(1.0, 0.86, 0.34), smoothstep(0.05, 0.78, vUv.y));
    baseC = mix(baseC, vec3(1.0, 0.96, 0.72), rays * 0.36);
    float alpha = mix(0.88, 0.26, smoothstep(0.15, 1.0, vUv.y)) + rays * 0.18;
    alpha *= (1.0 - smoothstep(0.86, 1.0, vUv.y) * 0.65);
    diffuseColor.rgb = baseC;
    diffuseColor.a = clamp(alpha, 0.0, 0.94);
  ` : species === 'discus' ? /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 110.0), 6.0);
    vec3 c = mix(vec3(0.74, 0.22, 0.14), vec3(0.10, 0.84, 0.96), smoothstep(0.18, 0.85, vUv.y));
    c = mix(c, vec3(0.92, 0.98, 1.0), rays * 0.28);
    float alpha = mix(0.90, 0.36, smoothstep(0.25, 1.0, vUv.y)) + rays * 0.16;
    diffuseColor.rgb = c;
    diffuseColor.a = clamp(alpha, 0.0, 0.95);
  ` : species === 'flameangel' ? /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 105.0), 6.0);
    vec3 c = mix(vec3(1.0, 0.26, 0.04), vec3(0.06, 0.30, 1.0), smoothstep(0.55, 0.95, vUv.y));
    c = mix(c, vec3(0.35, 0.72, 1.0), rays * 0.22);
    diffuseColor.rgb = c;
    diffuseColor.a = clamp(mix(0.90, 0.44, smoothstep(0.25, 1.0, vUv.y)) + rays * 0.14, 0.0, 0.95);
  ` : species === 'goldfish' ? /* glsl */ `
    // Gossamer flowing tangerine-to-pearl veil fins
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 125.0), 5.0);
    vec3 baseC = mix(vec3(1.0, 0.42, 0.04), vec3(1.0, 0.92, 0.78), smoothstep(0.10, 0.88, vUv.y));
    baseC = mix(baseC, vec3(1.0, 0.98, 0.92), rays * 0.35);
    float alpha = mix(0.84, 0.24, smoothstep(0.12, 1.0, vUv.y)) + rays * 0.16;
    alpha *= (1.0 - smoothstep(0.86, 1.0, vUv.y) * 0.58);
    diffuseColor.rgb = baseC;
    diffuseColor.a = clamp(alpha, 0.0, 0.92);
  ` : species === 'goldfish_calico' ? /* glsl */ `
    // Silky pearl-white gossamer veil fins with soft orange base tint
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 125.0), 5.0);
    vec3 baseC = mix(vec3(1.0, 0.44, 0.14), vec3(0.98, 0.97, 0.96), smoothstep(0.05, 0.55, vUv.y));
    baseC = mix(baseC, vec3(1.0, 1.0, 1.0), rays * 0.34);
    float alpha = mix(0.82, 0.24, smoothstep(0.12, 1.0, vUv.y)) + rays * 0.16;
    alpha *= (1.0 - smoothstep(0.86, 1.0, vUv.y) * 0.58);
    diffuseColor.rgb = baseC;
    diffuseColor.a = clamp(alpha, 0.0, 0.90);
  ` : species === 'bluetang' ? /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 110.0), 6.0);
    if (vPart > 1.5 && vPart < 2.5) {
      float border = smoothstep(0.36, 0.48, abs(vUv.x - 0.5));
      vec3 c = mix(vec3(1.0, 0.88, 0.05), vec3(0.02, 0.025, 0.04), border);
      c = mix(c, vec3(1.0, 0.96, 0.55), rays * 0.22 * (1.0 - border));
      diffuseColor.rgb = c;
      diffuseColor.a = mix(0.92, 0.58, smoothstep(0.5, 1.0, vUv.y)) + rays * 0.12;
    } else if (vPart > 2.5) {
      vec3 c = mix(vec3(0.08, 0.30, 0.78), vec3(1.0, 0.88, 0.12), smoothstep(0.45, 0.9, vUv.y));
      diffuseColor.rgb = c;
      diffuseColor.a = mix(0.76, 0.26, smoothstep(0.2, 1.0, vUv.y)) + rays * 0.15;
    } else {
      vec3 c = mix(vec3(0.025, 0.20, 0.90), vec3(0.015, 0.02, 0.04), smoothstep(0.62, 0.95, vUv.y));
      diffuseColor.rgb = c;
      diffuseColor.a = mix(0.90, 0.52, smoothstep(0.4, 1.0, vUv.y)) + rays * 0.12;
    }
  ` : /* glsl */ `
    float rays = pow(0.5 + 0.5 * cos(vUv.x * 105.0), 6.0);
    vec3 c = mix(vec3(1.0, 0.86, 0.06), vec3(1.0, 0.95, 0.45), smoothstep(0.15, 0.95, vUv.y));
    c = mix(c, vec3(1.0, 0.98, 0.75), rays * 0.25);
    diffuseColor.rgb = c;
    diffuseColor.a = clamp(mix(0.88, 0.36, smoothstep(0.25, 1.0, vUv.y)) + rays * 0.16, 0.0, 0.95);
  `;

  const swimSpd = (species === 'angel' || species === 'angel_koi' || species === 'discus') ? '2.7' : '4.5';
  const swimAmp = (species === 'angel' || species === 'angel_koi') ? '0.075' : '0.065';

  mat.onBeforeCompile = (shader) => {
    waterLitShader(shader, {
      // Subsurface tissue transmission so thin flanks and translucent fins glow naturally from behind
      perLight: `
        float backEnter = max(0.0, -dot(geometryNormal, directLight.direction));
        float thin = vPart > 0.5 ? 0.58 : 0.22;
        reflectedLight.directDiffuse += lit.color * material.diffuseColor * backEnter * thin * RECIPROCAL_PI;
      `,
    });
    shader.uniforms.uSwimTime = waterTime;
    shader.uniforms.uPhase = phaseUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFlex;\nattribute float aPart;\nvarying vec2 vUv;\nvarying float vPart;\nvarying vec3 vLocal;\nuniform float uSwimTime;\nuniform float uPhase;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vUv = uv;
         vPart = aPart;
         vLocal = position;
         float speed = ${swimSpd};
         float amp = ${swimAmp};
         float wave = sin(uSwimTime * speed + uPhase - position.x * 5.8);
         if (aPart > 2.5) {
           transformed.z += sin(uSwimTime * (speed * 1.4) + uPhase) * 0.07 * uv.y;
         } else {
           transformed.z += wave * amp * aFlex;
         }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vUv;\nvarying float vPart;\nvarying vec3 vLocal;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         if (vPart < 0.5) {
           ${bodyGLSL}
         } else {
           ${finGLSL}
         }`,
      );
  };
  return mat;
}

// 1. Freshwater Angelfish (Pterophyllum scalare)
function buildAngelfishGeo() {
  const stations = [
    [0.00,  0.02, -0.02, 0.004],
    [0.05,  0.07, -0.06, 0.024],
    [0.14,  0.17, -0.14, 0.048],
    [0.26,  0.30, -0.27, 0.072],
    [0.42,  0.43, -0.40, 0.082],
    [0.58,  0.46, -0.44, 0.074],
    [0.74,  0.34, -0.32, 0.052],
    [0.88,  0.14, -0.13, 0.026],
    [0.96,  0.08, -0.075, 0.015],
    [1.00,  0.06, -0.06, 0.008],
  ];
  return buildAnatomicalFish({
    length: 0.88,
    stations,
    eye: { x: 0.285, y: 0.055, r: 0.052 },
    fins: [
      {
        rays: 18, steps: 12, part: 1, flexBase: 0.25, flexTip: 1.5,
        hinge: (t) => [0.06 - t * 0.42, 0.43 - t * 0.30, 0],
        mid:   (t) => [-0.14 - t * 0.42, 0.88 - t * 0.48, 0],
        tip:   (t) => [-0.48 - t * 0.22 - Math.pow(1 - t, 2) * 0.30, 1.28 * Math.pow(1 - t * 0.72, 1.15) + 0.14, 0],
      },
      {
        rays: 18, steps: 12, part: 1, flexBase: 0.25, flexTip: 1.5,
        hinge: (t) => [0.04 - t * 0.40, -0.40 + t * 0.28, 0],
        mid:   (t) => [-0.16 - t * 0.40, -0.84 + t * 0.45, 0],
        tip:   (t) => [-0.48 - t * 0.20 - Math.pow(1 - t, 2) * 0.28, -(1.24 * Math.pow(1 - t * 0.72, 1.15) + 0.12), 0],
      },
      {
        rays: 16, steps: 10, part: 2, flexBase: 0.88, flexTip: 1.65,
        hinge: (t) => [-0.43, (t - 0.5) * 0.14, 0],
        mid:   (t) => [-0.60, (t - 0.5) * 0.30, 0],
        tip:   (t) => {
          const edge = Math.abs(t - 0.5) * 2;
          return [-0.74 - Math.pow(edge, 1.8) * 0.24, (t - 0.5) * 0.54, 0];
        },
      },
      {
        rays: 4, steps: 10, part: 1, flexBase: 0.18, flexTip: 1.3,
        hinge: (t) => [0.16 - t * 0.04, -0.26 - t * 0.04, 0.015 * (t - 0.5)],
        mid:   (t) => [0.06 - t * 0.05, -0.66, 0.02 * (t - 0.5)],
        tip:   (t) => [-0.18 - t * 0.05, -1.08 + t * 0.16, 0.01 * (t - 0.5)],
      },
      // Translucent rowing pectoral fins
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.08, flexTip: 0.55,
        hinge: (t) => [0.12 - t * 0.03, -0.06 - t * 0.05, 0.068],
        tip:   (t) => [-0.06 - t * 0.03, -0.10 - t * 0.10, 0.16],
      },
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.08, flexTip: 0.55,
        hinge: (t) => [0.12 - t * 0.03, -0.06 - t * 0.05, -0.068],
        tip:   (t) => [-0.06 - t * 0.03, -0.10 - t * 0.10, -0.16],
      },
    ],
  });
}

// 2. Royal Turquoise Discus (Symphysodon)
function buildDiscusGeo() {
  const stations = [
    [0.00,  0.02, -0.02, 0.005],
    [0.06,  0.14, -0.12, 0.032],
    [0.16,  0.30, -0.27, 0.062],
    [0.32,  0.44, -0.41, 0.086],
    [0.50,  0.49, -0.47, 0.094],
    [0.68,  0.44, -0.42, 0.078],
    [0.82,  0.30, -0.28, 0.048],
    [0.93,  0.13, -0.12, 0.022],
    [1.00,  0.08, -0.08, 0.010],
  ];
  return buildAnatomicalFish({
    length: 1.02,
    stations,
    eye: { x: 0.30, y: 0.06, r: 0.056 },
    fins: [
      // Continuous rounded halo dorsal fin
      {
        rays: 20, steps: 8, part: 1, flexBase: 0.20, flexTip: 0.95,
        hinge: (t) => [0.24 - t * 0.68, 0.44 * Math.sin((0.18 + t * 0.72) * Math.PI) + 0.04, 0],
        tip:   (t) => [0.14 - t * 0.74, 0.62 * Math.sin((0.14 + t * 0.76) * Math.PI) + 0.06, 0],
      },
      // Matching rounded halo anal fin
      {
        rays: 20, steps: 8, part: 1, flexBase: 0.20, flexTip: 0.95,
        hinge: (t) => [0.18 - t * 0.62, -(0.42 * Math.sin((0.18 + t * 0.72) * Math.PI) + 0.04), 0],
        tip:   (t) => [0.08 - t * 0.68, -(0.60 * Math.sin((0.14 + t * 0.76) * Math.PI) + 0.06), 0],
      },
      // Fan-shaped translucent caudal tail
      {
        rays: 16, steps: 8, part: 2, flexBase: 0.85, flexTip: 1.45,
        hinge: (t) => [-0.49, (t - 0.5) * 0.16, 0],
        tip:   (t) => [-0.75 + Math.pow((t - 0.5) * 2, 2) * 0.04, (t - 0.5) * 0.44, 0],
      },
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.08, flexTip: 0.55,
        hinge: (t) => [0.16 - t * 0.03, -0.08 - t * 0.05, 0.082],
        tip:   (t) => [-0.04 - t * 0.03, -0.14 - t * 0.10, 0.18],
      },
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.08, flexTip: 0.55,
        hinge: (t) => [0.16 - t * 0.03, -0.08 - t * 0.05, -0.082],
        tip:   (t) => [-0.04 - t * 0.03, -0.14 - t * 0.10, -0.18],
      },
    ],
  });
}

// 3. Flame Reef Angelfish (Centropyge loricula)
function buildFlameAngelGeo() {
  const stations = [
    [0.00,  0.01, -0.01, 0.005],
    [0.08,  0.11, -0.09, 0.034],
    [0.20,  0.22, -0.19, 0.062],
    [0.40,  0.30, -0.27, 0.082],
    [0.62,  0.28, -0.26, 0.072],
    [0.80,  0.18, -0.16, 0.042],
    [0.93,  0.09, -0.08, 0.020],
    [1.00,  0.065, -0.065, 0.010],
  ];
  return buildAnatomicalFish({
    length: 0.84,
    stations,
    eye: { x: 0.25, y: 0.055, r: 0.048 },
    fins: [
      {
        rays: 18, steps: 8, part: 1, flexBase: 0.20, flexTip: 1.0,
        hinge: (t) => [0.16 - t * 0.52, 0.25 + Math.sin(t * Math.PI) * 0.05 - t * 0.08, 0],
        tip:   (t) => [0.02 - t * 0.62, 0.42 + Math.sin(t * Math.PI) * 0.08 - t * 0.08, 0],
      },
      {
        rays: 16, steps: 8, part: 1, flexBase: 0.20, flexTip: 1.0,
        hinge: (t) => [0.06 - t * 0.42, -0.24 + t * 0.08, 0],
        tip:   (t) => [-0.08 - t * 0.52, -0.40 + t * 0.08, 0],
      },
      {
        rays: 14, steps: 8, part: 2, flexBase: 0.85, flexTip: 1.45,
        hinge: (t) => [-0.41, (t - 0.5) * 0.13, 0],
        tip:   (t) => [-0.62 + Math.pow((t - 0.5) * 2, 2) * 0.05, (t - 0.5) * 0.34, 0],
      },
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.1, flexTip: 0.55,
        hinge: (t) => [0.10 - t * 0.03, -0.05 - t * 0.04, 0.072],
        tip:   (t) => [-0.08 - t * 0.03, -0.08 - t * 0.10, 0.17],
      },
      {
        rays: 7, steps: 5, part: 3, flexBase: 0.1, flexTip: 0.55,
        hinge: (t) => [0.10 - t * 0.03, -0.05 - t * 0.04, -0.072],
        tip:   (t) => [-0.08 - t * 0.03, -0.08 - t * 0.10, -0.17],
      },
    ],
  });
}

// 4. Regal Blue Tang (Paracanthurus hepatus)
function buildBlueTangGeo() {
  const stations = [
    [0.00,  0.01, -0.01, 0.006],
    [0.06,  0.11, -0.09, 0.042],
    [0.16,  0.22, -0.17, 0.082],
    [0.32,  0.30, -0.25, 0.118],
    [0.50,  0.32, -0.28, 0.125],
    [0.68,  0.28, -0.24, 0.102],
    [0.84,  0.16, -0.14, 0.056],
    [0.94,  0.075, -0.07, 0.026],
    [1.00,  0.06, -0.06, 0.014],
  ];
  return buildAnatomicalFish({
    length: 1.18,
    stations,
    eye: { x: 0.41, y: 0.06, r: 0.046 },
    fins: [
      {
        rays: 18, steps: 8, part: 1, flexBase: 0.25, flexTip: 0.95,
        hinge: (t) => [0.26 - t * 0.76, 0.25 + Math.sin(t * Math.PI) * 0.07 - t * 0.12, 0],
        mid:   (t) => [0.16 - t * 0.80, 0.36 + Math.sin(t * Math.PI) * 0.08 - t * 0.10, 0],
        tip:   (t) => [0.04 - t * 0.78, 0.42 + Math.sin(t * Math.PI) * 0.09 - t * 0.10, 0],
      },
      {
        rays: 16, steps: 8, part: 1, flexBase: 0.25, flexTip: 0.95,
        hinge: (t) => [0.12 - t * 0.62, -0.25 + t * 0.12, 0],
        mid:   (t) => [0.02 - t * 0.64, -0.34 + t * 0.11, 0],
        tip:   (t) => [-0.08 - t * 0.62, -0.40 + t * 0.12, 0],
      },
      {
        rays: 18, steps: 10, part: 2, flexBase: 0.85, flexTip: 1.55,
        hinge: (t) => [-0.57, (t - 0.5) * 0.13, 0],
        mid:   (t) => [-0.74, (t - 0.5) * 0.30, 0],
        tip:   (t) => {
          const edge = Math.abs(t - 0.5) * 2;
          return [-0.88 - Math.pow(edge, 1.7) * 0.14, (t - 0.5) * 0.52, 0];
        },
      },
      {
        rays: 8, steps: 6, part: 3, flexBase: 0.1, flexTip: 0.6,
        hinge: (t) => [0.18 - t * 0.04, -0.05 - t * 0.06, 0.105],
        tip:   (t) => [-0.08 - t * 0.04, -0.08 - t * 0.14, 0.24],
      },
      {
        rays: 8, steps: 6, part: 3, flexBase: 0.1, flexTip: 0.6,
        hinge: (t) => [0.18 - t * 0.04, -0.05 - t * 0.06, -0.105],
        tip:   (t) => [-0.08 - t * 0.04, -0.08 - t * 0.14, -0.24],
      },
    ],
  });
}

// 5. Yellow Tang (Zebrasoma flavescens)
function buildYellowTangGeo() {
  const stations = [
    [0.00,  0.00, -0.02, 0.005],
    [0.07,  0.06, -0.06, 0.024],
    [0.16,  0.14, -0.12, 0.046],
    [0.28,  0.29, -0.24, 0.076],
    [0.46,  0.39, -0.35, 0.095],
    [0.64,  0.36, -0.33, 0.084],
    [0.80,  0.22, -0.20, 0.048],
    [0.92,  0.08, -0.075, 0.022],
    [1.00,  0.055, -0.055, 0.012],
  ];
  return buildAnatomicalFish({
    length: 0.98,
    stations,
    eye: { x: 0.28, y: 0.085, r: 0.044 },
    fins: [
      {
        rays: 18, steps: 9, part: 1, flexBase: 0.25, flexTip: 1.05,
        hinge: (t) => [0.16 - t * 0.56, 0.32 + Math.sin(t * Math.PI) * 0.08 - t * 0.16, 0],
        mid:   (t) => [0.06 - t * 0.58, 0.48 + Math.sin(t * Math.PI) * 0.10 - t * 0.16, 0],
        tip:   (t) => [-0.06 - t * 0.56, 0.58 + Math.sin(t * Math.PI) * 0.11 - t * 0.18, 0],
      },
      {
        rays: 16, steps: 9, part: 1, flexBase: 0.25, flexTip: 1.05,
        hinge: (t) => [0.08 - t * 0.48, -0.29 - Math.sin(t * Math.PI) * 0.06 + t * 0.16, 0],
        mid:   (t) => [-0.02 - t * 0.50, -0.44 - Math.sin(t * Math.PI) * 0.08 + t * 0.16, 0],
        tip:   (t) => [-0.12 - t * 0.48, -0.53 - Math.sin(t * Math.PI) * 0.08 + t * 0.18, 0],
      },
      {
        rays: 16, steps: 9, part: 2, flexBase: 0.85, flexTip: 1.5,
        hinge: (t) => [-0.47, (t - 0.5) * 0.11, 0],
        mid:   (t) => [-0.62, (t - 0.5) * 0.24, 0],
        tip:   (t) => [-0.76 - Math.abs(t - 0.5) * 0.12, (t - 0.5) * 0.42, 0],
      },
      {
        rays: 8, steps: 6, part: 3, flexBase: 0.1, flexTip: 0.6,
        hinge: (t) => [0.10 - t * 0.03, -0.05 - t * 0.05, 0.085],
        tip:   (t) => [-0.10 - t * 0.03, -0.08 - t * 0.12, 0.20],
      },
      {
        rays: 8, steps: 6, part: 3, flexBase: 0.1, flexTip: 0.6,
        hinge: (t) => [0.10 - t * 0.03, -0.05 - t * 0.05, -0.085],
        tip:   (t) => [-0.10 - t * 0.03, -0.08 - t * 0.12, -0.20],
      },
    ],
  });
}

function buildGoldfishGeo() {
  // Plump Fancy Fantail / Ryukin Goldfish with high dorsal sail and twin flowing veil caudal lobes
  return buildAnatomicalFish({
    length: 1.02,
    eye: { x: 0.355, y: 0.065, r: 0.056 },
    stations: [
      [0.00,  0.01, -0.02, 0.018],
      [0.08,  0.11, -0.09, 0.085],
      [0.20,  0.22, -0.18, 0.145],
      [0.36,  0.30, -0.26, 0.180],
      [0.54,  0.31, -0.27, 0.172],
      [0.72,  0.22, -0.19, 0.120],
      [0.86,  0.11, -0.09, 0.062],
      [1.00,  0.05, -0.05, 0.024],
    ],
    fins: [
      // High flowing dorsal sail
      {
        part: 1, rays: 26, steps: 10, flexBase: 0.20, flexTip: 0.85,
        hinge: (t) => [0.16 - t * 0.44, 0.29 - t * 0.11, 0],
        mid:   (t) => [0.04 - t * 0.56, 0.48 + Math.sin(t * Math.PI) * 0.12 - t * 0.16, 0],
        tip:   (t) => [-0.14 - t * 0.52, 0.62 * Math.sin(t * Math.PI * 0.82 + 0.18) + 0.12, 0],
      },
      // Twin parted gossamer fantail caudal lobes (left & right)
      ...[1, -1].map((side) => ({
        part: 2, rays: 26, steps: 12, flexBase: 0.72, flexTip: 1.55,
        hinge: (t) => [-0.49, 0.06 - t * 0.12, side * 0.014],
        mid:   (t) => [-0.74, 0.24 - t * 0.48, side * (0.08 + 0.05 * Math.sin(t * Math.PI))],
        tip:   (t) => {
          const lobe = Math.abs(t - 0.5) * 2.0; // forked veil notch in center, sweeping tips
          const reach = 0.46 + 0.16 * lobe;
          const spread = (0.5 - t) * 0.92;
          return [-0.50 - reach, spread, side * (0.14 + 0.07 * lobe)];
        },
      })),
      // Flowing anal veil fin
      {
        part: 1, rays: 16, steps: 8, flexBase: 0.52, flexTip: 1.05,
        hinge: (t) => [-0.18 - t * 0.22, -0.21 + t * 0.09, 0],
        mid:   (t) => [-0.28 - t * 0.26, -0.35 + t * 0.06, 0],
        tip:   (t) => [-0.44 - t * 0.22, -0.44 + t * 0.14, 0],
      },
      // Paired flowing pelvic & pectoral fins
      ...[1, -1].flatMap((side) => [
        {
          part: 3, rays: 12, steps: 8, flexBase: 0.18, flexTip: 0.68,
          hinge: (t) => [0.22 - t * 0.06, -0.10 - t * 0.05, side * 0.145],
          mid:   (t) => [0.06 - t * 0.10, -0.18 - t * 0.06, side * 0.24],
          tip:   (t) => [-0.14 - t * 0.12, -0.25 - t * 0.06, side * (0.28 + 0.04 * Math.sin(t * Math.PI))],
        },
        {
          part: 1, rays: 10, steps: 7, flexBase: 0.30, flexTip: 0.78,
          hinge: (t) => [0.04 - t * 0.10, -0.25, side * 0.06],
          mid:   (t) => [-0.06 - t * 0.12, -0.36, side * 0.12],
          tip:   (t) => [-0.22 - t * 0.12, -0.45, side * 0.14],
        },
      ]),
    ],
  });
}

export function createExtraFish(scene, { ground }) {
  const freshAngelsGroup = new THREE.Group();
  const freshDiscusGroup = new THREE.Group();
  const freshKoiGroup = new THREE.Group();
  const freshGoldfishGroup = new THREE.Group();
  const saltGroup = new THREE.Group();

  freshAngelsGroup.visible = true;
  freshDiscusGroup.visible = false;
  freshKoiGroup.visible = false;
  freshGoldfishGroup.visible = false;
  saltGroup.visible = false;

  scene.add(freshAngelsGroup, freshDiscusGroup, freshKoiGroup, freshGoldfishGroup, saltGroup);

  const angelGeo = buildAngelfishGeo();
  const discusGeo = buildDiscusGeo();
  const goldfishGeo = buildGoldfishGeo();
  const flameGeo = buildFlameAngelGeo();
  const blueTangGeo = buildBlueTangGeo();
  const yellowTangGeo = buildYellowTangGeo();

  const swimmers = [];
  let currentBiome = 'freshwater';
  let currentFreshHero = 'angels'; // 'angels' | 'discus' | 'koi' | 'goldfish' | 'none'
  let showShowcase = true;

  const SPECIES_LABEL = {
    angel: 'Silver Angelfish',
    angel_koi: 'Koi Angelfish',
    discus: 'Turquoise Discus',
    goldfish: 'Fancy Goldfish',
    goldfish_calico: 'Sarasa Goldfish',
    bluetang: 'Regal Blue Tang',
    yellowtang: 'Yellow Tang',
    flameangel: 'Flame Angelfish',
  };

  function addSwimmer(parent, geo, species, cfg) {
    const mesh = new THREE.Mesh(geo, makeSpeciesMaterial(species, rand(0, 6.28)));
    mesh.scale.setScalar(cfg.scale);
    mesh.castShadow = false;
    parent.add(mesh);
    const pos = new THREE.Vector3(cfg.x, cfg.y, cfg.z);
    mesh.position.copy(pos);
    swimmers.push({
      mesh,
      group: parent,
      species,
      label: SPECIES_LABEL[species] || 'Fish',
      pos,
      vel: new THREE.Vector3(cfg.vx || 0.35, 0, 0),
      target: new THREE.Vector3(cfg.x + 2.2, cfg.y, cfg.z),
      speed: cfg.speed,
      turnRate: cfg.turnRate,
      bounds: cfg.bounds,
      yaw: cfg.yaw || 0,
      pitch: 0,
      wait: rand(0.8, 3.0),
      bob: rand(0, 6.28),
      bobAmp: cfg.bobAmp || 0.05,
    });
  }

  // Freshwater preset 1: 3 pure Classic Silver-Striped Altum Angelfish
  addSwimmer(freshAngelsGroup, angelGeo, 'angel', {
    x: -3.2, y: 3.1, z: -0.2, scale: 1.06, speed: 0.45, turnRate: 1.45, yaw: 0.15,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 2.0, yMax: 5.0, zMin: -2.4, zMax: 1.4 }, bobAmp: 0.06,
  });
  addSwimmer(freshAngelsGroup, angelGeo, 'angel', {
    x: 3.1, y: 3.8, z: -1.0, scale: 0.92, speed: 0.42, turnRate: 1.35, yaw: Math.PI - 0.18,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 2.1, yMax: 5.2, zMin: -2.4, zMax: 1.4 }, bobAmp: 0.05,
  });
  addSwimmer(freshAngelsGroup, angelGeo, 'angel', {
    x: -0.5, y: 2.6, z: 0.5, scale: 0.84, speed: 0.44, turnRate: 1.4, yaw: 0.35,
    bounds: { xMin: -5.0, xMax: 5.0, yMin: 1.9, yMax: 4.8, zMin: -2.0, zMax: 1.5 }, bobAmp: 0.05,
  });

  // Freshwater preset 2: Royal Turquoise Discus pair
  addSwimmer(freshDiscusGroup, discusGeo, 'discus', {
    x: -2.8, y: 3.3, z: 0.1, scale: 1.15, speed: 0.42, turnRate: 1.4, yaw: 0.1,
    bounds: { xMin: -5.2, xMax: 5.2, yMin: 2.0, yMax: 5.0, zMin: -2.2, zMax: 1.5 }, bobAmp: 0.05,
  });
  addSwimmer(freshDiscusGroup, discusGeo, 'discus', {
    x: 2.6, y: 3.0, z: -0.7, scale: 1.04, speed: 0.40, turnRate: 1.35, yaw: Math.PI - 0.15,
    bounds: { xMin: -5.2, xMax: 5.2, yMin: 2.0, yMax: 5.0, zMin: -2.2, zMax: 1.5 }, bobAmp: 0.05,
  });

  // Freshwater preset 3: 3 vivid Sunset Gold & Calico Koi Angelfish
  addSwimmer(freshKoiGroup, angelGeo, 'angel_koi', {
    x: -3.0, y: 3.2, z: 0.0, scale: 1.08, speed: 0.45, turnRate: 1.45, yaw: 0.2,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 2.0, yMax: 5.0, zMin: -2.4, zMax: 1.4 }, bobAmp: 0.06,
  });
  addSwimmer(freshKoiGroup, angelGeo, 'angel_koi', {
    x: 2.8, y: 3.6, z: -0.8, scale: 0.94, speed: 0.42, turnRate: 1.4, yaw: Math.PI - 0.2,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 2.1, yMax: 5.2, zMin: -2.4, zMax: 1.4 }, bobAmp: 0.05,
  });
  addSwimmer(freshKoiGroup, angelGeo, 'angel_koi', {
    x: 0.2, y: 2.6, z: 0.4, scale: 0.88, speed: 0.43, turnRate: 1.4, yaw: 0.1,
    bounds: { xMin: -5.0, xMax: 5.0, yMin: 1.9, yMax: 4.8, zMin: -2.0, zMax: 1.5 }, bobAmp: 0.05,
  });

  // Freshwater preset 4: Two Fancy Fantail Goldfish (Metallic Gold + Sarasa Red & White)
  addSwimmer(freshGoldfishGroup, goldfishGeo, 'goldfish', {
    x: -2.6, y: 3.1, z: 0.2, scale: 1.24, speed: 0.44, turnRate: 1.5, yaw: 0.15,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 1.9, yMax: 5.0, zMin: -2.2, zMax: 1.6 }, bobAmp: 0.06,
  });
  addSwimmer(freshGoldfishGroup, goldfishGeo, 'goldfish_calico', {
    x: 2.7, y: 3.4, z: -0.6, scale: 1.18, speed: 0.42, turnRate: 1.45, yaw: Math.PI - 0.18,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 1.9, yMax: 5.0, zMin: -2.2, zMax: 1.6 }, bobAmp: 0.055,
  });

  // Saltwater Reef: Regal Blue Tang, Yellow Tang & Flame Reef Angelfish (plus untouched Clownfish!)
  addSwimmer(saltGroup, blueTangGeo, 'bluetang', {
    x: -2.0, y: 3.8, z: -0.4, scale: 1.12, speed: 1.02, turnRate: 2.4, yaw: 0.1,
    bounds: { xMin: -6.4, xMax: 6.4, yMin: 1.8, yMax: 6.2, zMin: -2.8, zMax: 1.6 }, bobAmp: 0.04,
  });
  addSwimmer(saltGroup, yellowTangGeo, 'yellowtang', {
    x: 2.8, y: 2.7, z: 0.3, scale: 1.04, speed: 0.86, turnRate: 2.3, yaw: Math.PI,
    bounds: { xMin: -6.0, xMax: 6.0, yMin: 1.6, yMax: 5.5, zMin: -2.5, zMax: 1.6 }, bobAmp: 0.05,
  });
  addSwimmer(saltGroup, flameGeo, 'flameangel', {
    x: 0.6, y: 2.2, z: 0.8, scale: 0.96, speed: 0.72, turnRate: 2.2, yaw: Math.PI - 0.25,
    bounds: { xMin: -5.4, xMax: 5.4, yMin: 1.5, yMax: 4.4, zMin: -2.2, zMax: 1.8 }, bobAmp: 0.045,
  });

  function syncVisibility() {
    const salt = currentBiome === 'saltwater';
    freshAngelsGroup.visible = showShowcase && !salt && currentFreshHero === 'angels';
    freshDiscusGroup.visible = showShowcase && !salt && currentFreshHero === 'discus';
    freshKoiGroup.visible = showShowcase && !salt && currentFreshHero === 'koi';
    freshGoldfishGroup.visible = showShowcase && !salt && currentFreshHero === 'goldfish';
    saltGroup.visible = showShowcase && salt;
  }

  const desired = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const rollAxis = new THREE.Vector3(0, 0, 1);

  function wrapPI(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function update(dt) {
    for (const s of swimmers) {
      if (!s.group.visible) continue;
      s.wait -= dt;
      s.bob += dt * 1.3;
      const dist = s.pos.distanceTo(s.target);
      if (dist < 0.7 || s.wait <= 0) {
        const b = s.bounds;
        const tx = rand(b.xMin, b.xMax);
        const tz = rand(b.zMin, b.zMax);
        const floor = ground(tx, tz) + 1.0;
        s.target.set(tx, clamp(rand(b.yMin, b.yMax), floor, b.yMax), tz);
        s.wait = rand(4.0, 9.0);
      }

      desired.subVectors(s.target, s.pos);
      const d = desired.length();
      if (d > 0.01) {
        const wantSpeed = s.speed * clamp(d / 1.8, 0.22, 1.0);
        desired.multiplyScalar(wantSpeed / d);
        s.vel.lerp(desired, Math.min(1, dt * 1.6));
      }
      s.pos.addScaledVector(s.vel, dt);
      const minFloor = ground(s.pos.x, s.pos.z) + 0.85;
      if (s.pos.y < minFloor) { s.pos.y = minFloor; s.vel.y = Math.max(0, s.vel.y); }

      const spd = s.vel.length();
      if (spd > 0.04) {
        const wantYaw = Math.atan2(-s.vel.z, s.vel.x);
        const diff = wrapPI(wantYaw - s.yaw);
        s.yaw = wrapPI(s.yaw + clamp(diff, -s.turnRate * dt, s.turnRate * dt));
        const wantPitch = clamp(s.vel.y / spd, -0.38, 0.38) * 0.45;
        s.pitch += (wantPitch - s.pitch) * Math.min(1, dt * 3.2);
      }

      qYaw.setFromAxisAngle(up, s.yaw);
      qPitch.setFromAxisAngle(rollAxis, s.pitch);
      s.mesh.quaternion.copy(qYaw).multiply(qPitch);
      s.mesh.position.set(s.pos.x, s.pos.y + Math.sin(s.bob) * s.bobAmp, s.pos.z);
    }
  }

  return {
    setBiome(biome) {
      currentBiome = biome === 'saltwater' ? 'saltwater' : 'freshwater';
      syncVisibility();
    },
    setFreshStyle(style) {
      currentFreshHero = ['angels', 'discus', 'koi', 'goldfish', 'none'].includes(style) ? style : 'angels';
      syncVisibility();
    },
    setShowcase(on) {
      showShowcase = !!on;
      syncVisibility();
    },
    swimmers,
    update,
    dispose() {
      angelGeo.dispose();
      discusGeo.dispose();
      goldfishGeo.dispose();
      flameGeo.dispose();
      blueTangGeo.dispose();
      yellowTangGeo.dispose();
      for (const s of swimmers) s.mesh.material.dispose();
      scene.remove(freshAngelsGroup, freshDiscusGroup, freshKoiGroup, freshGoldfishGroup, saltGroup);
    },
  };
}
