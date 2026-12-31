import * as THREE from 'three';
import rawMapData from './data/butera-map.json';

interface Road {
  id: number;
  type: string;
  name: string | null;
  width: number;
  points: number[][];
}

interface Building {
  id: number;
  name: string | null;
  type: string;
  height: number;
  points: number[][];
}

interface Square {
  id: number;
  name: string;
  points: number[][];
}

interface Poi {
  id: number;
  name: string;
  category: string;
  x: number;
  z: number;
}

interface MapData {
  attribution: string;
  source: string;
  center: { lat: number; lon: number };
  spawn: number[];
  roads: Road[];
  buildings: Building[];
  squares: Square[];
  pois: Poi[];
}

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const mapData = rawMapData as unknown as MapData;

function shapeFromPoints(points: number[][]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], -points[0][1]);
  for (const point of points.slice(1)) {
    shape.lineTo(point[0], -point[1]);
  }
  shape.closePath();
  return shape;
}

function createRoadGeometry(points: number[][], width: number): THREE.BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];

  for (let index = 0; index < points.length; index += 1) {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const point = points[index];
    const dx = next[0] - previous[0];
    const dz = next[1] - previous[1];
    const length = Math.hypot(dx, dz) || 1;
    const offsetX = (-dz / length) * (width / 2);
    const offsetZ = (dx / length) * (width / 2);

    vertices.push(
      point[0] + offsetX, 0.02, point[1] + offsetZ,
      point[0] - offsetX, 0.02, point[1] - offsetZ,
    );

    if (index < points.length - 1) {
      const vertex = index * 2;
      indices.push(vertex, vertex + 2, vertex + 1, vertex + 1, vertex + 2, vertex + 3);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas context unavailable');
  }

  context.fillStyle = 'rgba(17, 24, 39, 0.82)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  context.lineWidth = 4;
  context.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  context.font = '600 42px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffffff';
  context.fillText(text, canvas.width / 2, canvas.height / 2, 480);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  }));
  sprite.scale.set(16, 4, 1);
  return sprite;
}

export function createWorld(scene: THREE.Scene): Collider[] {
  scene.background = new THREE.Color('#a8c4d8');
  scene.fog = new THREE.Fog('#d8c9b8', 120, 650);

  const hemisphereLight = new THREE.HemisphereLight('#dff1ff', '#6b5d4f', 2.2);
  scene.add(hemisphereLight);

  const sun = new THREE.DirectionalLight('#fff1d6', 3);
  sun.position.set(120, 180, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -400;
  sun.shadow.camera.right = 400;
  sun.shadow.camera.top = 400;
  sun.shadow.camera.bottom = -400;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 800;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, 2200),
    new THREE.MeshStandardMaterial({ color: '#7f7668', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);

  const squareMaterial = new THREE.MeshStandardMaterial({ color: '#c7b18d', roughness: 0.95 });
  for (const square of mapData.squares) {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapeFromPoints(square.points)), squareMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.04;
    mesh.receiveShadow = true;
    scene.add(mesh);

    const center = square.points.reduce(
      (sum, point) => [sum[0] + point[0] / square.points.length, sum[1] + point[1] / square.points.length],
      [0, 0],
    );
    const label = createLabel(square.name);
    label.position.set(center[0], 3, center[1]);
    scene.add(label);
  }

  const roadMaterial = new THREE.MeshStandardMaterial({ color: '#414247', roughness: 0.96 });
  const pathMaterial = new THREE.MeshStandardMaterial({ color: '#b7a98e', roughness: 1 });
  for (const road of mapData.roads) {
    const isPath = ['footway', 'steps', 'pedestrian'].includes(road.type);
    const mesh = new THREE.Mesh(createRoadGeometry(road.points, road.width), isPath ? pathMaterial : roadMaterial);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const wallColors = ['#d9c7a3', '#e6d3b3', '#c9b18c', '#e2c6a0', '#d6b98f', '#cbb79a'];
  const wallMaterials = wallColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  const roofMaterial = new THREE.MeshStandardMaterial({ color: '#8a5a44', roughness: 0.95 });
  const colliders: Collider[] = [];

  for (const building of mapData.buildings) {
    const geometry = new THREE.ExtrudeGeometry(shapeFromPoints(building.points), {
      depth: building.height,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geometry,
      [roofMaterial, wallMaterials[building.id % wallMaterials.length]],
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    const xs = building.points.map((point) => point[0]);
    const zs = building.points.map((point) => point[1]);
    colliders.push({
      minX: Math.min(...xs) - 0.4,
      maxX: Math.max(...xs) + 0.4,
      minZ: Math.min(...zs) - 0.4,
      maxZ: Math.max(...zs) + 0.4,
    });
  }

  for (const poi of mapData.pois) {
    const label = createLabel(poi.name);
    label.position.set(poi.x, 5, poi.z);
    scene.add(label);
  }

  return colliders;
}

export function getSpawn(): THREE.Vector3 {
  return new THREE.Vector3(mapData.spawn[0], 1.7, mapData.spawn[1]);
}

export function isBlocked(colliders: Collider[], x: number, z: number): boolean {
  return colliders.some((collider) => (
    x > collider.minX && x < collider.maxX && z > collider.minZ && z < collider.maxZ
  ));
}

export function getLocationName(x: number, z: number): string {
  let nearestName = '';
  let nearestDistance = 40;

  const consider = (name: string, centerX: number, centerZ: number) => {
    const distance = Math.hypot(x - centerX, z - centerZ);
    if (distance < nearestDistance) {
      nearestName = name;
      nearestDistance = distance;
    }
  };

  for (const poi of mapData.pois) {
    consider(poi.name, poi.x, poi.z);
  }

  for (const square of mapData.squares) {
    const center = square.points.reduce(
      (sum, point) => [sum[0] + point[0] / square.points.length, sum[1] + point[1] / square.points.length],
      [0, 0],
    );
    consider(square.name, center[0], center[1]);
  }

  return nearestName || 'Butera';
}
