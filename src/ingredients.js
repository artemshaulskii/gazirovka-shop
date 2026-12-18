import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Срез цитруса на canvas: кожура, белая мякоть, дольки, по желанию семечки. */
function sliceTexture({ rind, pith, flesh, seeds }) {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  ctx.fillStyle = rind;
  ctx.beginPath();
  ctx.arc(cx, cx, s / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pith;
  ctx.beginPath();
  ctx.arc(cx, cx, s * 0.46, 0, Math.PI * 2);
  ctx.fill();

  const n = 10;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + 0.05;
    const a1 = ((i + 1) / n) * Math.PI * 2 - 0.05;
    const g = ctx.createRadialGradient(cx, cx, 10, cx, cx, s * 0.42);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, flesh);
    g.addColorStop(1, flesh);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos((a0 + a1) / 2) * 14, cx + Math.sin((a0 + a1) / 2) * 14);
    ctx.arc(cx, cx, s * 0.42, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  // сочные прожилки
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2;
    const r0 = 30 + Math.random() * 150;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (r0 + 25), cx + Math.sin(a) * (r0 + 25));
    ctx.stroke();
  }
  if (seeds) {
    ctx.fillStyle = seeds;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * 170;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r, cx + Math.sin(a) * r, 7, 10, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSlice(opts) {
  const tex = sliceTexture(opts);
  const face = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const side = new THREE.MeshPhysicalMaterial({ color: opts.rind, roughness: 0.45 });
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 48);
  return () => new THREE.Mesh(geo, [side, face, face]);
}

function makeLeaf() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.45);
  s.bezierCurveTo(0.32, -0.25, 0.3, 0.25, 0, 0.45);
  s.bezierCurveTo(-0.3, 0.25, -0.32, -0.25, 0, -0.45);
  const geo = new THREE.ShapeGeometry(s, 24);
  // слегка выгибаем лист
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.pow(p.getX(i), 2) * 0.8);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#2f9e4a',
    roughness: 0.4,
    clearcoat: 0.6,
    side: THREE.DoubleSide,
  });
  return () => new THREE.Mesh(geo, mat);
}

function makeIce() {
  const geo = new RoundedBoxGeometry(0.6, 0.6, 0.6, 4, 0.1);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#eaf6ff',
    roughness: 0.08,
    transmission: 1,
    thickness: 0.5,
    ior: 1.31,
    envMapIntensity: 1.6,
  });
  return () => new THREE.Mesh(geo, mat);
}

function makeMango() {
  const geo = new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.08);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffb02e',
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  return () => new THREE.Mesh(geo, mat);
}

function makeCherry() {
  const berry = new THREE.SphereGeometry(0.3, 32, 24);
  berry.scale(1, 0.92, 1);
  const berryMat = new THREE.MeshPhysicalMaterial({
    color: '#7d0718',
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const stemGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24, 0),
      new THREE.Vector3(0.05, 0.45, 0),
      new THREE.Vector3(0.18, 0.65, 0.02),
    ]),
    16,
    0.018,
    6,
  );
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5d7a2b', roughness: 0.6 });
  return () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(berry, berryMat));
    g.add(new THREE.Mesh(stemGeo, stemMat));
    return g;
  };
}

// смещения вокруг банки (мировые единицы)
const OFFSETS = [
  [-2.4, 1.5, -1.2],
  [2.1, 1.7, 0.4],
  [2.2, -1.3, -0.8],
  [-2.1, -1.7, 0.6],
  [-1.5, 2.9, -2.5],
  [1.4, -2.9, -1.8],
];

/**
 * Ингредиенты вокруг банки в секции «Вкусы». Для каждого вкуса — своя группа.
 * stage двигается за банкой, но не вращается вместе с ней.
 */
export function createIngredients(flavors, { mobile = false } = {}) {
  const lime = makeSlice({ rind: '#3f8f2a', pith: '#eaf5c8', flesh: '#a9d84a' });
  const orange = makeSlice({
    rind: '#d9861c',
    pith: '#fff1c9',
    flesh: '#f6b23a',
    seeds: '#2b1a0c',
  });
  const leaf = makeLeaf();
  const ice = makeIce();
  const mango = makeMango();
  const cherry = makeCherry();

  const recipe = {
    lime: [lime, lime, leaf, lime, leaf, ice],
    passion: [orange, mango, orange, mango, ice, orange],
    cherry: [cherry, cherry, ice, cherry, cherry, ice],
  };

  const stage = new THREE.Group();
  const k = mobile ? 0.55 : 1;

  const groups = flavors.map((f) => {
    const group = new THREE.Group();
    const items = recipe[f.ingredient].map((make, i) => {
      const mesh = make();
      const base = new THREE.Vector3(...OFFSETS[i]).multiplyScalar(k);
      const scale = (0.7 + ((i * 37) % 10) / 20) * (mobile ? 0.7 : 1);
      const spin = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).multiplyScalar(0.8);
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      group.add(mesh);
      return { mesh, base, scale, spin, phase: i * 1.3 };
    });
    stage.add(group);
    return { group, items, vis: 0 };
  });

  function update(dt, t) {
    groups.forEach((g) => {
      g.group.visible = g.vis > 0.001;
      if (!g.group.visible) return;
      g.items.forEach((it, i) => {
        // каскад: элементы появляются по очереди
        const v = THREE.MathUtils.clamp(g.vis * 1.6 - i * 0.1, 0, 1);
        const e = 1 - Math.pow(1 - v, 3);
        const fly = 1 + (1 - e) * 1.8; // прилетают издалека
        it.mesh.position.set(
          it.base.x * fly,
          it.base.y * fly + Math.sin(t * 0.8 + it.phase) * 0.15,
          it.base.z,
        );
        it.mesh.rotation.x += it.spin.x * dt;
        it.mesh.rotation.y += it.spin.y * dt;
        it.mesh.rotation.z += it.spin.z * dt;
        it.mesh.scale.setScalar(Math.max(0.0001, it.scale * e));
      });
    });
  }

  return { stage, groups, update };
}
