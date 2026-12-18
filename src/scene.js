import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createScene(canvas) {
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const pixelRatio = Math.min(window.devicePixelRatio, mobile ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 10);

  // свет: ключевой + два цветных контровых, дающих яркий блик по краям банки
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(4, 6, 7);
  scene.add(key);
  const rimL = new THREE.DirectionalLight(0x9dff6b, 5);
  rimL.position.set(-7, 2, -4);
  scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0x9dff6b, 4);
  rimR.position.set(7, -1, -3);
  scene.add(rimR);

  const listeners = [];
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    listeners.forEach((fn) => fn());
  });

  return {
    renderer,
    scene,
    camera,
    lights: { key, rimL, rimR },
    mobile,
    pixelRatio,
    onResize: (fn) => listeners.push(fn),
  };
}
