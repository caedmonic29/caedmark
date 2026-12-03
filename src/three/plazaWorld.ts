import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import { createPlazaBillboard, type PlazaBillboard } from './plazaBillboard';
import { createPlazaBuildings, type OutdoorDoorEntry } from './plazaBuildings';
import type { Collider } from './types';

export interface PlazaLandmark {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface PlazaWorld {
  group: THREE.Group;
  walkableMeshes: THREE.Object3D[];
  colliders: Collider[];
  landmarks: PlazaLandmark[];
  doors: OutdoorDoorEntry[];
  billboard: PlazaBillboard;
  lampLights: THREE.PointLight[];
  maxPlayableRadius: number;
  groundHeightAt: (x: number, z: number) => number;
  showDestinationMarker: (x: number, z: number) => void;
  hideDestinationMarker: () => void;
  update: (dt: number, elapsed: number, isNearBillboard?: boolean) => void;
  dispose: () => void;
}

export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Central monumental fountain terrace (r <= 10.6m)
  if (r <= 9.7) return 0.24;
  if (r <= 10.5) return 0.12;

  // Four cardinal colonnade pavilion plinths
  const onNorthSouthDeck = Math.abs(x) <= 6.8 && Math.abs(Math.abs(z) - 24.5) <= 3.6;
  const onEastWestDeck = Math.abs(z) <= 6.8 && Math.abs(Math.abs(x) - 24.5) <= 3.6;
  if (onNorthSouthDeck || onEastWestDeck) return 0.2;

  // Building forecourts & entrance decks (NW School, NE CLM2 Math Center, SE Game Center)
  const checkBuildingHeight = (bx: number, bz: number, id: 'school' | 'math' | 'game'): number | null => {
    const dist = Math.hypot(x - bx, z - bz);
    if (dist > 12.2) return null;
    const rotY = Math.atan2(-bx, -bz);
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const dx = x - bx;
    const dz = z - bz;
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;

    if (id === 'school') {
      if (Math.abs(lx) <= 3.1 && lz >= 3.65 && lz <= 5.05) return 0.34;
      if (Math.abs(lx) <= 3.4 && lz >= 3.9 && lz <= 5.9) return 0.18;
      if (Math.abs(lx) <= 7.6 && lz >= -5.25 && lz <= 9.25) return 0.02;
    } else if (id === 'math') {
      if (Math.abs(lx) <= 7.6 && lz >= -4.9 && lz <= 5.7) return 0.28;
      if (Math.abs(lx) <= 4.2 && lz >= 5.5 && lz <= 6.8) return 0.15;
      if (Math.abs(lx) <= 8.4 && lz >= -5.5 && lz <= 9.5) return 0.02;
    } else {
      if (Math.abs(lx) <= 7.3 && lz >= -4.7 && lz <= 5.1) return 0.28;
      if (Math.abs(lx) <= 4.1 && lz >= 5.0 && lz <= 6.3) return 0.15;
      if (Math.abs(lx) <= 7.8 && lz >= -5.25 && lz <= 9.25) return 0.02;
    }
    return null;
  };

  const schoolH = checkBuildingHeight(-28, -28, 'school');
  if (schoolH !== null) return schoolH;
  const mathH = checkBuildingHeight(28, -28, 'math');
  if (mathH !== null) return mathH;
  const gameH = checkBuildingHeight(28, 28, 'game');
  if (gameH !== null) return gameH;

  // Main paved promenade
  if (r <= 33.0) return 0.0;

  // Outer parkland lawn with subtle terraced slope
  if (r <= 34.0) return -0.08;
  return -0.16;
}

