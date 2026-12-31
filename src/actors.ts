import * as THREE from 'three';
import { mapData } from './world';

interface Route {
  points: number[][];
  lengths: number[];
  total: number;
  closed: boolean;
}

interface Actor {
  group: THREE.Group;
  route: Route;
  distance: number;
  speed: number;
  direction: number;
  elapsed: number;
  phase: number;
  wheels: THREE.Mesh[];
  legs: THREE.Mesh[];
}

function createRoute(points: number[][], closed: boolean): Route {
  const routePoints = closed && points.length > 2 ? [...points, points[0]] : points;
  const lengths = [0];
  let total = 0;

  for (let index = 1; index < routePoints.length; index += 1) {
    total += Math.hypot(
      routePoints[index][0] - routePoints[index - 1][0],
      routePoints[index][1] - routePoints[index - 1][1],
    );
    lengths.push(total);
  }

  return { points: routePoints, lengths, total, closed };
}

function sampleRoute(route: Route, distance: number) {
  if (route.total === 0) {
    return { x: route.points[0][0], z: route.points[0][1], dx: 0, dz: 1 };
  }

  let currentDistance = distance;
  if (route.closed) {
    currentDistance = ((currentDistance % route.total) + route.total) % route.total;
  } else {
    currentDistance = THREE.MathUtils.clamp(currentDistance, 0, route.total);
  }

  let index = 1;
  while (index < route.lengths.length - 1 && route.lengths[index] < currentDistance) {
    index += 1;
  }

  const start = route.points[index - 1];
  const end = route.points[index];
  const segmentLength = route.lengths[index] - route.lengths[index - 1] || 1;
  const ratio = (currentDistance - route.lengths[index - 1]) / segmentLength;
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz) || 1;

  return {
    x: THREE.MathUtils.lerp(start[0], end[0], ratio),
    z: THREE.MathUtils.lerp(start[1], end[1], ratio),
    dx: dx / length,
    dz: dz / length,
  };
}

function createCar(color: string) {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 });
  const glassMaterial = new THREE.MeshStandardMaterial({ color: '#172554', roughness: 0.2, metalness: 0.4 });
  const tireMaterial = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 4), bodyMaterial);
  body.position.y = 0.65;
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.8), glassMaterial);
  cabin.position.set(0, 1.15, -0.2);
  cabin.castShadow = true;
  group.add(cabin);

  const wheelGeometry = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16);
  wheelGeometry.rotateZ(Math.PI / 2);
  for (const x of [-0.95, 0.95]) {
    for (const z of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(wheelGeometry, tireMaterial);
      wheel.position.set(x, 0.36, z);
      wheel.castShadow = true;
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  return { group, wheels };
}

function createPedestrian(color: string) {
  const group = new THREE.Group();
  const legs: THREE.Mesh[] = [];
  const clothMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.8 });
  const trouserMaterial = new THREE.MeshStandardMaterial({ color: '#27364a', roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.7, 4, 8), clothMaterial);
  body.position.y = 1.1;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), skinMaterial);
  head.position.y = 1.75;
  head.castShadow = true;
  group.add(head);

  for (const x of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.18), trouserMaterial);
    leg.position.set(x, 0.35, 0);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs };
}

function updateActor(actor: Actor, delta: number) {
  actor.elapsed += delta;
  actor.distance += actor.speed * delta * actor.direction;

  if (actor.route.closed) {
    actor.distance = ((actor.distance % actor.route.total) + actor.route.total) % actor.route.total;
  } else if (actor.distance > actor.route.total) {
    actor.distance = actor.route.total;
    actor.direction = -1;
  } else if (actor.distance < 0) {
    actor.distance = 0;
    actor.direction = 1;
  }

  const sample = sampleRoute(actor.route, actor.distance);
  actor.group.position.set(sample.x, 0, sample.z);
  actor.group.rotation.y = Math.atan2(
    sample.dx * actor.direction,
    sample.dz * actor.direction,
  );

  for (const wheel of actor.wheels) {
    wheel.rotation.x += delta * actor.speed * 2;
  }

  actor.legs.forEach((leg, index) => {
    leg.rotation.x = Math.sin(actor.elapsed * 8 + actor.phase + index * Math.PI) * 0.55;
  });
}

export function createActors(scene: THREE.Scene) {
  const actors: Actor[] = [];
  const roadRoutes = mapData.roads
    .filter((road) => ['secondary', 'tertiary', 'residential'].includes(road.type) && road.points.length > 4)
    .map((road) => createRoute(road.points, false))
    .filter((route) => route.total > 60)
    .sort((a, b) => b.total - a.total);

  if (roadRoutes.length > 0) {
    const carColors = ['#c0392b', '#2563eb', '#f59e0b'];
    carColors.forEach((color, index) => {
      const route = roadRoutes[index % roadRoutes.length];
      const { group, wheels } = createCar(color);
      scene.add(group);
      actors.push({
        group,
        route,
        distance: route.total * (0.15 + index * 0.25),
        speed: 5 + index,
        direction: 1,
        elapsed: 0,
        phase: index,
        wheels,
        legs: [],
      });
    });
  }

  const pedestrianRoutes = [
    ...mapData.squares.map((square) => ({ points: square.points, closed: true })),
    ...mapData.roads
      .filter((road) => road.type === 'footway' && road.points.length > 5)
      .map((road) => ({ points: road.points, closed: false })),
  ]
    .map((route) => createRoute(route.points, route.closed))
    .filter((route) => route.total > 15);

  if (pedestrianRoutes.length > 0) {
    const pedestrianColors = ['#dc2626', '#2563eb', '#16a34a', '#9333ea', '#ea580c', '#0891b2'];
    pedestrianColors.forEach((color, index) => {
      const route = pedestrianRoutes[index % pedestrianRoutes.length];
      const { group, legs } = createPedestrian(color);
      scene.add(group);
      actors.push({
        group,
        route,
        distance: route.total * (index / pedestrianColors.length),
        speed: 1.1 + (index % 3) * 0.2,
        direction: index % 2 === 0 ? 1 : -1,
        elapsed: 0,
        phase: index,
        wheels: [],
        legs,
      });
    });
  }

  return {
    update(delta: number) {
      for (const actor of actors) {
        updateActor(actor, delta);
      }
    },
  };
}
