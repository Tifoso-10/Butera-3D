import * as THREE from 'three';
import { createLabel, mapData } from './world';

export interface Mission {
  id: string;
  title: string;
  description: string;
  x: number;
  z: number;
  radius: number;
  completed: boolean;
  marker: THREE.Sprite;
}

function getCenter(points: number[][]): [number, number] {
  return points.reduce<[number, number]>(
    (sum, point) => [sum[0] + point[0] / points.length, sum[1] + point[1] / points.length],
    [0, 0],
  );
}

export function createMissions(scene: THREE.Scene): Mission[] {
  const definitions = [
    { id: 'piazza-sicilia', title: 'A Piazza Sicilia', description: 'Va a Piazza Sicilia.', square: 'Piazza Sicilia' },
    { id: 'piazza-san-rocco', title: 'A Piazza San Rocco', description: 'Va a Piazza San Rocco.', square: 'Piazza San Rocco' },
    { id: 'mercato', title: 'Al mercato', description: 'Vasi al mercato in Piazza Europa.', square: 'Piazza Europa' },
  ];

  return definitions.map((definition) => {
    const square = mapData.squares.find((entry) => entry.name === definition.square);
    if (!square) {
      throw new Error(`Missing mission square: ${definition.square}`);
    }
    const [x, z] = getCenter(square.points);
    const marker = createLabel(`Missione: ${definition.title}`);
    marker.position.set(x, 6, z);
    marker.scale.set(18, 4.5, 1);
    scene.add(marker);
    return {
      id: definition.id,
      title: definition.title,
      description: definition.description,
      x,
      z,
      radius: 18,
      completed: false,
      marker,
    };
  });
}

export function getActiveMission(missions: Mission[]): Mission | undefined {
  return missions.find((mission) => !mission.completed);
}

export function checkMissions(missions: Mission[], position: THREE.Vector3): Mission | undefined {
  for (const mission of missions) {
    if (!mission.completed && Math.hypot(position.x - mission.x, position.z - mission.z) < mission.radius) {
      mission.completed = true;
      mission.marker.visible = false;
      return mission;
    }
  }
  return undefined;
}
