import * as THREE from 'three';

const bubbleFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float ring = smoothstep(0.5, 0.42, d) * smoothstep(0.2, 0.44, d);
    float hl = smoothstep(0.13, 0.0, length(c - vec2(-0.14, -0.14)));
    float a = (ring * 0.65 + hl * 0.9 + 0.06) * vAlpha;
    gl_FragColor = vec4(uColor, a);
  }
`;

/** Пузырьки, поднимающиеся на фоне. Позиция считается целиком в шейдере. */
export function createBubbles(count = 260, pixelRatio = 1) {
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = Math.random() * 18;
    pos[i * 3 + 2] = -7 + Math.random() * 9;
    size[i] = 3 + Math.pow(Math.random(), 3) * 16;
    speed[i] = 0.25 + Math.random() * 0.8;
    phase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uColor: { value: new THREE.Color('#ffffff') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScroll;
      uniform float uPixelRatio;
      attribute float aSize;
      attribute float aSpeed;
      attribute float aPhase;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float H = 18.0;
        p.y = mod(p.y + uTime * aSpeed + uScroll * aSpeed * 1.5, H) - H * 0.5;
        p.x += sin(uTime * 0.9 + aPhase) * 0.18;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (18.0 / -mv.z);
        vAlpha = smoothstep(H * 0.5, H * 0.32, abs(p.y));
      }
    `,
    fragmentShader: bubbleFrag,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = -1;
  return { points, uniforms };
}

/** Фонтан пузырьков из открытой банки. Запуск: burst.fire(). */
export function createBurst(count = 90, pixelRatio = 1) {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const delay = new Float32Array(count);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 0.2;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
    const a = Math.random() * Math.PI * 2;
    const spread = Math.random() * 0.9;
    vel[i * 3] = Math.cos(a) * spread;
    vel[i * 3 + 1] = 2.2 + Math.random() * 2.6;
    vel[i * 3 + 2] = Math.sin(a) * spread;
    delay[i] = Math.random() * 0.5;
    size[i] = 2 + Math.random() * 7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

  const uniforms = {
    uT: { value: 99 },
    uPixelRatio: { value: pixelRatio },
    uColor: { value: new THREE.Color('#ffffff') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uT;
      uniform float uPixelRatio;
      attribute vec3 aVel;
      attribute float aDelay;
      attribute float aSize;
      varying float vAlpha;
      void main() {
        float t = max(uT - aDelay, 0.0);
        vec3 p = position + aVel * t + vec3(0.0, -3.2, 0.0) * 0.5 * t * t;
        vAlpha = (uT > aDelay ? 1.0 : 0.0) * (1.0 - smoothstep(0.7, 1.5, t));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (12.0 / -mv.z);
      }
    `,
    fragmentShader: bubbleFrag,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  let start = -1;
  return {
    points,
    uniforms,
    fire(now) {
      start = now;
    },
    update(now) {
      uniforms.uT.value = start < 0 ? 99 : now - start;
    },
  };
}
