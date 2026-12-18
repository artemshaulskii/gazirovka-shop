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
  // Toksvig Specular AA для карты росы: сглаживает субпиксельное мерцание микрокапель вдали и на краях
  bodyMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'material.clearcoatRoughness += geometryRoughness;',
      `vec3 ccDxy = max( abs( dFdx( clearcoatNormal ) ), abs( dFdy( clearcoatNormal ) ) );
      float ccMapRough = max( max( ccDxy.x, ccDxy.y ), ccDxy.z );
      material.roughness = min( 1.0, sqrt( material.roughness * material.roughness + ccMapRough * ccMapRough * 0.35 ) );
      material.clearcoatRoughness = min( 1.0, sqrt( ( material.clearcoatRoughness + geometryRoughness ) * ( material.clearcoatRoughness + geometryRoughness ) + ccMapRough * ccMapRough * 0.5 ) );`,
    );
  };
  bodyMat.customProgramCacheKey = () => 'can-body-toksvig-v1';

  // корпус: thetaStart = PI, чтобы шов этикетки был сзади, а центр (u=0.5) — спереди
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, BODY_TOP - BODY_BOTTOM, 128, 1, true, Math.PI, Math.PI * 2),
    bodyMat,
  );
  can.add(body);

  // дно: вогнутый купол, внутренняя стенка, плоское опорное кольцо, поясок жёсткости и галтель в корпус
  const bottomPts = createProfile(0, -1.612)
    .bezier(0.055, -1.612, 0.095, -1.615, 0.135, -1.617, 4)
    .bezier(0.162, -1.618, 0.178, -1.613, 0.21, -1.617, 5)
    .bezier(0.375, -1.634, 0.555, -1.668, 0.695, -1.72, 10)
    .bezier(0.718, -1.729, 0.732, -1.742, 0.742, -1.762, 6)
    .bezier(0.747, -1.772, 0.751, -1.78, 0.755, -1.787, 3)
    .bezier(0.759, -1.795, 0.766, -1.8, 0.776, -1.8, 6)
    .line(0.798, -1.8)
    .line(0.82, -1.8)
    .bezier(0.832, -1.8, 0.841, -1.794, 0.85, -1.781, 6)
    .bezier(0.875, -1.746, 0.902, -1.712, 0.922, -1.684, 6)
    // Выраженный кольцевой валик и канавка на скате дна для читаемого металлического блика.
    .bezier(0.934, -1.662, 0.946, -1.638, 0.952, -1.62, 6)
    .bezier(0.958, -1.604, 0.966, -1.612, 0.969, -1.64, 6)
    .bezier(0.972, -1.663, 0.976, -1.645, 0.979, -1.615, 6)
    .bezier(0.986, -1.575, 0.992, -1.532, 0.996, -1.492, 7)
    .bezier(0.999, -1.475, 1, -1.461, R, BODY_BOTTOM, 5)
    .done();
  can.add(new THREE.Mesh(new THREE.LatheGeometry(bottomPts, 128), alu));

  // верх: ступенчатое горлышко, закаточный шов, внутренняя стенка, кольцевой жёлоб и рельеф крышки
  const topPts = createProfile(R, BODY_TOP)
    .bezier(1, 1.466, 0.999, 1.484, 0.993, 1.508, 5)
    .bezier(0.984, 1.542, 0.968, 1.572, 0.948, 1.602, 6)
    .bezier(0.936, 1.62, 0.934, 1.632, 0.924, 1.648, 5)
    .bezier(0.908, 1.674, 0.888, 1.7, 0.87, 1.726, 6)
    .bezier(0.858, 1.743, 0.852, 1.754, 0.853, 1.766, 5)
    .bezier(0.854, 1.775, 0.864, 1.781, 0.877, 1.787, 6)
    .bezier(0.885, 1.791, 0.889, 1.796, 0.889, 1.805, 5)
    .bezier(0.889, 1.817, 0.888, 1.829, 0.885, 1.841, 4)
    .arc(0.8595, 1.839, 0.0255, 0, Math.PI * 0.93, 12)
    .bezier(0.832, 1.825, 0.826, 1.776, 0.82, 1.736, 6)
    .arc(0.804, 1.736, 0.016, 0, -Math.PI, 10)
    // Глубокий профиль двух концентрических рёбер крышки: перепад ~0.08 читается при наклоне банки.
    .bezier(0.808, 1.77, 0.796, 1.812, 0.78, 1.816, 6)
    .bezier(0.764, 1.819, 0.752, 1.814, 0.741, 1.788, 5)
    .bezier(0.729, 1.76, 0.719, 1.738, 0.705, 1.738, 5)
    .bezier(0.69, 1.738, 0.68, 1.762, 0.668, 1.794, 5)
    .bezier(0.66, 1.813, 0.648, 1.812, 0.636, 1.787, 5)
    .bezier(0.621, 1.757, 0.612, 1.738, 0.599, 1.738, 5)
    .bezier(0.584, 1.738, 0.573, 1.761, 0.556, 1.778, 5)
    .bezier(0.538, 1.777, 0.518, 1.771, 0.485, LID_Y - 0.0045, 5)
    .bezier(0.32, LID_Y - 0.005, 0.14, LID_Y - 0.0055, 0, LID_Y - 0.0055, 5)
    .done();
  can.add(new THREE.Mesh(new THREE.LatheGeometry(topPts, 128), alu));

  // ---- крышка: панель вскрытия, насечка, отверстие и штампованный ключ (stay-on tab) ----
  const lid = new THREE.Group();
  lid.position.y = LID_Y - 0.004;
  can.add(lid);

  const tabRimMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8ecf0,
    metalness: 1,
    roughness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.15,
  });
  const scoreGrooveMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c636d,
    metalness: 0.9,
    roughness: 0.44,
    envMapIntensity: 0.75,
  });

  // грушевидный контур выбиваемого клапана (уходит в -Z к питьевому краю)
  const holeShape = new THREE.Shape();
  holeShape.moveTo(0, -0.032);
  holeShape.bezierCurveTo(-0.125, -0.032, -0.195, 0.038, -0.192, 0.145);
  holeShape.bezierCurveTo(-0.189, 0.252, -0.112, 0.326, 0, 0.326);
  holeShape.bezierCurveTo(0.112, 0.326, 0.189, 0.252, 0.192, 0.145);
  holeShape.bezierCurveTo(0.195, 0.038, 0.125, -0.032, 0, -0.032);

  const holeGeo = new THREE.ShapeGeometry(holeShape, 32);
  holeGeo.rotateX(-Math.PI / 2);
  holeGeo.translate(0, 0, -0.08);

  const score = new THREE.Mesh(
    holeGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xd6dce3,
      metalness: 1,
      roughness: 0.24,
      envMapIntensity: 1.05,
    }),
  );
  score.position.y = 0.0016;
  lid.add(score);

  // внутреннее штампованное ребро жёсткости на клапане + тонкая канавка надреза (score line)
  const beadShape = new THREE.Shape();
  beadShape.absellipse(0, 0.155, 0.125, 0.115, 0, Math.PI * 2, false);
  const beadInner = new THREE.Path();
  beadInner.absellipse(0, 0.155, 0.1, 0.09, 0, Math.PI * 2, true);
  beadShape.holes.push(beadInner);
  const scoreBeadGeo = new THREE.ExtrudeGeometry(beadShape, {
    depth: 0.0025,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 28,
  });
  scoreBeadGeo.rotateX(-Math.PI / 2);
  scoreBeadGeo.translate(0, 0.0018, -0.08);
  lid.add(new THREE.Mesh(scoreBeadGeo, alu));

  const scoreLoopPts = holeShape
    .getSpacedPoints(64)
    .map((pt) => new THREE.Vector3(pt.x, 0.0024, -pt.y - 0.08));
  const scoreLoopGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(scoreLoopPts, true),
    64,
    0.0038,
    8,
    true,
  );
  lid.add(new THREE.Mesh(scoreLoopGeo, scoreGrooveMat));

  // штампованная лунка под палец под кольцом ключа (+Z)
  const wellShape = new THREE.Shape();
  wellShape.absellipse(0, 0, 0.115, 0.085, 0, Math.PI * 2, false);
  const wellGeo = new THREE.ShapeGeometry(wellShape, 28);
  wellGeo.rotateX(-Math.PI / 2);
  const fingerWell = new THREE.Mesh(
    wellGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xc2c8d0,
      metalness: 1,
      roughness: 0.28,
      envMapIntensity: 0.92,
    }),
  );
  fingerWell.position.set(0, 0.0012, 0.295);
  lid.add(fingerWell);

  const hole = new THREE.Mesh(holeGeo, new THREE.MeshBasicMaterial({ color: 0x050505 }));
  hole.position.y = 0.0055;
  hole.scale.setScalar(0.001);
  lid.add(hole);

  // неподвижный островок-язычок и расклёпанная плоская заклёпка с фаской
  const tongueShape = roundedRectShape(-0.042, -0.042, 0.084, 0.088, 0.024);
  const tongueGeo = new THREE.ExtrudeGeometry(tongueShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 16,
  });
  tongueGeo.rotateX(Math.PI / 2);
  tongueGeo.translate(0, 0.023, -0.02);
  lid.add(new THREE.Mesh(tongueGeo, alu));

  const rivetPts = createProfile(0.062, 0.001)
    .bezier(0.058, 0.006, 0.05, 0.011, 0.04, 0.013, 4)
    .line(0.032, 0.026)
    .bezier(0.041, 0.027, 0.043, 0.031, 0.041, 0.035, 4)
    .bezier(0.039, 0.038, 0.035, 0.039, 0.028, 0.0385, 3)
    .bezier(0.024, 0.037, 0.02, 0.037, 0.016, 0.0382, 3)
    .line(0, 0.0382)
    .done();
  const rivet = new THREE.Mesh(new THREE.LatheGeometry(rivetPts, 40), tabRimMat);
  rivet.position.set(0, 0, -0.02);
  lid.add(rivet);

  // штампованный алюминиевый ключ (stay-on tab): узкий носик, плечи, D-кольцо, окно заклёпки и завальцованный кант
  const { tabShape, fingerHole } = createStayOnTabShapes();
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 24,
  });
  tabGeo.rotateX(Math.PI / 2); // кольцо смотрит к +Z (к зрителю)
  tabGeo.translate(0, 0.026, 0);

  const outerRimPts = tabShape
    .getSpacedPoints(76)
    .map((pt) => new THREE.Vector3(pt.x, 0.0235, pt.y));
  const outerRimGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(outerRimPts, true),
    76,
    0.0072,
    10,
    true,
  );

  const innerRimPts = fingerHole
    .getSpacedPoints(48)
    .map((pt) => new THREE.Vector3(pt.x, 0.0235, pt.y));
  const innerRimGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(innerRimPts, true),
    48,
    0.0058,
    8,
    true,
  );

  // продольная выштамповка жёсткости на носике ключа
  const noseRibShape = roundedRectShape(-0.044, -0.128, 0.088, 0.056, 0.024);
  const noseRibHole = new THREE.Path();
  noseRibHole.absellipse(0, -0.1, 0.026, 0.014, 0, Math.PI * 2, true);
  noseRibShape.holes.push(noseRibHole);
  const noseRibGeo = new THREE.ExtrudeGeometry(noseRibShape, {
    depth: 0.003,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 16,
  });
  noseRibGeo.rotateX(Math.PI / 2);
  noseRibGeo.translate(0, 0.029, 0);

  const tabPivot = new THREE.Group();
  tabPivot.position.set(0, 0, -0.02);
  lid.add(tabPivot);
  tabPivot.add(new THREE.Mesh(tabGeo, alu));
  tabPivot.add(new THREE.Mesh(outerRimGeo, tabRimMat));
  tabPivot.add(new THREE.Mesh(innerRimGeo, tabRimMat));
  tabPivot.add(new THREE.Mesh(noseRibGeo, tabRimMat));

  // ---- капли ----
  const drops = createDroplets({ count: dropCount, radius: R });
  can.add(drops.mesh);

  // ---- фонтан пузырьков при открытии ----
  const burst = createBurst(90, pixelRatio);
  burst.points.position.set(0, LID_Y + 0.02, -0.26);
  can.add(burst.points);

  let opened = false;
  function open() {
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

function createProfile(r0, y0) {
  const pts = [new THREE.Vector2(r0, y0)];
  let cr = r0;
  let cy = y0;
  return {
    line(r, y) {
      pts.push(new THREE.Vector2(r, y));
      cr = r;
      cy = y;
      return this;
    },
    bezier(c1r, c1y, c2r, c2y, r, y, steps = 8) {
      const rStart = cr;
      const yStart = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const m2 = mt * mt;
        const t2 = t * t;
        pts.push(
          new THREE.Vector2(
            m2 * mt * rStart + 3 * m2 * t * c1r + 3 * mt * t2 * c2r + t2 * t * r,
            m2 * mt * yStart + 3 * m2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * y,
          ),
        );
      }
      cr = r;
      cy = y;
      return this;
    },
    arc(cx, cy0, radius, a0, a1, steps = 8) {
      for (let i = 1; i <= steps; i++) {
        const a = a0 + (a1 - a0) * (i / steps);
        cr = cx + Math.cos(a) * radius;
        cy = cy0 + Math.sin(a) * radius;
        pts.push(new THREE.Vector2(cr, cy));
      }
      return this;
    },
    done() {
      return pts;
    },
  };
}

