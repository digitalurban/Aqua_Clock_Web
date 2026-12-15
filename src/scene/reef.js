import * as THREE from 'three';
import { waterLitShader, waterTime } from './riverscape/water.js';

/*
 * Naturalistic, photorealistic 3D Saltwater Coral Reef for Aqua Clock.
 *
 * Built with the same visual discipline as the planted freshwater tank:
 *  - Lush, swaying left/right kelp, seagrass & red macro-algae framing a clean U-shaped clock valley
 *  - Sculpted live-rock reef bommies reusing the scene's Poly Haven PBR rock material
 *  - Natural, earthy coral palettes (terracotta, dusty rose, sage, ochre, bone-ivory tips)
 *    with procedural porous polyp bump/roughness textures — never flat plastic tubes
 *  - Delicate swaying Gorgonian sea fans and a velvety Bubble-Tip Anemone by the clownfish patch
 *  - Subtle, refined actinic fluorescence on coral tips only under dusk/night blue moonlight
 */

export function createReef(scene, { ground, rockMaterial }) {
  const group = new THREE.Group();
  group.name = 'Saltwater coral reef';
  group.visible = false;
  scene.add(group);

  const actinicUniform = { value: 0 };

  let seed = 48271;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const range = (a, b) => a + rand() * (b - a);

  // Procedural porous corallite / polyp bump & micro-color texture so stony corals look real
  function makePorousTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(256, 256);
    let s = 7331;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        // Organic stippled corallite pores
        const w1 = Math.sin(x * 0.42 + Math.sin(y * 0.21) * 2.2) * Math.cos(y * 0.42 + Math.cos(x * 0.19) * 2.2);
        const pore = r() < 0.14 ? -45 : (r() - 0.5) * 32;
        const v = Math.max(40, Math.min(245, 178 + w1 * 28 + pore));
        img.data[i] = v;
        img.data[i + 1] = v * 0.98;
        img.data[i + 2] = v * 0.95;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const porousTex = makePorousTexture();

  function coralMaterial(glowHex, roughness = 0.86) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: porousTex,
      bumpMap: porousTex,
      bumpScale: 0.045,
      roughness,
      metalness: 0.02,
      vertexColors: true,
    });
    const glowColor = new THREE.Color(glowHex);
    mat.customProgramCacheKey = () => `reef-stony-${glowHex}`;
    mat.onBeforeCompile = (shader) => {
      waterLitShader(shader);
      shader.uniforms.uActinic = actinicUniform;
      shader.uniforms.uGlowColor = { value: glowColor };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTip;\nvarying float vTip;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTip = aTip;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uActinic;\nuniform vec3 uGlowColor;\nvarying float vTip;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           // Naturalistic in daylight; tasteful actinic fluorescence on growth tips at dusk/night
           totalEmissiveRadiance += uGlowColor * vTip * (0.03 + uActinic * 0.52);`,
        );
    };
    return mat;
  }

  // 1. Sculpted live-rock reef bommies (reusing authentic Poly Haven PBR rockMaterial)
  if (rockMaterial) {
    const bommies = [
      { x: -6.3, z: -1.8, rx: 1.9, ry: 2.3, rz: 1.4, lean: 0.12 },
      { x: -7.9, z: -0.6, rx: 1.5, ry: 1.6, rz: 1.3, lean: -0.08 },
      { x: 6.4, z: -1.9, rx: 2.1, ry: 2.5, rz: 1.5, lean: -0.14 },
      { x: 8.1, z: -0.5, rx: 1.6, ry: 1.7, rz: 1.3, lean: 0.1 },
      { x: -4.2, z: -2.8, rx: 1.4, ry: 1.2, rz: 1.1, lean: 0.08 },
      { x: 4.1, z: -2.9, rx: 1.5, ry: 1.35, rz: 1.1, lean: -0.1 },
    ];
    for (const b of bommies) {
      // Indexed SphereGeometry ensures smooth vertex normals (IcosahedronGeometry is non-indexed / flat-faceted)
      const geo = new THREE.SphereGeometry(1, 32, 24);
      const p = geo.attributes.position;
      const uv = geo.attributes.uv;
      const cols = new Float32Array(p.count * 3);
      const cBase = new THREE.Color('#78726c');
      const cCoral = new THREE.Color('#8c6c7a'); // dusty coralline algae crust on upper shoulders
      const c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const n = 0.14 * Math.sin(vx * 3.4 + b.x) * Math.cos(vy * 3.8 + vz * 2.9)
                + 0.06 * Math.sin(vx * 7.2 - vz * 6.5 + vy * 3.0);
        const d = 1 + n;
        const yS = vy < 0 ? vy * 0.62 : vy;
        p.setXYZ(i, vx * b.rx * d, yS * b.ry * d, vz * b.rz * d);
        uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 2.0);
        const crust = Math.max(0, Math.min(1, vy * 0.78 + n * 1.8));
        c.copy(cBase).lerp(cCoral, crust * 0.52);
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, rockMaterial);
      m.position.set(b.x, ground(b.x, b.z) + b.ry * 0.42, b.z);
      m.rotation.z = b.lean;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  }

  // 2. Lush swaying Kelp / Seagrass / Macro-Algae framing the left & right reef banks
  //    (matching the density & organic motion of the freshwater Vallisneria while keeping the clock clear)
  function buildReefFoliage() {
    const pos = [], uv = [], col = [], sway = [], idx = [];
    const c = new THREE.Color();

    function addBlade(rootX, rootZ, height, width, angle, sweep, hue, sat, light) {
      const rootY = ground(rootX, rootZ) - 0.04;
      const segs = 16;
      const start = pos.length / 3;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const px = -dz, pz = dx; // perpendicular width axis
      const phase = rand() * 6.28;
      const twist = range(-0.4, 0.4);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        // Graceful Vallisneria-like arch with natural tip droop & gentle kelp edge undulation
        const arch = Math.pow(t, 1.75) * sweep;
        const droop = Math.pow(t, 2.3) * height * 0.22;
        const ruffle = Math.sin(t * 11.0 + phase) * 0.075 * width;
        const cx = rootX + dx * arch;
        const cy = rootY + height * t - droop;
        const cz = rootZ + dz * arch;
        // Smooth organic taper: narrow at stem, broad mid-blade, soft rounded tip
        const w = width * Math.sin(Math.pow(t, 0.62) * Math.PI * 0.94 + 0.08);
        const tw = Math.cos(t * twist), tws = Math.sin(t * twist);
        const rx = px * tw - dx * tws * 0.35;
        const rz = pz * tw - dz * tws * 0.35;
        c.setHSL(hue + (t - 0.5) * 0.035, sat, light * (0.64 + 0.48 * t));
        for (const side of [-1, 1]) {
          pos.push(cx + rx * side * w * 0.5, cy + ruffle * side, cz + rz * side * w * 0.5);
          uv.push(side < 0 ? 0 : 1, t);
          col.push(c.r, c.g, c.b);
          sway.push(Math.pow(t, 1.55), phase);
        }
        if (i < segs) {
          const k = start + i * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
    }

    // Left & right reef kelp / seagrass beds (strictly outside |x| > 4.6 so the clock valley is wide open)
    const beds = [
      // Outer tall golden-olive reef kelp (far left & far right) — lush arching ribbons
      { xMin: -10.5, xMax: -5.4, zMin: -5.6, zMax: -1.8, clumps: 16, hMin: 4.8, hMax: 8.6, w: 0.25, sweepMin: 1.4, sweepMax: 3.1, hue: 0.16, sat: 0.42, light: 0.25, fan: 'right' },
      { xMin: 5.4, xMax: 10.6, zMin: -5.6, zMax: -1.8, clumps: 16, hMin: 4.8, hMax: 8.6, w: 0.25, sweepMin: 1.4, sweepMax: 3.1, hue: 0.16, sat: 0.42, light: 0.25, fan: 'left' },
      // Mid-height emerald Thalassia turtle seagrass — soft radiating tufts
      { xMin: -8.8, xMax: -4.4, zMin: -4.5, zMax: -0.6, clumps: 12, hMin: 2.4, hMax: 5.0, w: 0.15, sweepMin: 0.9, sweepMax: 2.2, hue: 0.35, sat: 0.42, light: 0.24, fan: 'all' },
      { xMin: 4.4, xMax: 8.8, zMin: -4.5, zMax: -0.6, clumps: 12, hMin: 2.4, hMax: 5.0, w: 0.15, sweepMin: 0.9, sweepMax: 2.2, hue: 0.35, sat: 0.42, light: 0.24, fan: 'all' },
      // Low burgundy red macro-algae tufts nestled around the live rock bases
      { xMin: -6.5, xMax: -3.2, zMin: -2.4, zMax: 1.2, clumps: 8, hMin: 1.0, hMax: 2.1, w: 0.17, sweepMin: 0.5, sweepMax: 1.2, hue: 0.96, sat: 0.46, light: 0.23, fan: 'all' },
      { xMin: 3.2, xMax: 6.8, zMin: -2.4, zMax: 1.2, clumps: 8, hMin: 1.0, hMax: 2.1, w: 0.17, sweepMin: 0.5, sweepMax: 1.2, hue: 0.96, sat: 0.46, light: 0.23, fan: 'all' },
      // Low back-center seagrass carpet (stays well below the clock digits)
      { xMin: -3.4, xMax: 3.4, zMin: -5.6, zMax: -3.6, clumps: 8, hMin: 1.3, hMax: 2.5, w: 0.14, sweepMin: 0.6, sweepMax: 1.4, hue: 0.33, sat: 0.38, light: 0.22, fan: 'all' },
    ];

    for (const b of beds) {
      for (let k = 0; k < b.clumps; k++) {
        const cx = range(b.xMin, b.xMax);
        const cz = range(b.zMin, b.zMax);
        const blades = Math.floor(range(8, 13));
        for (let i = 0; i < blades; i++) {
          const ox = cx + range(-0.45, 0.45);
          const oz = cz + range(-0.35, 0.35);
          let ang;
          if (b.fan === 'right') ang = range(-0.55, 0.75); // arch gracefully inward/right with the flow
          else if (b.fan === 'left') ang = Math.PI + range(-0.75, 0.55); // arch gracefully inward/left
          else ang = range(0, Math.PI * 2); // natural 360° radiating seagrass rosette
          addBlade(
            ox, oz,
            range(b.hMin, b.hMax),
            b.w * range(0.78, 1.28),
            ang,
            range(b.sweepMin, b.sweepMax),
            b.hue + range(-0.025, 0.025),
            b.sat * range(0.85, 1.15),
            b.light * range(0.82, 1.18),
          );
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    mat.customProgramCacheKey = () => 'reef-kelp';
    mat.onBeforeCompile = (shader) => {
      waterLitShader(shader, {
        perLight: `
          // Backlit subsurface translucency through thin kelp/macro-algae blades
          float backL = clamp(dot(-geometryNormal, lit.direction), 0.0, 1.0);
          reflectedLight.directDiffuse += lit.color * backL * RECIPROCAL_PI * material.diffuseColor * vec3(0.75, 0.90, 0.45) * 0.72;
        `,
      });
      shader.uniforms.uKelpTime = waterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aSway;\nuniform float uKelpTime;\nvarying vec2 vKelpUv;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vKelpUv = uv;
           float w = sin(uKelpTime * 1.15 + aSway.y + position.x * 0.45 - position.y * 0.55);
           transformed.x += w * 0.32 * aSway.x;
           transformed.z += cos(uKelpTime * 0.85 + aSway.y * 1.3) * 0.14 * aSway.x;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vKelpUv;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float midrib = 1.0 - smoothstep(0.01, 0.08, abs(vKelpUv.x - 0.5));
           diffuseColor.rgb *= 0.94 + midrib * 0.16;`,
        );
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  buildReefFoliage();

  // Helper batch for organic stony coral colonies & anemone
  function makeBatch() {
    const pos = [], norm = [], uv = [], col = [], tip = [], idx = [];
    return {
      addTube(points, r0, r1, cBase, cTip, tipWeight = 1, segs = 8, rings = 7) {
        const curve = new THREE.CatmullRomCurve3(points);
        const frames = curve.computeFrenetFrames(rings, false);
        const baseIdx = pos.length / 3;
        const c = new THREE.Color();
        const v = new THREE.Vector3();
        const n = new THREE.Vector3();
        for (let i = 0; i <= rings; i++) {
          const t = i / rings;
          const p = curve.getPointAt(t);
          const r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, 0.72));
          c.copy(cBase).lerp(cTip, Math.pow(t, 1.5));
          const tw = Math.pow(t, 2.0) * tipWeight;
          for (let j = 0; j <= segs; j++) {
            const a = (j / segs) * Math.PI * 2;
            const cs = Math.cos(a), sn = Math.sin(a);
            n.copy(frames.normals[i]).multiplyScalar(cs).addScaledVector(frames.binormals[i], sn).normalize();
            // Bumpy corallite texture along the branch
            const bump = 1 + 0.14 * Math.sin(a * 6 + t * 18) + 0.07 * Math.cos(a * 9 - t * 12);
            v.copy(p).addScaledVector(n, r * bump);
            pos.push(v.x, v.y, v.z);
            norm.push(n.x, n.y, n.z);
            uv.push(j / segs, t * 2.5);
            col.push(c.r, c.g, c.b);
            tip.push(tw);
            if (i < rings && j < segs) {
              const k = baseIdx + i * (segs + 1) + j;
              idx.push(k, k + 1, k + segs + 1, k + 1, k + segs + 2, k + segs + 1);
            }
          }
        }
        const tipPt = curve.getPointAt(1);
        const tipIdx = pos.length / 3;
        pos.push(tipPt.x, tipPt.y, tipPt.z);
        norm.push(0, 1, 0);
        uv.push(0.5, 1);
        col.push(cTip.r, cTip.g, cTip.b);
        tip.push(tipWeight);
        const ringStart = baseIdx + rings * (segs + 1);
        for (let j = 0; j < segs; j++) idx.push(tipIdx, ringStart + j, ringStart + j + 1);
      },
      toGeometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      },
    };
  }

  // 3. Naturalistic dense Acropora / Pocillopora stony coral thickets (earthy tones + creamy calcified tips)
  function buildCoralCluster(origin, scale, baseHex, tipHex, glowHex) {
    const batch = makeBatch();
    const cBase = new THREE.Color(baseHex);
    const cTip = new THREE.Color(tipHex);
    function grow(start, dir, length, radius, depth) {
      const mid = start.clone()
        .addScaledVector(dir, length * 0.52)
        .add(new THREE.Vector3(range(-0.16, 0.16) * length, range(0.06, 0.18) * length, range(-0.16, 0.16) * length));
      const end = start.clone()
        .addScaledVector(dir, length)
        .add(new THREE.Vector3(range(-0.20, 0.20) * length, range(0.08, 0.22) * length, range(-0.20, 0.20) * length));
      batch.addTube([start, mid, end], radius, radius * 0.58, cBase, cTip, depth === 0 ? 1.0 : 0.35, 7, 6);
      if (depth > 0) {
        const forks = depth === 2 ? 3 : 2;
        for (let f = 0; f < forks; f++) {
          const spread = new THREE.Vector3(
            dir.x + range(-0.7, 0.7),
            Math.max(0.32, dir.y + range(0.08, 0.52)),
            dir.z + range(-0.7, 0.7),
          ).normalize();
          const attach = f === 0 ? end : mid.clone().lerp(end, range(0.3, 0.85));
          grow(attach, spread, length * range(0.58, 0.74), radius * 0.66, depth - 1);
        }
      }
    }
    const stems = 6;
    for (let s = 0; s < stems; s++) {
      const a = (s / stems) * Math.PI * 2 + range(-0.3, 0.3);
      const dir = new THREE.Vector3(Math.cos(a) * 0.48, 0.88, Math.sin(a) * 0.48).normalize();
      grow(new THREE.Vector3(Math.cos(a) * 0.16 * scale, 0, Math.sin(a) * 0.16 * scale), dir, 0.92 * scale, 0.095 * scale, 2);
    }
    const mesh = new THREE.Mesh(batch.toGeometry(), coralMaterial(glowHex, 0.88));
    mesh.position.copy(origin);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 4. Sculpted Acropora Table / Montipora Plate Corals (smooth organic porous limestone tiers, zero inverted faces)
  function buildTableCoral(x, yOffset, z, radius, baseHex, rimHex, glowHex) {
    const plates = new THREE.Group();
    const c1 = new THREE.Color(baseHex), c2 = new THREE.Color(rimHex), c = new THREE.Color();
    const mat = coralMaterial(glowHex, 0.85);
    mat.side = THREE.DoubleSide;

    function makePlateGeo(rMax, phase) {
      const rSteps = 10, aSteps = 44;
      const pos = [], uv = [], col = [], tip = [], idx = [];
      // Build top surface (0..rSteps) and bottom surface (rSteps+1..2*rSteps+1) joined cleanly at the outer rim
      const rings = rSteps * 2 + 1;
      for (let ri = 0; ri <= rings; ri++) {
        const isBottom = ri > rSteps;
        const u = isBottom ? (rings - ri) / rSteps : ri / rSteps; // 0 at center -> 1 at rim -> 0 at bottom center
        const rad = Math.max(0.015, u * rMax);
        const edge = Math.min(1, Math.pow(u, 2.2));
        // Smooth plate thickness: thicker stalk at base, gracefully thin calcified edge at rim
        const halfThick = 0.022 + 0.11 * Math.pow(1 - u, 1.5);
        for (let ai = 0; ai <= aSteps; ai++) {
          const ang = (ai / aSteps) * Math.PI * 2;
          const lobe = 1 + 0.08 * Math.sin(ang * 5 + phase) + 0.04 * Math.cos(ang * 9 - phase * 1.4);
          const rr = rad * (1 + (lobe - 1) * u);
          const ruffle = (Math.sin(ang * 5 + phase) * 0.055 + Math.cos(ang * 9 + phase * 0.7) * 0.025) * u * u * rMax;
          const cup = u * u * 0.16 * rMax;
          const midY = cup + ruffle;
          // Top surface lies strictly above midY, bottom surface strictly below midY -> never self-intersects!
          const y = isBottom ? midY - halfThick : midY + halfThick * 0.55;
          const px = Math.cos(ang) * rr;
          const pz = Math.sin(ang) * rr;
          pos.push(px, y, pz);
          uv.push(px * 0.8 + 0.5, pz * 0.8 + 0.5);
          // Slightly darker underside for natural ambient occlusion
          c.copy(c1).lerp(c2, edge);
          if (isBottom) c.multiplyScalar(0.72);
          col.push(c.r, c.g, c.b);
          tip.push(isBottom ? edge * 0.35 : edge);
        }
      }
      const stride = aSteps + 1;
      for (let ri = 0; ri < rings; ri++) {
        for (let ai = 0; ai < aSteps; ai++) {
          const a = ri * stride + ai;
          const b = a + 1;
          const d = (ri + 1) * stride + ai;
          const e = d + 1;
          idx.push(a, d, b, b, d, e);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    }

    for (let k = 0; k < 3; k++) {
      const r = radius * (1 - k * 0.22);
      const m = new THREE.Mesh(makePlateGeo(r, k * 2.1 + x), mat);
      m.position.set((k - 1) * 0.24 * radius, k * 0.24, (k % 2 ? 0.16 : -0.14) * radius);
      m.rotation.z = (k - 1) * 0.08;
      m.castShadow = m.receiveShadow = true;
      plates.add(m);
    }
    plates.position.set(x, ground(x, z) + yOffset, z);
    group.add(plates);
  }

  // 5. Naturalistic Bubble-Tip Sea Anemone (muted rose-peach body -> soft cream-mint tips)
  function buildAnemone(x, z) {
    const batch = makeBatch();
    const cBase = new THREE.Color('#8c5660');
    const cTip = new THREE.Color('#c8e8c0');
    const count = 58;
    for (let i = 0; i < count; i++) {
      const ring = Math.sqrt((i + 0.5) / count);
      const a = i * 2.39996;
      const ox = Math.cos(a) * ring * 0.58;
      const oz = Math.sin(a) * ring * 0.58;
      const h = range(0.48, 0.95) * (1.12 - ring * 0.35);
      const lean = ring * 0.46;
      const p0 = new THREE.Vector3(ox, 0, oz);
      const p1 = new THREE.Vector3(ox + Math.cos(a) * lean * 0.5, h * 0.55, oz + Math.sin(a) * lean * 0.5);
      const p2 = new THREE.Vector3(ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean);
      batch.addTube([p0, p1, p2], 0.05, 0.036, cBase, cTip, 1.0, 6, 5);
    }
    const geo = batch.toGeometry();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.52, metalness: 0.02 });
    mat.customProgramCacheKey = () => 'reef-anemone-nat';
    mat.onBeforeCompile = (shader) => {
      waterLitShader(shader);
      shader.uniforms.uActinic = actinicUniform;
      shader.uniforms.uAnemTime = waterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTip;\nvarying float vTip;\nuniform float uAnemTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vTip = aTip;
           float sway = pow(clamp(position.y / 0.95, 0.0, 1.0), 1.6);
           transformed.x += sin(uAnemTime * 1.45 + position.z * 3.0 + position.x * 2.0) * 0.14 * sway;
           transformed.z += cos(uAnemTime * 1.15 + position.x * 2.6) * 0.10 * sway;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uActinic;\nvarying float vTip;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance += vec3(0.32, 0.92, 0.58) * vTip * (0.06 + uActinic * 0.65);`,
        );
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, ground(x, z) + 0.04, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Compose natural reef colonies on the left & right bommies (earthy, authentic underwater reef colors)
  buildCoralCluster(new THREE.Vector3(-5.6, ground(-5.6, -1.2) + 0.55, -1.2), 1.15, '#8c4b58', '#dec0c4', '#e86ca0');
  buildCoralCluster(new THREE.Vector3(-7.0, ground(-7.0, -0.3) + 0.35, -0.3), 1.05, '#9c663e', '#e4d2b4', '#f0a050');
  buildCoralCluster(new THREE.Vector3(5.8, ground(5.8, -1.3) + 0.65, -1.3), 1.2, '#625884', '#c8c4e4', '#7ca8ff');
  buildCoralCluster(new THREE.Vector3(7.1, ground(7.1, -0.2) + 0.35, -0.2), 1.0, '#5a7864', '#cadec8', '#52e8a8');
  buildCoralCluster(new THREE.Vector3(4.0, ground(4.0, -2.2) + 0.25, -2.2), 0.9, '#8e5246', '#e0c6b8', '#f08268');

  buildTableCoral(-4.5, 1.05, -0.7, 1.15, '#8c5646', '#e2d0ba', '#e89668');
  buildTableCoral(4.7, 1.25, -0.1, 1.22, '#62765c', '#d0dec4', '#68e098');
  buildTableCoral(-3.2, 0.36, 0.8, 0.78, '#7c5666', '#d8c2cc', '#d47ca8');
  buildTableCoral(2.8, 0.34, -1.4, 0.85, '#927248', '#e6d8b8', '#e0b860');

  // Swaying Bubble-Tip Anemone nestled right beside the clownfish host rock
  buildAnemone(-4.75, 1.45);

  return {
    group,
    setVisible(v) { group.visible = !!v; },
    setActinic(v) { actinicUniform.value = v; },
    dispose() {
      porousTex.dispose();
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== rockMaterial) o.material.dispose();
      });
      scene.remove(group);
    },
  };
}
