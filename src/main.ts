import * as THREE from 'three';
import './style.css';
import { createActors } from './actors';
import { createFestival } from './festival';
import { createMarket } from './market';
import { checkMissions, createMissions, getActiveMission } from './missions';
import { createTouchControls } from './touch';
import { createWorld, getLocationName, getSpawn, isBlocked } from './world';

interface Character {
  id: string;
  name: string;
  color: string;
}

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing element: ${selector}`);
  }
  return element;
}

const app = requiredElement<HTMLDivElement>('#app');
const menuScreen = requiredElement<HTMLDivElement>('#menu-screen');
const characterScreen = requiredElement<HTMLDivElement>('#character-screen');
const pauseScreen = requiredElement<HTMLDivElement>('#pause-screen');
const playButton = requiredElement<HTMLButtonElement>('#play-button');
const confirmButton = requiredElement<HTMLButtonElement>('#confirm-character');
const resumeButton = requiredElement<HTMLButtonElement>('#resume-button');
const changeCharacterButton = requiredElement<HTMLButtonElement>('#change-character');
const characterList = requiredElement<HTMLDivElement>('#character-list');
const hud = requiredElement<HTMLDivElement>('#hud');
const crosshair = requiredElement<HTMLDivElement>('#crosshair');
const locationElement = requiredElement<HTMLDivElement>('#location');
const playerElement = requiredElement<HTMLDivElement>('#player-name');
const dialogueElement = requiredElement<HTMLDivElement>('#dialogue');
const missionElement = requiredElement<HTMLDivElement>('#mission');
const controlsElement = requiredElement<HTMLDivElement>('#controls');

const characters: Character[] = [
  { id: 'ninu', name: 'Ninu', color: '#f59e0b' },
  { id: 'maria', name: 'Maria', color: '#ec4899' },
  { id: 'giuseppe', name: 'Giuseppe', color: '#3b82f6' },
];

let selectedCharacter = characters[0];
let started = false;

characters.forEach((character, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `character-card${index === 0 ? ' selected' : ''}`;
  button.dataset.character = character.id;
  button.innerHTML = `
    <span class="character-avatar" style="background: ${character.color}"></span>
    <span class="character-info">
      <strong>${character.name}</strong>
      <small>Butera</small>
    </span>
  `;
  button.addEventListener('click', () => selectCharacter(character, button));
  characterList.appendChild(button);
});

playerElement.textContent = selectedCharacter.name;
playerElement.style.color = selectedCharacter.color;

playButton.addEventListener('click', () => {
  menuScreen.classList.add('hidden');
  characterScreen.classList.remove('hidden');
});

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
const actors = createActors(scene);
const market = createMarket(scene);
const festival = createFestival(scene);
const missions = createMissions(scene);
camera.position.copy(getSpawn());

const keys = new Set<string>();
const clock = new THREE.Clock();
let yaw = 0;
let pitch = 0;
let locationTimer = 0;
let messageOverride = '';
let messageOverrideTime = 0;

const touchControls = createTouchControls(
  (dx, dy) => {
    yaw -= dx * 0.005;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.005, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
  },
  () => {
    pauseScreen.classList.remove('hidden');
    hud.classList.add('hidden');
    crosshair.classList.add('hidden');
  },
);

if (touchControls.enabled) {
  controlsElement.textContent = 'Joystick: bewegen · Bildschirm ziehen: umsehen';
}

function selectCharacter(character: Character, selectedButton: HTMLButtonElement) {
  selectedCharacter = character;
  playerElement.textContent = character.name;
  playerElement.style.color = character.color;
  for (const card of characterList.querySelectorAll<HTMLButtonElement>('.character-card')) {
    card.classList.toggle('selected', card === selectedButton);
  }
}

function updateMissionElement() {
  const activeMission = getActiveMission(missions);
  missionElement.classList.toggle('hidden', !activeMission);
  if (activeMission) {
    missionElement.textContent = `Missione: ${activeMission.title} — ${activeMission.description}`;
  }
}

updateMissionElement();

confirmButton.addEventListener('click', () => {
  started = true;
  characterScreen.classList.add('hidden');
  if (touchControls.enabled) {
    touchControls.start();
    hud.classList.remove('hidden');
    crosshair.classList.remove('hidden');
  } else {
    renderer.domElement.requestPointerLock();
  }
});

resumeButton.addEventListener('click', () => {
  if (touchControls.enabled) {
    touchControls.start();
    pauseScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    crosshair.classList.remove('hidden');
  } else {
    renderer.domElement.requestPointerLock();
  }
});

changeCharacterButton.addEventListener('click', () => {
  started = false;
  touchControls.pause();
  if (!touchControls.enabled && document.pointerLockElement) {
    document.exitPointerLock();
  }
  pauseScreen.classList.add('hidden');
  characterScreen.classList.remove('hidden');
  hud.classList.add('hidden');
  crosshair.classList.add('hidden');
});

document.addEventListener('pointerlockchange', () => {
  if (!started || touchControls.enabled) {
    return;
  }
  const locked = document.pointerLockElement === renderer.domElement;
  hud.classList.toggle('hidden', !locked);
  crosshair.classList.toggle('hidden', !locked);
  pauseScreen.classList.toggle('hidden', locked);
  if (!locked) {
    keys.clear();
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
  actors.update(delta);
  messageOverrideTime = Math.max(0, messageOverrideTime - delta);

  const playing = touchControls.enabled
    ? touchControls.playing
    : document.pointerLockElement === renderer.domElement;

  if (playing) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const movement = new THREE.Vector3();

    if (keys.has('KeyW')) movement.add(forward);
    if (keys.has('KeyS')) movement.sub(forward);
    if (keys.has('KeyD')) movement.add(right);
    if (keys.has('KeyA')) movement.sub(right);

    if (touchControls.enabled) {
      movement.add(right.clone().multiplyScalar(touchControls.movement.x));
      movement.add(forward.clone().multiplyScalar(-touchControls.movement.y));
    }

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
    const location = getLocationName(camera.position.x, camera.position.z);
    locationElement.textContent = location;
    const completedMission = checkMissions(missions, camera.position);
    if (completedMission) {
      messageOverride = `Missione completata: ${completedMission.title}!`;
      messageOverrideTime = 4;
      updateMissionElement();
    }
    const nearMarket = Math.hypot(
      camera.position.x - market.center.x,
      camera.position.z - market.center.z,
    ) < 22;
    const nearFestival = Math.hypot(
      camera.position.x - festival.center.x,
      camera.position.z - festival.center.z,
    ) < 20;
    const dialogue = messageOverrideTime > 0
      ? messageOverride
      : nearMarket
        ? 'Mercato: frutta e verdura fresca!'
        : nearFestival
          ? 'Festa di San Rocco! Musica e allegria.'
          : location.includes('Piazza') || location.includes('Largo')
            ? 'Ciao! Benvenuti a Butera.'
            : '';
    dialogueElement.textContent = dialogue;
    dialogueElement.classList.toggle('hidden', !dialogue);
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