function createStayOnTabShapes() {
  const tabShape = new THREE.Shape();
  tabShape.moveTo(0, -0.162);
  tabShape.bezierCurveTo(0.06, -0.162, 0.1, -0.136, 0.104, -0.09);
  tabShape.bezierCurveTo(0.108, -0.046, 0.115, -0.02, 0.14, 0.024);
  tabShape.bezierCurveTo(0.16, 0.058, 0.164, 0.106, 0.164, 0.224);
  tabShape.bezierCurveTo(0.164, 0.35, 0.11, 0.428, 0, 0.428);
  tabShape.bezierCurveTo(-0.11, 0.428, -0.164, 0.35, -0.164, 0.224);
  tabShape.bezierCurveTo(-0.164, 0.106, -0.16, 0.058, -0.14, 0.024);
  tabShape.bezierCurveTo(-0.115, -0.02, -0.108, -0.046, -0.104, -0.09);
  tabShape.bezierCurveTo(-0.1, -0.136, -0.06, -0.162, 0, -0.162);

  // D-образное отверстие под палец
  const fingerHole = new THREE.Path();
  fingerHole.moveTo(0, 0.118);
  fingerHole.bezierCurveTo(-0.072, 0.118, -0.102, 0.142, -0.106, 0.214);
  fingerHole.bezierCurveTo(-0.11, 0.302, -0.07, 0.36, 0, 0.36);
  fingerHole.bezierCurveTo(0.07, 0.36, 0.11, 0.302, 0.106, 0.214);
  fingerHole.bezierCurveTo(0.102, 0.142, 0.072, 0.118, 0, 0.118);
  tabShape.holes.push(fingerHole);

  // центральное окно под заклёпку и неподвижный язычок
  const rivetHole = new THREE.Path();
  rivetHole.moveTo(0, -0.052);
  rivetHole.bezierCurveTo(-0.046, -0.052, -0.062, -0.03, -0.062, 0.004);
  rivetHole.bezierCurveTo(-0.062, 0.04, -0.044, 0.058, 0, 0.058);
  rivetHole.bezierCurveTo(0.044, 0.058, 0.062, 0.04, 0.062, 0.004);
  rivetHole.bezierCurveTo(0.062, -0.03, 0.046, -0.052, 0, -0.052);
  tabShape.holes.push(rivetHole);

  return { tabShape, fingerHole };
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
