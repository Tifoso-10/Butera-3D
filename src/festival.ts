import * as THREE from 'three';
import { createLabel, mapData } from './world';

export interface Festival {
  center: THREE.Vector3;
}

function getCenter(points: number[][]): [number, number] {
  return points.reduce<[number, number]>(
    (sum, point) => [sum[0] + point[0] / points.length, sum[1] + point[1] / points.length],
    [0, 0],
  );
}

export function createFestival(scene: THREE.Scene): Festival {
  const square = mapData.squares.find((entry) => entry.name === 'Piazza San Rocco') || mapData.squares[0];
  const center = getCenter(square.points);
  const group = new THREE.Group();
  group.position.set(center[0], 0, center[1]);
  scene.add(group);

  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.8 });
  const lightColors = ['#f59e0b', '#dc2626', '#2563eb', '#16a34a'];

  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    const x = Math.cos(angle) * 8;
    const z = Math.sin(angle) * 8;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.12), poleMaterial);
    pole.position.set(x, 1.5, z);
    group.add(pole);

    const color = lightColors[index % lightColors.length];
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 12, 12),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 }),
    );
    bulb.position.set(x, 3.2, z);
    group.add(bulb);
  }

  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.5, 3),
    new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.9 }),
  );
  stage.position.y = 0.25;
  stage.castShadow = true;
  group.add(stage);

  for (const x of [-2.4, 2.4]) {
    const speaker = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.4, 0.8),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 }),
    );
    speaker.position.set(x, 1.2, 0);
    speaker.castShadow = true;
    group.add(speaker);
  }

  const label = createLabel('Festa di San Rocco');
  label.position.set(center[0], 5, center[1]);
  label.scale.set(18, 4.5, 1);
  scene.add(label);

  const light = new THREE.PointLight('#f59e0b', 20, 30);
  light.position.set(center[0], 4, center[1]);
  scene.add(light);

  return { center: new THREE.Vector3(center[0], 0, center[1]) };
}
