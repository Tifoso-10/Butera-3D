import * as THREE from 'three';
import { createLabel, mapData } from './world';

interface StallConfig {
  offset: [number, number];
  color: string;
  label: string;
  produce: string;
}

export interface Market {
  center: THREE.Vector3;
}

function getCenter(points: number[][]): [number, number] {
  return points.reduce<[number, number]>(
    (sum, point) => [sum[0] + point[0] / points.length, sum[1] + point[1] / points.length],
    [0, 0],
  );
}

function createStall(config: StallConfig): THREE.Group {
  const group = new THREE.Group();
  const woodMaterial = new THREE.MeshStandardMaterial({ color: '#7c4a21', roughness: 0.9 });
  const canopyMaterial = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.8 });
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
  const crateMaterial = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.95 });
  const produceMaterial = new THREE.MeshStandardMaterial({ color: config.produce, roughness: 0.65 });

  const table = new THREE.Mesh(new THREE.BoxGeometry(4, 0.25, 2), woodMaterial);
  table.position.y = 1;
  table.castShadow = true;
  group.add(table);

  for (const x of [-1.8, 1.8]) {
    for (const z of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 0.15), woodMaterial);
      leg.position.set(x, 0.5, z);
      group.add(leg);

      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.12), woodMaterial);
      pole.position.set(x, 1.5, z);
      pole.castShadow = true;
      group.add(pole);
    }
  }

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 2.4), canopyMaterial);
  canopy.position.y = 3.1;
  canopy.castShadow = true;
  group.add(canopy);

  for (let x = -1.8; x <= 1.8; x += 0.9) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 2.42), stripeMaterial);
    stripe.position.set(x, 3.22, 0);
    group.add(stripe);
  }

  const crateGeometry = new THREE.BoxGeometry(1.1, 0.25, 0.8);
  const produceGeometry = new THREE.SphereGeometry(0.13, 8, 8);
  for (const x of [-1.2, 0, 1.2]) {
    const crate = new THREE.Mesh(crateGeometry, crateMaterial);
    crate.position.set(x, 1.25, 0);
    crate.castShadow = true;
    group.add(crate);

    for (const dx of [-0.25, 0, 0.25]) {
      for (const dz of [-0.18, 0.18]) {
        const produce = new THREE.Mesh(produceGeometry, produceMaterial);
        produce.position.set(x + dx, 1.45, dz);
        produce.castShadow = true;
        group.add(produce);
      }
    }
  }

  return group;
}

export function createMarket(scene: THREE.Scene): Market {
  const square = mapData.squares.find((entry) => entry.name === 'Piazza Europa') || mapData.squares[0];
  const center = getCenter(square.points);
  const configs: StallConfig[] = [
    { offset: [-8, 0], color: '#dc2626', label: 'Frutta', produce: '#f59e0b' },
    { offset: [0, 8], color: '#16a34a', label: 'Verdura', produce: '#22c55e' },
    { offset: [8, 0], color: '#f59e0b', label: 'Mercato', produce: '#ef4444' },
  ];

  for (const config of configs) {
    const stall = createStall(config);
    stall.position.set(center[0] + config.offset[0], 0, center[1] + config.offset[1]);
    scene.add(stall);

    const label = createLabel(config.label);
    label.position.set(stall.position.x, 4.4, stall.position.z);
    label.scale.set(10, 2.5, 1);
    scene.add(label);
  }

  return { center: new THREE.Vector3(center[0], 0, center[1]) };
}
