import * as THREE from 'three';

/**
 * Карта нормалей «мелкой росы»: тысячи крошечных бугорков.
 * Генерируем карту высот, затем считаем из неё нормали.
 */
export function createDewNormalMap(size = 1024) {
  const w = size;
  const h = size / 2;
  const height = new Float32Array(w * h);
  let seed = 1337;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const bumps = 5200;
  for (let b = 0; b < bumps; b++) {
    const cx = rnd() * w;
    const cy = rnd() * h;
    const r = 1.8 + Math.pow(rnd(), 2.6) * 4.6;
    const r2 = r * r;
    const x0 = Math.floor(cx - r);
    const x1 = Math.ceil(cx + r);
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r2) continue;
        const xx = ((x % w) + w) % w; // бесшовно по горизонтали
        // гладкий спад у края (без вертикального обрыва производной, дающего 1px-спайки нормалей)
        const t = 1 - d2 / r2;
        const v = t * Math.sqrt(t) * r;
        const idx = y * w + xx;
        if (v > height[idx]) height[idx] = v;
      }
    }
  }

  // мягкая фильтрация 3×3 убирает субпиксельный муар на мип-уровнях при движении банки
  const smooth = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1) * w;
    const y0 = y * w;
    const yp = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      smooth[y0 + x] =
        (height[ym + xm] +
          height[ym + xp] +
          height[yp + xm] +
          height[yp + xp] +
          2 * (height[ym + x] + height[yp + x] + height[y0 + xm] + height[y0 + xp]) +
          4 * height[y0 + x]) /
        16;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const strength = 1.45;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = smooth[y * w + ((x - 1 + w) % w)];
      const r = smooth[y * w + ((x + 1) % w)];
      const u = smooth[Math.max(0, y - 1) * w + x];
      const d = smooth[Math.min(h - 1, y + 1) * w + x];
      let nx = (l - r) * strength;
      let ny = (d - u) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Капли конденсата: InstancedMesh из гладких менисковых шапочек с преломлением (transmission).
 * Часть крупных капель медленно стекает вниз.
 */
export function createDroplets({ count = 400, radius = 1, yMin = -1.38, yMax = 1.38 } = {}) {
  // открытая сзади шапочка мениска (+Z наружу): нет задних граней внутри банки и касательного z-fighting у кромки
  const geo = new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  geo.rotateX(Math.PI / 2);

  // В InstancedMesh шейдер Three.js умножает thickness на масштаб modelMatrix (= 1), а не instanceMatrix,
  // поэтому thickness задаётся в мировом масштабе капли (~0.018), без второго зеркального слоя clearcoatRoughness=0.
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.16,
    transmission: 1,
    thickness: 0.018,
    ior: 1.333,
    specularIntensity: 0.88,
    envMapIntensity: 1.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'material.roughness += geometryRoughness;',
      'material.roughness = sqrt( material.roughness * material.roughness + dot( dxy, dxy ) * 1.4 );',
    );
  };
  mat.customProgramCacheKey = () => 'droplet-spec-aa-v1';

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const drops = [];
  for (let i = 0; i < count; i++) {
    const big = rnd() < 0.12;
    const r = big ? 0.045 + rnd() * 0.035 : 0.024 + Math.pow(rnd(), 2) * 0.026;
    drops.push({
      theta: rnd() * Math.PI * 2,
      // больше капель внизу банки
      y: yMin + (yMax - yMin) * Math.pow(rnd(), 1.5),
      r,
      sy: 1 + rnd() * 0.35,
      rolling: false,
      speed: 0,
    });
  }
  // крупные стекающие капли
  const rollers = drops.filter((d) => d.r > 0.05).slice(0, 6);
  rollers.forEach((d) => {
    d.rolling = true;
    d.speed = 0.05 + rnd() * 0.12;
    d.sy = 1.5;
  });

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);

  function write(i) {
    const d = drops[i];
    const rr = radius + d.r * 0.04;
    p.set(Math.sin(d.theta) * rr, d.y, Math.cos(d.theta) * rr);
    q.setFromAxisAngle(Y, d.theta); // локальная ось Z смотрит наружу по нормали
    s.set(d.r, d.r * d.sy, d.r * 0.46);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  drops.forEach((_, i) => write(i));

  function update(dt, t) {
    let dirty = false;
    drops.forEach((d, i) => {
      if (!d.rolling) return;
      // капля то замирает, то срывается вниз
      const pulse = Math.max(0, Math.sin(t * 0.9 + i * 1.7));
      d.y -= d.speed * pulse * pulse * dt * 2;
      if (d.y < yMin) {
        d.y = yMax - rnd() * 0.6;
        d.theta = rnd() * Math.PI * 2;
      }
      write(i);
      dirty = true;
    });
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update };
}
