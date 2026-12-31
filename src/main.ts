import * as THREE from 'three';
import './style.css';
import { createWorld, getLocationName, getSpawn, isBlocked } from './world';

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing element: ${selector}`);
  }
  return element;
}

const app = requiredElement<HTMLDivElement>('#app');
const startScreen = requiredElement<HTMLDivElement>('#start-screen');
const startButton = requiredElement<HTMLButtonElement>('#start-button');
const locationElement = requiredElement<HTMLDivElement>('#location');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const colliders = createWorld(scene);
camera.position.copy(getSpawn());

const keys = new Set<string>();
const clock = new THREE.Clock();
let yaw = 0;
let pitch = 0;
let started = false;
let locationTimer = 0;

startButton.addEventListener('click', () => {
  started = true;
  startScreen.classList.add('hidden');
  renderer.domElement.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  if (!started) {
    return;
  }
  const locked = document.pointerLockElement === renderer.domElement;
  startScreen.classList.toggle('hidden', locked);
  if (!locked) {
    startButton.textContent = 'Fortsetzen';
  }
});

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== renderer.domElement) {
    return;
  }
  yaw -= event.movementX * 0.002;
  pitch -= event.movementY * 0.002;
  pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
});

window.addEventListener('keydown', (event) => {
  keys.add(event.code);
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  if (document.pointerLockElement === renderer.domElement) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const movement = new THREE.Vector3();

    if (keys.has('KeyW')) movement.add(forward);
    if (keys.has('KeyS')) movement.sub(forward);
    if (keys.has('KeyD')) movement.add(right);
    if (keys.has('KeyA')) movement.sub(right);

    if (movement.lengthSq() > 0) {
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 10 : 6;
      movement.normalize().multiplyScalar(speed * delta);
      const nextX = camera.position.x + movement.x;
      const nextZ = camera.position.z + movement.z;
      if (!isBlocked(colliders, nextX, camera.position.z)) {
        camera.position.x = nextX;
      }
      if (!isBlocked(colliders, camera.position.x, nextZ)) {
        camera.position.z = nextZ;
      }
    }
  }

  camera.rotation.x = pitch;
  camera.rotation.y = yaw;
  locationTimer += delta;
  if (locationTimer > 0.5) {
    locationElement.textContent = getLocationName(camera.position.x, camera.position.z);
    locationTimer = 0;
  }

  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