export function createPlazaWorld(
  materials: MaterialLibrary,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): PlazaWorld {
  const group = new THREE.Group();
  group.name = 'CaedPlazaWorld';

  const walkableMeshes: THREE.Object3D[] = [];
  const colliders: Collider[] = [];
  const lampLights: THREE.PointLight[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMaterials.push(m);
    return m;
  };

  // =========================================================================
  // 1. CONTINUOUS OUTDOOR TERRAIN & MAIN PLAZA FLOOR (No Floating Void Box)
  // =========================================================================
  // Rolling parkland grass extending well into horizon fog
  const outerTerrainGeo = trackGeo(new THREE.CircleGeometry(140, 72));
  outerTerrainGeo.rotateX(-Math.PI / 2);
  const outerTerrain = new THREE.Mesh(outerTerrainGeo, materials.grass);
  outerTerrain.position.y = -0.16;
  outerTerrain.receiveShadow = true;
  group.add(outerTerrain);
  walkableMeshes.push(outerTerrain);

  // Subtle perimeter parkland berms beyond the plaza & cleared from all buildings/walkways
  const bermMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a7a42'),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const bldgClearCenters: [number, number][] = [
    [-28, -28],
    [28, -28],
    [28, 28],
  ];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.18;
    const baseRadius = 10 + (i % 4) * 2;
    const maxHoriz = baseRadius * 1.35;
    let dist = 66 + (i % 3) * 10;

    let hx = Math.cos(angle) * dist;
    let hz = Math.sin(angle) * dist;
    while (dist < 118) {
      const clearsPlaza = dist - maxHoriz >= 46;
      const clearsWalkway = Math.abs(hx) >= maxHoriz + 3.8 && Math.abs(hz) >= maxHoriz + 3.8;
      const clearsBuildings = bldgClearCenters.every(
        ([bx, bz]) => Math.hypot(hx - bx, hz - bz) >= maxHoriz + 15.5,
      );
      if (clearsPlaza && clearsWalkway && clearsBuildings) break;
      dist += 6;
      hx = Math.cos(angle) * dist;
      hz = Math.sin(angle) * dist;
    }

    const hillGeo = trackGeo(new THREE.SphereGeometry(baseRadius, 20, 12));
    hillGeo.scale(1.35, 0.22, 1.15);
    const hill = new THREE.Mesh(hillGeo, bermMat);
    hill.position.set(hx, -0.55, hz);
    hill.rotation.y = angle;
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Main Plaza Stone Promenade Slab (r = 33m, y = 0.0)
  const plazaSlabGeo = trackGeo(new THREE.CylinderGeometry(33.2, 33.6, 0.24, 64));
  const plazaSlab = new THREE.Mesh(plazaSlabGeo, materials.paving);
  plazaSlab.position.y = -0.12; // Top sits flush at y = 0.0
  plazaSlab.receiveShadow = true;
  group.add(plazaSlab);
  walkableMeshes.push(plazaSlab);

  // Dark basalt outer ring curb
  const outerCurbGeo = trackGeo(new THREE.RingGeometry(32.4, 33.4, 64));
  outerCurbGeo.rotateX(-Math.PI / 2);
  const outerCurb = new THREE.Mesh(outerCurbGeo, materials.darkBasalt);
  outerCurb.position.y = 0.015;
  outerCurb.receiveShadow = true;
  group.add(outerCurb);

  // Cardinal avenue walkways extending into parkland
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const pathGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.14, 18));
    const pathMesh = new THREE.Mesh(pathGeo, materials.terraceStone);
    pathMesh.position.set(Math.sin(angle) * 41, -0.14, Math.cos(angle) * 41);
    pathMesh.rotation.y = angle;
    pathMesh.receiveShadow = true;
    group.add(pathMesh);
    walkableMeshes.push(pathMesh);
  }

  // Central Stepped Terrace (2 concentric architectural risers at y=0.12 and y=0.24)
  const stepLower = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(10.5, 10.65, 0.12, 48)),
    materials.terraceStone,
  );
  stepLower.position.y = 0.06;
  stepLower.receiveShadow = true;
  group.add(stepLower);
  walkableMeshes.push(stepLower);

  const stepUpper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(9.7, 9.82, 0.12, 48)),
    materials.terraceStone,
  );
  stepUpper.position.y = 0.18;
  stepUpper.receiveShadow = true;
  group.add(stepUpper);
  walkableMeshes.push(stepUpper);

  // Radial basalt inlay ring on terrace
  const inlayRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b4046'),
      roughness: 0.65,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const inlayRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(7.2, 7.55, 48)),
    inlayRingMat,
  );
  inlayRing.rotation.x = -Math.PI / 2;
  inlayRing.position.y = 0.245;
  inlayRing.receiveShadow = true;
  group.add(inlayRing);

  // =========================================================================
  // 2. CENTRAL MONUMENTAL FOUNTAIN (Composite 9-Part Lathe & Particle Rig)
  // =========================================================================
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.24, 0);
  group.add(fountainGroup);

  // Lathe profile for carved limestone outer basin wall
  const basinProfile = [
    new THREE.Vector2(3.6, 0.0),
    new THREE.Vector2(4.4, 0.0),
    new THREE.Vector2(4.45, 0.18),
    new THREE.Vector2(4.28, 0.56),
    new THREE.Vector2(4.52, 0.64),
    new THREE.Vector2(4.52, 0.74),
    new THREE.Vector2(3.98, 0.74),
    new THREE.Vector2(3.92, 0.18),
    new THREE.Vector2(0.0, 0.18),
  ];
  const basinGeo = trackGeo(new THREE.LatheGeometry(basinProfile, 40));
  const basinMesh = new THREE.Mesh(basinGeo, materials.terraceStone);
  basinMesh.castShadow = true;
  basinMesh.receiveShadow = true;
  fountainGroup.add(basinMesh);

  // Dark basalt pool interior floor
  const poolFloor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(3.95, 36)),
    materials.darkBasalt,
  );
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.position.y = 0.21;
  poolFloor.receiveShadow = true;
  fountainGroup.add(poolFloor);

  // Subtle brass accent rim inside pool
  const brassPoolRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.1, 0.045, 10, 48)),
    materials.brushedBrass,
  );
  brassPoolRing.rotation.x = Math.PI / 2;
  brassPoolRing.position.y = 0.48;
  fountainGroup.add(brassPoolRing);

  // Central carved pedestal + upper bowl
  const pedestalProfile = [
    new THREE.Vector2(0.0, 0.18),
    new THREE.Vector2(1.05, 0.18),
    new THREE.Vector2(0.95, 0.55),
    new THREE.Vector2(0.58, 0.85),
    new THREE.Vector2(0.46, 1.55),
    new THREE.Vector2(0.65, 1.85),
    new THREE.Vector2(1.65, 2.2),
    new THREE.Vector2(1.72, 2.34),
    new THREE.Vector2(1.38, 2.34),
    new THREE.Vector2(0.42, 2.15),
    new THREE.Vector2(0.32, 2.85),
    new THREE.Vector2(0.14, 3.15),
    new THREE.Vector2(0.0, 3.22),
  ];
  const pedestalMesh = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(pedestalProfile, 32)),
    materials.terraceStone,
  );
  pedestalMesh.castShadow = true;
  pedestalMesh.receiveShadow = true;
  fountainGroup.add(pedestalMesh);

  // Brushed bronze finial spire
  const finial = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.18, 0.65, 16)),
    materials.brushedBrass,
  );
  finial.position.y = 3.5;
  finial.castShadow = true;
  fountainGroup.add(finial);

  // Lower & Upper Shimmering Water Surfaces
  const lowerWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(3.96, 40)),
    materials.waterSurface,
  );
  lowerWater.rotation.x = -Math.PI / 2;
  lowerWater.position.y = 0.56;
  lowerWater.renderOrder = 2;
  fountainGroup.add(lowerWater);

  const upperWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.42, 28)),
    materials.waterSurface,
  );
  upperWater.rotation.x = -Math.PI / 2;
  upperWater.position.y = 2.26;
  upperWater.renderOrder = 2;
  fountainGroup.add(upperWater);

  // Animated Water Droplet Jets (InstancedMesh)
  const DROPLET_COUNT = 72;
  const dropletGeo = trackGeo(new THREE.SphereGeometry(0.055, 6, 6));
  const dropletMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dff6ff'),
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const dropletInstanced = new THREE.InstancedMesh(dropletGeo, dropletMat, DROPLET_COUNT);
  dropletInstanced.frustumCulled = false;
  fountainGroup.add(dropletInstanced);

  const dropletSeeds = Array.from({ length: DROPLET_COUNT }, (_, i) => {
    const isOuterArc = i >= 24;
    const streamIdx = i % 12;
    return {
      phaseOffset: (i / DROPLET_COUNT) * Math.PI * 2,
      angle: (streamIdx / 12) * Math.PI * 2,
      isOuterArc,
      speed: isOuterArc ? 1.05 + (i % 3) * 0.12 : 1.35 + (i % 4) * 0.1,
    };
  });

  // Register fountain basin collider
  colliders.push({ kind: 'circle', x: 0, z: 0, radius: 4.55 });

  // =========================================================================
  // 3. FOUR ARCHITECTURAL COLONNADE PAVILIONS (North, South, East, West)
  // =========================================================================
  const buildColonnade = (cx: number, cz: number, rotY: number) => {
    const pav = new THREE.Group();
    pav.position.set(cx, 0, cz);
    pav.rotation.y = rotY;
    group.add(pav);

    // Stepped stone deck
    const deck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.6, 0.2, 7.2)),
      materials.terraceStone,
    );
    deck.position.y = 0.1;
    deck.receiveShadow = true;
    pav.add(deck);
    walkableMeshes.push(deck);

    // 6 Fluted Columns (3 front, 3 back)
    const colProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.42, 0.2),
      new THREE.Vector2(0.32, 0.35),
      new THREE.Vector2(0.28, 3.85),
      new THREE.Vector2(0.36, 4.02),
      new THREE.Vector2(0.44, 4.18),
      new THREE.Vector2(0.0, 4.18),
    ];
    const colGeo = trackGeo(new THREE.LatheGeometry(colProfile, 18));

    const colPositions: [number, number][] = [
      [-5.6, -2.6],
      [0, -2.6],
      [5.6, -2.6],
      [-5.6, 2.6],
      [0, 2.6],
      [5.6, 2.6],
    ];

    for (const [lx, lz] of colPositions) {
      const col = new THREE.Mesh(colGeo, materials.terraceStone);
      col.position.set(lx, 0.2, lz);
      col.castShadow = true;
      col.receiveShadow = true;
      pav.add(col);

      // Transform local column coords to world coords for collider
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const wx = cx + lx * cosR + lz * sinR;
      const wz = cz - lx * sinR + lz * cosR;
      colliders.push({ kind: 'circle', x: wx, z: wz, radius: 0.48 });
    }

    // Main stone architrave header beams
    const beamFront = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.6, 0.45, 0.72)),
      materials.terraceStone,
    );
    beamFront.position.set(0, 4.6, 2.6);
    beamFront.castShadow = true;
    pav.add(beamFront);

    const beamBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.6, 0.45, 0.72)),
      materials.terraceStone,
    );
    beamBack.position.set(0, 4.6, -2.6);
    beamBack.castShadow = true;
    pav.add(beamBack);

    // Timber pergola rafters (cast dramatic slatted shadows across deck)
    const rafterGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.28, 6.6));
    for (let r = -5.4; r <= 5.45; r += 0.9) {
      const rafter = new THREE.Mesh(rafterGeo, materials.timber);
      rafter.position.set(r, 4.94, 0);
      rafter.castShadow = true;
      pav.add(rafter);
    }

    // Tensile architectural shade fabric strip
    const fabric = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(11.4, 4.6)),
      materials.canopyFabric,
    );
    fabric.rotation.x = -Math.PI / 2;
    fabric.position.set(0, 4.78, 0);
    fabric.castShadow = true;
    pav.add(fabric);
  };

  buildColonnade(0, -24.5, 0);
  buildColonnade(0, 24.5, Math.PI);
  buildColonnade(24.5, 0, Math.PI / 2);
  buildColonnade(-24.5, 0, -Math.PI / 2);

  // =========================================================================
  // 4. KINETIC SUNDIAL OBELISK & ARCHITECTURAL BENCHES (Radial Ring)
  // =========================================================================
  const kineticRings: THREE.Mesh[] = [];
  const buildKineticMonument = (mx: number, mz: number) => {
    const mon = new THREE.Group();
    mon.position.set(mx, 0, mz);
    group.add(mon);

    const base = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.35, 1.5, 0.35, 8)),
      materials.terraceStone,
    );
    base.position.y = 0.175;
    base.castShadow = true;
    base.receiveShadow = true;
    mon.add(base);

    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.52, 2.2, 8)),
      materials.darkBasalt,
    );
    shaft.position.y = 1.45;
    shaft.castShadow = true;
    mon.add(shaft);

    const outerRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.92, 0.065, 12, 36)),
      materials.brushedBrass,
    );
    outerRing.position.y = 3.25;
    outerRing.castShadow = true;
    mon.add(outerRing);
    kineticRings.push(outerRing);

    const innerRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.62, 0.05, 10, 32)),
      materials.brushedBrass,
    );
    innerRing.position.y = 3.25;
    innerRing.rotation.x = Math.PI / 3;
    innerRing.castShadow = true;
    mon.add(innerRing);
    kineticRings.push(innerRing);

    colliders.push({ kind: 'circle', x: mx, z: mz, radius: 1.5 });
  };

  buildKineticMonument(-15.5, -15.5);
  buildKineticMonument(15.5, 15.5);

  // Heritage Timber & Cast-Bronze Benches (8 radial benches at r = 13.8m)
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.58));
  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(2.3, 0.065, 0.14));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(2.3, 0.12, 0.06));

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(angle) * 13.8;
    const bz = Math.sin(angle) * 13.8;

    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.lookAt(0, 0, 0);
    group.add(bench);

    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(benchLegGeo, materials.castBronze);
      leg.position.set(lx, 0.22, 0);
      leg.castShadow = true;
      bench.add(leg);

      const arm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.56)),
        materials.castBronze,
      );
      arm.position.set(lx, 0.56, -0.02);
      arm.castShadow = true;
      bench.add(arm);
    }

    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(benchSeatGeo, materials.timber);
      slat.position.set(0, 0.45, -0.16 + s * 0.16);
      slat.castShadow = true;
      slat.receiveShadow = true;
      bench.add(slat);
    }

    for (let b = 0; b < 2; b++) {
      const back = new THREE.Mesh(benchBackGeo, materials.timber);
      back.position.set(0, 0.68 + b * 0.16, -0.25);
      back.rotation.x = -0.14;
      back.castShadow = true;
      bench.add(back);
    }

    colliders.push({ kind: 'circle', x: bx, z: bz, radius: 1.25 });
  }

  // =========================================================================
  // 5. HERITAGE STREETLAMPS & STONE TREE PLANTERS
  // =========================================================================
  const lampPostProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.26, 0.35),
    new THREE.Vector2(0.14, 0.75),
    new THREE.Vector2(0.09, 3.65),
    new THREE.Vector2(0.18, 3.82),
    new THREE.Vector2(0.0, 3.85),
  ];
  const lampPostGeo = trackGeo(new THREE.LatheGeometry(lampPostProfile, 14));
  const lanternCageGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.52, 6));
  const lanternCapGeo = trackGeo(new THREE.ConeGeometry(0.35, 0.26, 6));
  const lanternBulbGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 10));

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.26;
    const lx = Math.cos(angle) * 19.2;
    const lz = Math.sin(angle) * 19.2;

    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    group.add(lamp);

    const pole = new THREE.Mesh(lampPostGeo, materials.castBronze);
    pole.castShadow = true;
    lamp.add(pole);

    const glass = new THREE.Mesh(lanternCageGeo, materials.lanternGlass);
    glass.position.y = 4.12;
    lamp.add(glass);

    const bulb = new THREE.Mesh(lanternBulbGeo, materials.lanternGlow);
    bulb.position.y = 4.1;
    lamp.add(bulb);

    const cap = new THREE.Mesh(lanternCapGeo, materials.castBronze);
    cap.position.y = 4.5;
    cap.castShadow = true;
    lamp.add(cap);

    // Every other lamp carries a real PointLight (4 lights total -> fast shaders)
    if (i % 3 === 0) {
      const pLight = new THREE.PointLight('#ffca7a', 0.0, 18, 1.8);
      pLight.position.set(0, 4.1, 0);
      lamp.add(pLight);
      lampLights.push(pLight);
    }

    colliders.push({ kind: 'circle', x: lx, z: lz, radius: 0.36 });
  }

  // Stone Planters with Multi-Part Olive Trees (at diagonal quadrants)
  const planterLocations: [number, number][] = [
    [-15.5, 15.5],
    [15.5, -15.5],
    [-22.5, -14.5],
    [22.5, 14.5],
    [-22.5, 14.5],
    [22.5, -14.5],
  ];

  const planterRimProfile = [
    new THREE.Vector2(1.4, 0.0),
    new THREE.Vector2(1.85, 0.0),
    new THREE.Vector2(1.9, 0.56),
    new THREE.Vector2(1.62, 0.56),
    new THREE.Vector2(1.58, 0.1),
    new THREE.Vector2(0.0, 0.1),
  ];
  const planterGeo = trackGeo(new THREE.LatheGeometry(planterRimProfile, 16));
  const soilGeo = trackGeo(new THREE.CircleGeometry(1.6, 16));
  soilGeo.rotateX(-Math.PI / 2);

  for (let p = 0; p < planterLocations.length; p++) {
    const [px, pz] = planterLocations[p];
    const planter = new THREE.Group();
    planter.position.set(px, 0, pz);
    group.add(planter);

    const pot = new THREE.Mesh(planterGeo, materials.terraceStone);
    pot.castShadow = true;
    pot.receiveShadow = true;
    planter.add(pot);

    const soil = new THREE.Mesh(soilGeo, materials.planterSoil);
    soil.position.y = 0.44;
    planter.add(soil);

    // Olive Tree Trunk + 2 Branches + 4 Olive Canopy Clusters
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.9, 8)),
      materials.treeBark,
    );
    trunk.position.y = 1.25;
    trunk.rotation.z = 0.06 * (p % 2 === 0 ? 1 : -1);
    trunk.castShadow = true;
    planter.add(trunk);

    const oliveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#6f8c58'),
        roughness: 0.84,
        metalness: 0.02,
      }),
    );

    const clusterOffsets: [number, number, number, number][] = [
      [0, 2.55, 0, 1.05],
      [-0.65, 2.25, 0.45, 0.78],
      [0.65, 2.32, -0.38, 0.82],
      [0.15, 2.95, 0.25, 0.72],
    ];
    for (const [ox, oy, oz, rad] of clusterOffsets) {
      const canopy = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(rad, 1)),
        oliveMat,
      );
      canopy.scale.set(1.15, 0.78, 1.15);
      canopy.position.set(ox, oy, oz);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      planter.add(canopy);
    }

    colliders.push({ kind: 'circle', x: px, z: pz, radius: 1.95 });
  }

  // =========================================================================
  // 6. OUTER BALUSTRADE PERIMETER & INSTANCED MEDITERRANEAN CYPRESS GROVE
  // =========================================================================
  const buildingCenters: [number, number][] = [
    [-28, -28],
    [28, -28],
    [28, 28],
  ];

  // Low stone perimeter walls (open at 4 cardinal avenues and 3 diagonal building forecourts)
  const wallArcSegments = 4;
  for (let q = 0; q < wallArcSegments; q++) {
    const startAngle = (q * Math.PI) / 2 + 0.14;
    const endAngle = ((q + 1) * Math.PI) / 2 - 0.14;
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const a0 = THREE.MathUtils.lerp(startAngle, endAngle, s / steps);
      const a1 = THREE.MathUtils.lerp(startAngle, endAngle, (s + 1) / steps);
      const aMid = (a0 + a1) * 0.5;
      const wx = Math.sin(aMid) * 33.1;
      const wz = Math.cos(aMid) * 33.1;

      // Skip wall segments blocking the 3 building forecourts
      const blocksForecourt = buildingCenters.some(
        ([bx, bz]) => Math.hypot(wx - bx, wz - bz) < 13.8,
      );
      if (blocksForecourt) continue;

      const segLen = 2 * 33.2 * Math.sin((a1 - a0) * 0.5);
      const wall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(segLen, 0.78, 0.45)),
        materials.terraceStone,
      );
      wall.position.set(wx, 0.39, wz);
      wall.rotation.y = aMid;
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);

      colliders.push({
        kind: 'obb',
        cx: wx,
        cz: wz,
        halfW: segLen * 0.5,
        halfD: 0.32,
        rotY: aMid,
      });
    }
  }

  // Instanced Perimeter Cypress & Pine Trees (48 trees in outer parkland, cleared from buildings)
  const TREE_COUNT = 48;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 2.6, 7));
  const crownGeo = trackGeo(new THREE.ConeGeometry(1.45, 5.8, 9));
  const treeTrunks = new THREE.InstancedMesh(trunkGeo, materials.treeBark, TREE_COUNT);
  const treeCrowns = new THREE.InstancedMesh(crownGeo, materials.foliage, TREE_COUNT);
  treeTrunks.castShadow = true;
  treeCrowns.castShadow = true;
  treeCrowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  for (let i = 0; i < TREE_COUNT; i++) {
    const baseAngle = (i / TREE_COUNT) * Math.PI * 2;
    const nearCardinal = Math.abs(Math.sin(baseAngle * 2)) < 0.14;
    const angle = nearCardinal ? baseAngle + 0.14 : baseAngle;
    let dist = 39 + (i % 5) * 6.5 + Math.sin(i * 3.1) * 2.2;
    const scaleJitter = 0.85 + ((i * 37) % 100) / 333;

    let tx = Math.cos(angle) * dist;
    let tz = Math.sin(angle) * dist;

    // Push any tree near one of the 3 buildings safely behind the building
    const tooCloseToBuilding = buildingCenters.some(
      ([bx, bz]) => Math.hypot(tx - bx, tz - bz) < 14.5,
    );
    if (tooCloseToBuilding) {
      dist += 16.0;
      tx = Math.cos(angle) * dist;
      tz = Math.sin(angle) * dist;
    }

    dummy.position.set(tx, -0.16 + 1.3 * scaleJitter, tz);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(scaleJitter);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, -0.16 + 4.4 * scaleJitter, tz);
    dummy.rotation.set(0, angle + i * 0.5, 0);
    dummy.scale.set(scaleJitter, scaleJitter * (1.05 + (i % 3) * 0.1), scaleJitter);
    dummy.updateMatrix();
    treeCrowns.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(0.27 + (i % 5) * 0.014, 0.34 + (i % 3) * 0.05, 0.32 + (i % 4) * 0.04);
    treeCrowns.setColorAt(i, tintColor);
  }

  treeTrunks.instanceMatrix.needsUpdate = true;
  treeCrowns.instanceMatrix.needsUpdate = true;
  if (treeCrowns.instanceColor) treeCrowns.instanceColor.needsUpdate = true;
  treeTrunks.computeBoundingSphere();
  treeCrowns.computeBoundingSphere();

  group.add(treeTrunks);
  group.add(treeCrowns);

  // =========================================================================
  // 6B. THREE DISTINCT PLAZA BUILDINGS WITH 3D SIGNS
  // =========================================================================
  const buildings = createPlazaBuildings(materials, maxAnisotropy);
  group.add(buildings.group);
  walkableMeshes.push(...buildings.walkableMeshes);
  colliders.push(...buildings.colliders);

  // =========================================================================
  // 6C. OUTDOOR 3D JUMBOTRON / VIDEO BILLBOARD
  // =========================================================================
  const billboard = createPlazaBillboard(materials, maxAnisotropy);
  group.add(billboard.group);
  colliders.push(...billboard.colliders);

  // =========================================================================
  // 7. CLICK-TO-MOVE GROUND TARGET MARKER
  // =========================================================================
  const markerGroup = new THREE.Group();
  markerGroup.visible = false;
  group.add(markerGroup);

  const markerRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#0ea5e9'),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const markerOuter = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.42, 0.56, 32)),
    markerRingMat,
  );
  markerOuter.rotation.x = -Math.PI / 2;
  markerOuter.position.y = 0.04;
  markerGroup.add(markerOuter);

  const markerInner = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.18, 24)),
    markerRingMat,
  );
  markerInner.rotation.x = -Math.PI / 2;
  markerInner.position.y = 0.045;
  markerGroup.add(markerInner);

  let markerPulseTime = 0;

  const showDestinationMarker = (x: number, z: number) => {
    const gy = groundHeightAt(x, z);
    markerGroup.position.set(x, gy, z);
    markerGroup.visible = true;
    markerPulseTime = 0;
  };

  const hideDestinationMarker = () => {
    markerGroup.visible = false;
  };

  // =========================================================================
  // 8. LANDMARKS & PER-FRAME ANIMATION
  // =========================================================================
  const landmarks: PlazaLandmark[] = [
    ...buildings.landmarks,
    { name: 'Plaza Jumbotron', x: -12.2, z: -18.8, radius: 6.8 },
    { name: 'Central Fountain Terrace', x: 0, z: 0, radius: 10.5 },
    { name: 'North Colonnade', x: 0, z: -24.5, radius: 7.5 },
    { name: 'South Colonnade', x: 0, z: 24.5, radius: 7.5 },
    { name: 'East Colonnade', x: 24.5, z: 0, radius: 7.5 },
    { name: 'West Colonnade', x: -24.5, z: 0, radius: 7.5 },
    { name: 'West Kinetic Sundial', x: -15.5, z: -15.5, radius: 4.5 },
    { name: 'East Kinetic Sundial', x: 15.5, z: 15.5, radius: 4.5 },
  ];

  // Pre-allocated animation helpers (zero GC in loop)
  const _dummyObj = new THREE.Object3D();

  const update = (dt: number, elapsed: number, isNearBillboard = false) => {
    // Scroll water ripple normal map gently
    materials.waterSurface.normalMap?.offset.set(elapsed * 0.035, elapsed * 0.025);

    // Animate fountain water jets
    for (let i = 0; i < DROPLET_COUNT; i++) {
      const seed = dropletSeeds[i];
      const cycle = ((elapsed * seed.speed + seed.phaseOffset) % (Math.PI * 2)) / (Math.PI * 2);

      if (seed.isOuterArc) {
        // Cascading arcs from upper bowl (r=1.45, y=2.25) to lower pool (r=2.8, y=0.58)
        const rad = THREE.MathUtils.lerp(1.42, 2.85, cycle);
        const arcY = 2.24 + Math.sin(cycle * Math.PI) * 0.35 - cycle * cycle * 1.7;
        _dummyObj.position.set(
          Math.cos(seed.angle) * rad,
          Math.max(0.55, arcY),
          Math.sin(seed.angle) * rad,
        );
        const s = 0.75 + Math.sin(cycle * Math.PI) * 0.4;
        _dummyObj.scale.set(s, s * 1.35, s);
      } else {
        // Central vertical plume (y=3.2 to y=4.65 and falling back to upper bowl y=2.25)
        const plumeAngle = seed.angle + elapsed * 0.4;
        const rad = 0.14 + cycle * 0.55;
        const plumeY = 3.22 + (4.2 * cycle - 4.8 * cycle * cycle) * 1.45;
        _dummyObj.position.set(
          Math.cos(plumeAngle) * rad,
          Math.max(2.26, plumeY),
          Math.sin(plumeAngle) * rad,
        );
        const s = 0.65 + (1 - cycle) * 0.5;
        _dummyObj.scale.setScalar(s);
      }
      _dummyObj.updateMatrix();
      dropletInstanced.setMatrixAt(i, _dummyObj.matrix);
    }
    dropletInstanced.instanceMatrix.needsUpdate = true;

    // Gentle kinetic wind rings rotation
    for (let i = 0; i < kineticRings.length; i++) {
      const ring = kineticRings[i];
      ring.rotation.y += dt * (i % 2 === 0 ? 0.38 : -0.55);
      ring.rotation.x += dt * (i % 2 === 0 ? 0.12 : 0.28);
    }

    // Destination ring pulse
    if (markerGroup.visible) {
      markerPulseTime += dt;
      const wave = 1 + Math.sin(markerPulseTime * 5) * 0.14;
      markerOuter.scale.setScalar(wave);
      markerRingMat.opacity = 0.65 + Math.sin(markerPulseTime * 5) * 0.25;
    }

    buildings.update(dt, elapsed);
    billboard.update(dt, elapsed, isNearBillboard);

    // Keep shadow map clean on software GL
    if (isSoftwareGl) {
      // Nothing changed structurally, keeping exact scene parity
    }
  };

  const dispose = () => {
    billboard.dispose();
    buildings.dispose();
    geometries.forEach((g) => g.dispose());
    localMaterials.forEach((m) => m.dispose());
  };

  return {
    group,
    walkableMeshes,
    colliders,
    landmarks,
    doors: buildings.doors,
    billboard,
    lampLights,
    maxPlayableRadius: 41.5,
    groundHeightAt,
    showDestinationMarker,
    hideDestinationMarker,
    update,
    dispose,
  };
}
