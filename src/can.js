import * as THREE from 'three';
import gsap from 'gsap';
import { createDewNormalMap, createDroplets } from './droplets.js';
import { createBurst } from './particles.js';

const R = 1; // радиус корпуса
const BODY_BOTTOM = -1.45;
const BODY_TOP = 1.45;
const LID_Y = 1.775;

/**
 * Процедурная банка 330 мл: дно и горлышко через LatheGeometry,
 * корпус — цилиндр с этикеткой, сверху ключ-открывашка.
 *
 * Иерархия: root (позиция от скролла) → tilt (покачивание + мышь) → can (сама банка)
 */
export function createCan({ labelTextures, dropCount = 400, pixelRatio = 1 }) {
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  const can = new THREE.Group();
  root.add(tilt);
  tilt.add(can);

  const alu = new THREE.MeshPhysicalMaterial({
    color: 0xdfe3e8,
    metalness: 1,
    roughness: 0.2,
    clearcoat: 0.5,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.05,
    side: THREE.DoubleSide,
  });

  const dew = createDewNormalMap(1024);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: labelTextures[0],
    metalness: 0.55,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    normalMap: dew,
    normalScale: new THREE.Vector2(0.22, 0.22),
    clearcoatNormalMap: dew,
    clearcoatNormalScale: new THREE.Vector2(0.4, 0.4),
    envMapIntensity: 1.05,
  });

  // корпус: thetaStart = PI, чтобы шов этикетки был сзади, а центр (u=0.5) — спереди
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, BODY_TOP - BODY_BOTTOM, 128, 1, true, Math.PI, Math.PI * 2),
    bodyMat,
  );
  can.add(body);

  // дно (от центра наружу и вверх — нормали смотрят наружу)
  const bottomPts = [
    [0, -1.62], [0.45, -1.66], [0.68, -1.74], [0.74, -1.79], [0.8, -1.8],
    [0.86, -1.77], [0.93, -1.68], [0.98, -1.56], [R, BODY_BOTTOM],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  can.add(new THREE.Mesh(new THREE.LatheGeometry(bottomPts, 96), alu));

  // горлышко, бортик и крышка
  const topPts = [
    [R, BODY_TOP], [0.995, 1.52], [0.97, 1.6], [0.92, 1.68], [0.875, 1.74], [0.865, 1.78],
    [0.875, 1.805], [0.885, 1.83], [0.875, 1.85], [0.855, 1.855], [0.84, 1.84], [0.835, 1.8],
    [0.82, LID_Y], [0.6, LID_Y - 0.004], [0, LID_Y - 0.006],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  can.add(new THREE.Mesh(new THREE.LatheGeometry(topPts, 96), alu));

  // ---- крышка: панель вскрытия, отверстие, ключ ----
  const lid = new THREE.Group();
  lid.position.y = LID_Y - 0.004;
  can.add(lid);

  const holeShape = new THREE.Shape();
  holeShape.moveTo(-0.2, 0);
  holeShape.quadraticCurveTo(-0.22, 0.28, 0, 0.32);
  holeShape.quadraticCurveTo(0.22, 0.28, 0.2, 0);
  holeShape.quadraticCurveTo(0, -0.06, -0.2, 0);
  const holeGeo = new THREE.ShapeGeometry(holeShape, 24);
  // кладём в плоскость XZ лицом вверх; форма уходит в -Z — к краю банки, напротив кольца ключа
  holeGeo.rotateX(-Math.PI / 2);
  holeGeo.translate(0, 0, -0.08);

  const score = new THREE.Mesh(
    holeGeo,
    new THREE.MeshPhysicalMaterial({ color: 0xb9bfc7, metalness: 1, roughness: 0.35, envMapIntensity: 1.1 }),
  );
  score.position.y = 0.002;
  lid.add(score);

  const hole = new THREE.Mesh(holeGeo, new THREE.MeshBasicMaterial({ color: 0x050505 }));
  hole.position.y = 0.004;
  hole.scale.setScalar(0.001);
  lid.add(hole);

  const tabShape = roundedRectShape(-0.15, -0.14, 0.3, 0.58, 0.13);
  const ring = new THREE.Path();
  ring.absellipse(0, 0.27, 0.085, 0.1, 0, Math.PI * 2, true);
  tabShape.holes.push(ring);
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 24,
  });
  tabGeo.rotateX(Math.PI / 2); // кольцо смотрит к +Z (к зрителю)
  tabGeo.translate(0, 0.03, 0);
  const tabPivot = new THREE.Group();
  tabPivot.position.set(0, 0, -0.02);
  lid.add(tabPivot);
  tabPivot.add(new THREE.Mesh(tabGeo, alu));
  const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), alu);
  rivet.scale.y = 0.5;
  rivet.position.y = 0.04;
  lid.add(rivet);

  // ---- капли ----
  const drops = createDroplets({ count: dropCount, radius: R });
  can.add(drops.mesh);

  // ---- фонтан пузырьков при открытии ----
  const burst = createBurst(90, pixelRatio);
  burst.points.position.set(0, LID_Y + 0.02, -0.26);
  can.add(burst.points);

  let opened = false;
  function open(now) {
    if (opened) return;
    opened = true;
    gsap.to(tabPivot.rotation, { x: -0.95, duration: 0.5, ease: 'back.out(2.5)' });
    gsap.to(hole.scale, { x: 1, y: 1, z: 1, duration: 0.25, delay: 0.15, ease: 'power2.out' });
    gsap.delayedCall(0.2, () => burst.fire(performance.now() / 1000));
  }
  function close() {
    if (!opened) return;
    opened = false;
    gsap.to(tabPivot.rotation, { x: 0, duration: 0.4, ease: 'power2.inOut' });
    gsap.to(hole.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3 });
  }

  function setLabel(tex) {
    bodyMat.map = tex;
    bodyMat.needsUpdate = true;
  }

  function update(dt, t) {
    drops.update(dt, t);
    burst.update(performance.now() / 1000);
  }

  return { root, tilt, can, bodyMat, setLabel, update, open, close, burst };
}

function roundedRectShape(x, y, w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
