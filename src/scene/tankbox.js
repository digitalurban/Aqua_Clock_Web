import * as THREE from 'three';
import { SURFACE_Y } from './riverscape/water.js';
import { groundHeight } from './riverscape/math.js';

/*
 * Optional Rimless 3D Glass Aquarium Enclosure ("Rimless 3D Tank" mode).
 *
 * Wraps the underwater world in a sleek low-iron rimless glass cube with beveled
 * edge highlights, sculpted substrate cross-section sand walls pressed against the
 * four glass faces, a minimalist matte-charcoal cabinet stand, and a suspended
 * anodized aluminum overhead LED bar whose diffuser follows the tank's daylight.
 */

export function createTankBox(scene) {
  const group = new THREE.Group();
  group.name = 'Rimless 3D Tank Enclosure';
  group.visible = false;
  scene.add(group);

  const W = 21.6;
  const Y0 = -1.25;
  const H = (SURFACE_Y + 0.70) - Y0;
  const D = 11.2;
  const ZC = -1.5;
  const X_IN = W / 2 - 0.04;      // 10.76
  const Z_FRONT = ZC + D / 2 - 0.04; // 4.06
  const Z_BACK = ZC - D / 2 + 0.04;  // -7.06

  // Sculpted substrate cross-section walls pressed right against the 4 glass panes
  // so the sand bed is cleanly contained inside the rimless tank from every 360° angle.
  const subMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e7f62'),
    roughness: 0.94,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  function buildSubstrateSkirt() {
    const pos = [], col = [], idx = [];
    const topC = new THREE.Color('#c8beaa');
    const botC = new THREE.Color('#5a5042');
    const c = new THREE.Color();
    function addEdge(x0, z0, x1, z1, segs) {
      const start = pos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        const topY = Math.max(Y0 + 0.06, groundHeight(x, z) + 0.01);
        // Subtle organic strata variation along the glass cross-section
        const grain = 0.94 + 0.12 * Math.sin(x * 3.7 + z * 4.1);
        c.copy(topC).multiplyScalar(grain);
        pos.push(x, topY, z);
        col.push(c.r, c.g, c.b);
        c.copy(botC).multiplyScalar(grain);
        pos.push(x, Y0, z);
        col.push(c.r, c.g, c.b);
        if (i < segs) {
          const k = start + i * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
    }
    addEdge(-X_IN, Z_FRONT, X_IN, Z_FRONT, 64); // front glass
    addEdge(X_IN, Z_FRONT, X_IN, Z_BACK, 36);   // right glass
    addEdge(X_IN, Z_BACK, -X_IN, Z_BACK, 64);   // back glass
    addEdge(-X_IN, Z_BACK, -X_IN, Z_FRONT, 36); // left glass
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, subMat);
    mesh.receiveShadow = true;
    return mesh;
  }
  group.add(buildSubstrateSkirt());

  // Subtle dark floor panel under the substrate so the bottom of the tank is solid from below
  const floorPane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: '#1a1d20', roughness: 0.95, side: THREE.DoubleSide }),
  );
  floorPane.rotation.x = -Math.PI / 2;
  floorPane.position.set(0, Y0 + 0.005, ZC);
  group.add(floorPane);

  // Low-iron glass panes (front, left, right) — ultra-subtle Fresnel tint so fish stay crisp
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8f4ff'),
    roughness: 0.06,
    metalness: 0.02,
    transmission: 0,
    transparent: true,
    opacity: 0.065,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Subtle backlit ADA frosted-glass glow on the inside of the rear glass (FrontSide so 360° back-orbit sees cleanly inside)
  const backGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#28688c'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), backGlowMat);
  backGlow.position.set(0, Y0 + H / 2, ZC - D / 2 + 0.02);
  group.add(backGlow);

  // Front, back, left, and right glass panels (complete 360° enclosure)
  const frontPane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassMat);
  frontPane.position.set(0, Y0 + H / 2, ZC + D / 2);
  group.add(frontPane);

  const backPane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassMat);
  backPane.rotation.y = Math.PI;
  backPane.position.set(0, Y0 + H / 2, ZC - D / 2);
  group.add(backPane);

  const sideGeo = new THREE.PlaneGeometry(D, H);
  const leftPane = new THREE.Mesh(sideGeo, glassMat);
  leftPane.rotation.y = Math.PI / 2;
  leftPane.position.set(-W / 2, Y0 + H / 2, ZC);
  group.add(leftPane);

  const rightPane = new THREE.Mesh(sideGeo, glassMat);
  rightPane.rotation.y = -Math.PI / 2;
  rightPane.position.set(W / 2, Y0 + H / 2, ZC);
  group.add(rightPane);

  // Crisp low-iron glass rim & vertical silicone edge highlights
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D));
  const edgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#9be0f4'),
    transparent: true,
    opacity: 0.34,
  });
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.position.set(0, Y0 + H / 2, ZC);
  group.add(edges);

  // Minimalist dark-slate aquarium base rim & cabinet stand
  const standMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#111820'),
    roughness: 0.72,
    metalness: 0.12,
  });
  const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.32, 0.38, D + 0.32), standMat);
  baseTrim.position.set(0, Y0 - 0.19, ZC);
  group.add(baseTrim);

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 8.5, D - 0.2), standMat);
  cabinet.position.set(0, Y0 - 4.62, ZC);
  group.add(cabinet);

  // Sleek suspended anodized-aluminum overhead LED light bar
  const barY = SURFACE_Y + 2.35;
  const barMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#202830'),
    roughness: 0.35,
    metalness: 0.78,
  });
  const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.76, 0.24, 1.35), barMat);
  ledHousing.position.set(0, barY, ZC + 0.6);
  group.add(ledHousing);

  const diffuserMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#eaf8ff'),
  });
  const diffuser = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.72, 1.0), diffuserMat);
  diffuser.rotation.x = Math.PI / 2;
  diffuser.position.set(0, barY - 0.125, ZC + 0.6);
  group.add(diffuser);

  // Twin slender steel suspension cables rising from the LED bar
  const wireMat = new THREE.MeshStandardMaterial({ color: '#7e8c96', metalness: 0.85, roughness: 0.25 });
  const wireGeo = new THREE.CylinderGeometry(0.022, 0.022, 9, 6);
  for (const sx of [-W * 0.31, W * 0.31]) {
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.position.set(sx, barY + 4.5, ZC + 0.6);
    group.add(wire);
  }

  return {
    group,
    setVisible(v) { group.visible = !!v; },
    setBiome(biome) {
      subMat.color.set(biome === 'saltwater' ? '#d8d2c2' : '#8e7f62');
      backGlowMat.color.set(biome === 'saltwater' ? '#1264a4' : '#286c8e');
    },
    update(s) {
      if (!group.visible) return;
      diffuserMat.color.copy(s.keyC).multiplyScalar(0.55 + 0.55 * Math.min(1, s.keyI / 4.2));
      backGlowMat.opacity = 0.24 + 0.16 * Math.min(1, s.keyI / 4.5);
    },
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      scene.remove(group);
    },
  };
}
