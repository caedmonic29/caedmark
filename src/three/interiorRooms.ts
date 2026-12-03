import * as THREE from 'three';
import { ROOM_APPS_CONFIG } from '../config/roomApps';
import type { MaterialLibrary } from './materials';
import { createRoomNpc, type RoomNpc } from './npcCharacter';
import type { BuildingId, Collider } from './types';

export interface RoomLightingConfig {
  bgColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  exposure: number;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface InteriorExitDoor {
  id: string;
  triggerPos: THREE.Vector3;
  approachPos: THREE.Vector3;
  hitMesh: THREE.Mesh;
  thresholdMat: THREE.MeshBasicMaterial;
}

export interface InteriorRoom {
  id: BuildingId;
  name: string;
  group: THREE.Group;
  walkableMeshes: THREE.Object3D[];
  colliders: Collider[];
  bounds: RoomBounds;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  exitDoor: InteriorExitDoor;
  npc: RoomNpc;
  lighting: RoomLightingConfig;
  groundHeightAt: (x: number, z: number) => number;
  showDestinationMarker: (x: number, z: number) => void;
  hideDestinationMarker: () => void;
  update: (dt: number, elapsed: number, isNearbyNpc: boolean) => void;
}

export interface InteriorRoomsBundle {
  rooms: Record<BuildingId, InteriorRoom>;
  dispose: () => void;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
  repeat = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createInteriorRooms(
  materials: MaterialLibrary,
  maxAnisotropy: number,
): InteriorRoomsBundle {
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    localTextures.push(t);
    return t;
  };

  // Shared "EXIT DOOR" header texture
  const exitSignTex = trackTex(
    makeCanvasTex(
      1024,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#0c281e';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 14;
        ctx.strokeRect(14, 14, w - 28, h - 28);
        ctx.fillStyle = '#ecfdf5';
        ctx.font = '700 112px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EXIT DOOR', w * 0.5, h * 0.52);
      },
      maxAnisotropy,
    ),
  );

  const exitSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: exitSignTex,
      emissiveMap: exitSignTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.72,
      roughness: 0.3,
    }),
  );

  const buildShellAndExitDoor = (
    roomGroup: THREE.Group,
    opts: {
      roomW: number;
      roomD: number;
      roomH: number;
      floorMat: THREE.Material;
      wallMat: THREE.Material;
      ceilingMat: THREE.Material;
      doorFrameMat: THREE.Material;
      doorLeafMat: THREE.Material;
      doorAccentHex: string;
      doorId: string;
      walkableMeshes: THREE.Object3D[];
      colliders: Collider[];
    },
  ): {
    exitDoor: InteriorExitDoor;
    showDestinationMarker: (x: number, z: number) => void;
    hideDestinationMarker: () => void;
    updateMarker: (dt: number) => void;
  } => {
    const { roomW, roomD, roomH } = opts;
    const hw = roomW * 0.5;
    const hd = roomD * 0.5;

    // Floor
    const floor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(roomW, roomD)),
      opts.floorMat,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);
    opts.walkableMeshes.push(floor);

    // Ceiling
    const ceiling = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(roomW, roomD)),
      opts.ceilingMat,
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    roomGroup.add(ceiling);

    // 4 Interior Walls
    const wallThick = 0.4;
    const frontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(roomW + wallThick * 2, roomH, wallThick)),
      opts.wallMat,
    );
    frontWall.position.set(0, roomH * 0.5, -hd - wallThick * 0.5);
    frontWall.receiveShadow = true;
    roomGroup.add(frontWall);

    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(roomW + wallThick * 2, roomH, wallThick)),
      opts.wallMat,
    );
    backWall.position.set(0, roomH * 0.5, hd + wallThick * 0.5);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const leftWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wallThick, roomH, roomD)),
      opts.wallMat,
    );
    leftWall.position.set(-hw - wallThick * 0.5, roomH * 0.5, 0);
    leftWall.receiveShadow = true;
    roomGroup.add(leftWall);

    const rightWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wallThick, roomH, roomD)),
      opts.wallMat,
    );
    rightWall.position.set(hw + wallThick * 0.5, roomH * 0.5, 0);
    rightWall.receiveShadow = true;
    roomGroup.add(rightWall);

    // Room perimeter wall colliders
    opts.colliders.push(
      { kind: 'box', minX: -hw - 1, maxX: hw + 1, minZ: -hd - 1, maxZ: -hd + 0.1 },
      { kind: 'box', minX: -hw - 1, maxX: hw + 1, minZ: hd - 0.1, maxZ: hd + 1 },
      { kind: 'box', minX: -hw - 1, maxX: -hw + 0.1, minZ: -hd - 1, maxZ: hd + 1 },
      { kind: 'box', minX: hw - 0.1, maxX: hw + 1, minZ: -hd - 1, maxZ: hd + 1 },
    );

    // Clearly labeled Exit Door on Back Wall (+Z)
    const exitGroup = new THREE.Group();
    exitGroup.position.set(0, 0, hd - 0.08);
    roomGroup.add(exitGroup);

    const frameOuter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.0, 3.35, 0.28)),
      opts.doorFrameMat,
    );
    frameOuter.position.set(0, 1.675, 0);
    exitGroup.add(frameOuter);

    const doorLeaf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.55, 3.05, 0.34)),
      opts.doorLeafMat,
    );
    doorLeaf.position.set(0, 1.55, 0);
    exitGroup.add(doorLeaf);

    // Center divider & push-bars
    const divider = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 2.95, 0.38)),
      opts.doorFrameMat,
    );
    divider.position.set(0, 1.55, 0);
    exitGroup.add(divider);

    const pushBarGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.09, 0.12));
    for (const px of [-0.65, 0.65]) {
      const bar = new THREE.Mesh(pushBarGeo, materials.brushedBrass);
      bar.position.set(px, 1.35, -0.19);
      exitGroup.add(bar);
    }

    // Illuminated 3D "EXIT DOOR" Sign Board above door
    const signBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.3, 0.85, 0.2)),
      opts.doorFrameMat,
    );
    signBack.position.set(0, 3.9, -0.05);
    exitGroup.add(signBack);

    const signFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.1, 0.7)),
      exitSignMat,
    );
    signFace.position.set(0, 3.9, -0.16);
    signFace.rotation.y = Math.PI; // Faces into room (-Z)
    exitGroup.add(signFace);

    // Threshold Floor Mat / Ring
    const thresholdMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(opts.doorAccentHex),
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const thresholdRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.68, 0.86, 28)),
      thresholdMat,
    );
    thresholdRing.rotation.x = -Math.PI / 2;
    thresholdRing.position.set(0, 0.025, -1.05);
    exitGroup.add(thresholdRing);

    // Raycast Hitbox
    const hitMat = trackMat(
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.5, 4.2, 1.4)),
      hitMat,
    );
    hitMesh.position.set(0, 2.0, -0.25);
    hitMesh.userData.doorId = opts.doorId;
    exitGroup.add(hitMesh);

    // Click-to-move destination marker inside room
    const markerGroup = new THREE.Group();
    markerGroup.visible = false;
    roomGroup.add(markerGroup);

    const markerMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38bdf8'),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const markerOuter = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.38, 0.5, 28)),
      markerMat,
    );
    markerOuter.rotation.x = -Math.PI / 2;
    markerOuter.position.y = 0.03;
    markerGroup.add(markerOuter);

    let markerPulse = 0;
    const showDestinationMarker = (x: number, z: number) => {
      markerGroup.position.set(x, 0, z);
      markerGroup.visible = true;
      markerPulse = 0;
    };
    const hideDestinationMarker = () => {
      markerGroup.visible = false;
    };
    const updateMarker = (dt: number) => {
      if (markerGroup.visible) {
        markerPulse += dt;
        markerOuter.scale.setScalar(1 + Math.sin(markerPulse * 5) * 0.14);
        markerMat.opacity = 0.65 + Math.sin(markerPulse * 5) * 0.25;
      }
    };

    return {
      exitDoor: {
        id: opts.doorId,
        triggerPos: new THREE.Vector3(0, 0, hd - 1.15),
        approachPos: new THREE.Vector3(0, 0, hd - 1.4),
        hitMesh,
        thresholdMat,
      },
      showDestinationMarker,
      hideDestinationMarker,
      updateMarker,
    };
  };

  // =========================================================================
  // 1. SCHOOL INTERIOR — Guisguis National High School Classroom
  // =========================================================================
  const buildSchoolInterior = (): InteriorRoom => {
    const roomGroup = new THREE.Group();
    roomGroup.visible = false;
    const walkableMeshes: THREE.Object3D[] = [];
    const colliders: Collider[] = [];

    const parquetTex = trackTex(
      makeCanvasTex(
        512,
        512,
        (ctx, w, h) => {
          ctx.fillStyle = '#b9895b';
          ctx.fillRect(0, 0, w, h);
          const plankH = 32;
          const plankW = 128;
          for (let r = 0; r < h / plankH; r++) {
            const offset = (r % 2) * (plankW * 0.5);
            for (let c = -1; c <= w / plankW; c++) {
              const shade = ((r * 7 + c * 13) % 14) - 7;
              ctx.fillStyle = `rgb(${182 + shade}, ${134 + shade}, ${88 + shade * 0.7})`;
              ctx.fillRect(c * plankW + offset + 1, r * plankH + 1, plankW - 2, plankH - 2);
            }
          }
        },
        maxAnisotropy,
        4,
      ),
    );

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.52, metalness: 0.04 }),
    );
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f3ebd8', roughness: 0.88 }),
    );
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.9 }),
    );
    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b2b1e', roughness: 0.55 }),
    );
    const doorLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#7a4f2e', roughness: 0.5 }),
    );

    const shell = buildShellAndExitDoor(roomGroup, {
      roomW: 22,
      roomD: 18,
      roomH: 6.4,
      floorMat,
      wallMat,
      ceilingMat,
      doorFrameMat: frameMat,
      doorLeafMat,
      doorAccentHex: '#10b981',
      doorId: 'exit-school',
      walkableMeshes,
      colliders,
    });

    // Warm classroom lighting
    const fill1 = new THREE.PointLight('#ffe8c4', 18, 28, 1.5);
    fill1.position.set(-4.5, 5.4, -2);
    roomGroup.add(fill1);

    const fill2 = new THREE.PointLight('#ffe8c4', 18, 28, 1.5);
    fill2.position.set(4.5, 5.4, 2.5);
    roomGroup.add(fill2);

    // Ceiling pendant fixtures
    const fixtureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fff6e0',
        emissive: '#ffdf9e',
        emissiveIntensity: 0.9,
      }),
    );
    for (const [lx, lz] of [
      [-4.8, -3.2],
      [4.8, -3.2],
      [-4.8, 3.0],
      [4.8, 3.0],
    ]) {
      const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.55)), fixtureMat);
      lamp.position.set(lx, 6.25, lz);
      roomGroup.add(lamp);
    }

    // Sunlit Classroom Windows along Left Wall (-X)
    const winGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#bae6fd',
        emissiveIntensity: 0.65,
      }),
    );
    for (const wz of [-4.5, 0, 4.5]) {
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.8, 2.6)), winGlowMat);
      win.position.set(-10.92, 3.1, wz);
      roomGroup.add(win);

      const sash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 2.95, 2.75)), frameMat);
      sash.position.set(-10.95, 3.1, wz);
      roomGroup.add(sash);
    }

    // Chalkboard on Front Wall (-Z)
    const chalkTex = trackTex(
      makeCanvasTex(
        1536,
        512,
        (ctx, w, h) => {
          ctx.fillStyle = '#1e4631';
          ctx.fillRect(0, 0, w, h);
          // Subtle chalk dust texture
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          for (let i = 0; i < 400; i++) {
            ctx.fillRect((i * 73) % w, (i * 41) % h, 18, 4);
          }
          ctx.fillStyle = '#f8fafc';
          ctx.font = '600 44px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('Guisguis National High School — Mathematics & Geometry', 64, 82);

          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(64, 108);
          ctx.lineTo(w - 64, 108);
          ctx.stroke();

          ctx.font = '500 40px "JetBrains Mono", monospace';
          ctx.fillStyle = '#fde68a';
          ctx.fillText('a² + b² = c²', 90, 210);
          ctx.fillStyle = '#bae6fd';
          ctx.fillText('x = (-b ± √(b² - 4ac)) / 2a', 90, 300);
          ctx.fillStyle = '#ffffff';
          ctx.fillText('sin²θ + cos²θ = 1', 90, 390);

          // Right-triangle diagram
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(1060, 400);
          ctx.lineTo(1380, 400);
          ctx.lineTo(1060, 180);
          ctx.closePath();
          ctx.stroke();
          ctx.font = '600 32px "JetBrains Mono", monospace';
          ctx.fillText('c', 1245, 275);
          ctx.fillText('a', 1020, 295);
          ctx.fillText('b', 1210, 442);
        },
        maxAnisotropy,
      ),
    );

    const boardFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.2, 3.0, 0.2)),
      materials.timber,
    );
    boardFrame.position.set(0, 2.85, -8.85);
    roomGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(8.8, 2.6)),
      trackMat(new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.92 })),
    );
    boardFace.position.set(0, 2.85, -8.73);
    roomGroup.add(boardFace);

    const chalkTray = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.8, 0.1, 0.26)),
      materials.timber,
    );
    chalkTray.position.set(0, 1.4, -8.68);
    roomGroup.add(chalkTray);

    // Teacher's Desk (Front-Left Platform)
    const podium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.8, 0.16, 3.2)),
      materials.timber,
    );
    podium.position.set(0, 0.08, -6.6);
    podium.receiveShadow = true;
    roomGroup.add(podium);
    walkableMeshes.push(podium);

    const teacherDesk = new THREE.Group();
    teacherDesk.position.set(-4.2, 0.16, -6.4);
    roomGroup.add(teacherDesk);

    const tTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.1, 1.3)), materials.timber);
    tTop.position.y = 0.82;
    tTop.castShadow = true;
    teacherDesk.add(tTop);

    for (const px of [-1.05, 1.05]) {
      const ped = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.78, 1.15)),
        frameMat,
      );
      ped.position.set(px, 0.39, 0);
      ped.castShadow = true;
      teacherDesk.add(ped);
    }

    // Books & Brass Desk Lamp on Teacher's Desk
    const book1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.08, 0.32)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.7 })),
    );
    book1.position.set(0.85, 0.91, 0.15);
    teacherDesk.add(book1);

    const book2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.07, 0.28)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1e40af', roughness: 0.7 })),
    );
    book2.position.set(0.85, 0.985, 0.14);
    book2.rotation.y = 0.18;
    teacherDesk.add(book2);

    const tChair = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.65, 0.95, 0.65)),
      frameMat,
    );
    tChair.position.set(0, 0.48, -0.92);
    teacherDesk.add(tChair);

    colliders.push({ kind: 'box', minX: -5.75, maxX: -2.65, minZ: -7.55, maxZ: -5.6 });

    // Student Desks (3 columns x 3 rows = 9 multi-part desks)
    const deskTopMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#d8b07e', roughness: 0.55 }),
    );
    const deskMetalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 }),
    );
    const seatMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#274c77', roughness: 0.65 }),
    );
    const paperMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }),
    );

    const deskTopGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.07, 0.95));
    const deskLegGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.74, 8));
    const chairSeatGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.07, 0.55));
    const chairBackGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.48, 0.07));
    const notebookGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.03, 0.42));

    for (const sx of [-4.8, 0, 4.8]) {
      for (const sz of [-2.8, -0.1, 2.6]) {
        const sDesk = new THREE.Group();
        sDesk.position.set(sx, 0, sz);
        roomGroup.add(sDesk);

        const top = new THREE.Mesh(deskTopGeo, deskTopMat);
        top.position.y = 0.76;
        top.castShadow = true;
        top.receiveShadow = true;
        sDesk.add(top);

        for (const [lx, lz] of [
          [-0.64, -0.36],
          [0.64, -0.36],
          [-0.64, 0.36],
          [0.64, 0.36],
        ]) {
          const leg = new THREE.Mesh(deskLegGeo, deskMetalMat);
          leg.position.set(lx, 0.37, lz);
          sDesk.add(leg);
        }

        const notebook = new THREE.Mesh(notebookGeo, paperMat);
        notebook.position.set(-0.1, 0.81, 0.05);
        notebook.rotation.y = 0.06;
        sDesk.add(notebook);

        // Student Chair tucked behind desk (+Z)
        const chairSeat = new THREE.Mesh(chairSeatGeo, seatMat);
        chairSeat.position.set(0, 0.46, 0.78);
        chairSeat.castShadow = true;
        sDesk.add(chairSeat);

        const chairBack = new THREE.Mesh(chairBackGeo, seatMat);
        chairBack.position.set(0, 0.74, 1.02);
        chairBack.castShadow = true;
        sDesk.add(chairBack);

        colliders.push({
          kind: 'box',
          minX: sx - 0.82,
          maxX: sx + 0.82,
          minZ: sz - 0.52,
          maxZ: sz + 1.12,
        });
      }
    }

    const schoolNpcCfg = ROOM_APPS_CONFIG.school;
    const schoolNpc = createRoomNpc(
      {
        id: schoolNpcCfg.id,
        buildingId: 'school',
        npcName: schoolNpcCfg.npcName,
        npcRole: schoolNpcCfg.npcRole,
        position: new THREE.Vector3(-1.55, 0.16, -5.75),
        yaw: 0,
        accentHex: schoolNpcCfg.accentHex,
        maxAnisotropy,
      },
      materials.contactShadow,
    );
    roomGroup.add(schoolNpc.group);
    colliders.push({ kind: 'circle', x: -1.55, z: -5.75, radius: 0.45 });

    return {
      id: 'school',
      name: 'Guisguis National High School',
      group: roomGroup,
      walkableMeshes,
      colliders,
      bounds: { minX: -10.2, maxX: 10.2, minY: 0.7, maxY: 5.8, minZ: -8.2, maxZ: 8.2 },
      spawnPos: new THREE.Vector3(0, 0, 4.4),
      spawnYaw: Math.PI,
      exitDoor: shell.exitDoor,
      npc: schoolNpc,
      lighting: {
        bgColor: new THREE.Color('#efe4cf'),
        fogColor: new THREE.Color('#efe4cf'),
        fogDensity: 0.008,
        hemiSky: new THREE.Color('#fff5e4'),
        hemiGround: new THREE.Color('#9c7b58'),
        hemiIntensity: 1.05,
        sunColor: new THREE.Color('#fff3da'),
        sunIntensity: 1.3,
        exposure: 1.08,
      },
      groundHeightAt: (x, z) => (Math.abs(x) <= 5.4 && z <= -5.0 && z >= -8.2 ? 0.16 : 0),
      showDestinationMarker: shell.showDestinationMarker,
      hideDestinationMarker: shell.hideDestinationMarker,
      update: (dt, elapsed, isNearbyNpc) => {
        shell.updateMarker(dt);
        schoolNpc.update(dt, elapsed, isNearbyNpc);
      },
    };
  };

  // =========================================================================
  // 2. (CLM)² MATH LEARNING CENTER INTERIOR — Bright Modern Learning Hub
  // =========================================================================
  const buildMathCenterInterior = (): InteriorRoom => {
    const roomGroup = new THREE.Group();
    roomGroup.visible = false;
    const walkableMeshes: THREE.Object3D[] = [];
    const colliders: Collider[] = [];

    const terrazzoTex = trackTex(
      makeCanvasTex(
        512,
        512,
        (ctx, w, h) => {
          ctx.fillStyle = '#eef2f6';
          ctx.fillRect(0, 0, w, h);
          const colors = ['#94a3b8', '#0ea5e9', '#14b8a6', '#cbd5e1'];
          for (let i = 0; i < 420; i++) {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect((i * 97) % w, (i * 53) % h, 5 + (i % 4), 4 + (i % 5));
          }
          ctx.strokeStyle = 'rgba(148,163,184,0.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(0, 0, w, h);
        },
        maxAnisotropy,
        5,
      ),
    );

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: terrazzoTex, roughness: 0.32, metalness: 0.05 }),
    );
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 }),
    );
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
    );
    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.35, metalness: 0.25 }),
    );
    const doorLeafMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        roughness: 0.18,
        metalness: 0.15,
      }),
    );

    const shell = buildShellAndExitDoor(roomGroup, {
      roomW: 24,
      roomD: 18,
      roomH: 6.8,
      floorMat,
      wallMat,
      ceilingMat,
      doorFrameMat: frameMat,
      doorLeafMat,
      doorAccentHex: '#0ea5e9',
      doorId: 'exit-clm2',
      walkableMeshes,
      colliders,
    });

    // Bright Modern Skylight Lighting
    const hubLight1 = new THREE.PointLight('#f0f9ff', 22, 32, 1.3);
    hubLight1.position.set(0, 6.0, 0);
    roomGroup.add(hubLight1);

    const skylightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e0f2fe',
        emissiveIntensity: 1.0,
      }),
    );
    for (const [sx, sz] of [
      [0, 0],
      [-6.5, 0],
      [6.5, 0],
    ]) {
      const skyPanel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 0.12, 10.5)),
        skylightMat,
      );
      skyPanel.position.set(sx, 6.72, sz);
      roomGroup.add(skyPanel);
    }

    // Central Showcase Plinth with Floating 3D Geometric Shapes
    const centerPlinth = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.75, 1.95, 0.5, 24)),
      materials.darkBasalt,
    );
    centerPlinth.position.set(0, 0.25, -0.5);
    centerPlinth.receiveShadow = true;
    roomGroup.add(centerPlinth);
    colliders.push({ kind: 'circle', x: 0, z: -0.5, radius: 2.05 });

    const brassRingBase = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.85, 0.05, 10, 40)),
      materials.brushedBrass,
    );
    brassRingBase.rotation.x = Math.PI / 2;
    brassRingBase.position.set(0, 0.52, -0.5);
    roomGroup.add(brassRingBase);

    const shapeTealMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0d9488',
        roughness: 0.22,
        metalness: 0.65,
      }),
    );
    const shapeSkyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0284c7',
        roughness: 0.18,
        metalness: 0.72,
      }),
    );

    const floatShapes: { mesh: THREE.Mesh; baseY: number; phase: number; speed: number }[] = [];
    const createFloatShape = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      phase: number,
      speed: number,
    ) => {
      const mesh = new THREE.Mesh(trackGeo(geo), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      roomGroup.add(mesh);
      floatShapes.push({ mesh, baseY: y, phase, speed });
    };

    createFloatShape(new THREE.IcosahedronGeometry(0.88, 0), materials.brushedBrass, 0, 2.45, -0.5, 0, 0.8);
    createFloatShape(new THREE.OctahedronGeometry(0.58, 0), shapeTealMat, -2.4, 2.9, -0.5, 1.4, 1.1);
    createFloatShape(new THREE.DodecahedronGeometry(0.56, 0), shapeSkyMat, 2.4, 2.9, -0.5, 2.8, 0.95);
    createFloatShape(new THREE.TorusKnotGeometry(0.45, 0.14, 64, 10), materials.brushedBrass, 0, 4.1, -0.5, 4.2, 1.25);

    // Wall-Mounted Number & Formula Displays
    const makeDisplayPanel = (
      w: number,
      h: number,
      px: number,
      py: number,
      pz: number,
      rotY: number,
      title: string,
      lines: string[],
      accent: string,
    ) => {
      const tex = trackTex(
        makeCanvasTex(
          1024,
          512,
          (ctx, cw, ch) => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, cw, ch);
            ctx.strokeStyle = accent;
            ctx.lineWidth = 10;
            ctx.strokeRect(14, 14, cw - 28, ch - 28);

            ctx.fillStyle = accent;
            ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(title, 54, 92);

            ctx.fillStyle = '#f8fafc';
            ctx.font = '600 50px "JetBrains Mono", monospace';
            lines.forEach((line, idx) => {
              ctx.fillText(line, 54, 200 + idx * 96);
            });
          },
          maxAnisotropy,
        ),
      );

      const panelGroup = new THREE.Group();
      panelGroup.position.set(px, py, pz);
      panelGroup.rotation.y = rotY;
      roomGroup.add(panelGroup);

      const backing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.25, h + 0.25, 0.16)),
        frameMat,
      );
      panelGroup.add(backing);

      const screen = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(w, h)),
        trackMat(
          new THREE.MeshStandardMaterial({
            map: tex,
            emissiveMap: tex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.45,
            roughness: 0.25,
          }),
        ),
      );
      screen.position.z = 0.09;
      panelGroup.add(screen);
    };

    makeDisplayPanel(
      6.8,
      3.1,
      0,
      3.3,
      -8.82,
      0,
      '(CLM)² MATH LEARNING CENTER',
      ['φ = (1 + √5) / 2 ≈ 1.61803', 'Fibonacci: 1, 1, 2, 3, 5, 8, 13, 21'],
      '#38bdf8',
    );
    makeDisplayPanel(
      5.2,
      2.6,
      -7.4,
      3.1,
      -8.82,
      0,
      'NUMBER CONSTANTS',
      ['π ≈ 3.1415926535', 'e ≈ 2.7182818284'],
      '#2dd4bf',
    );
    makeDisplayPanel(
      5.2,
      2.6,
      7.4,
      3.1,
      -8.82,
      0,
      'EULER IDENTITY & PRIMES',
      ['e^(iπ) + 1 = 0', 'Primes: 2, 3, 5, 7, 11, 13'],
      '#fbbf24',
    );
    makeDisplayPanel(
      5.6,
      2.7,
      -11.82,
      3.1,
      -1.5,
      Math.PI / 2,
      'GEOMETRY & TOPOLOGY',
      ['V - E + F = 2', 'A = πr²   V = 4/3 πr³'],
      '#38bdf8',
    );
    makeDisplayPanel(
      5.6,
      2.7,
      11.82,
      3.1,
      -1.5,
      -Math.PI / 2,
      'LINEAR ALGEBRA',
      ['Av = λv   det(A - λI) = 0', '||u · v|| ≤ ||u|| ||v||'],
      '#2dd4bf',
    );

    // 4 Modern Collaborative Study Tables
    const tableTopMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#e5d4be', roughness: 0.48 }),
    );
    const chairTealMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.58 }),
    );

    const tablePositions: [number, number][] = [
      [-6.5, -4.2],
      [6.5, -4.2],
      [-6.5, 3.2],
      [6.5, 3.2],
    ];
    for (const [tx, tz] of tablePositions) {
      const table = new THREE.Group();
      table.position.set(tx, 0, tz);
      roomGroup.add(table);

      const top = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.45, 1.45, 0.09, 28)),
        tableTopMat,
      );
      top.position.y = 0.78;
      top.castShadow = true;
      table.add(top);

      const pillar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.16, 0.45, 0.74, 16)),
        materials.darkBasalt,
      );
      pillar.position.y = 0.37;
      table.add(pillar);

      // Center table study lamp
      const tLamp = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.4, 12)),
        materials.brushedBrass,
      );
      tLamp.position.y = 1.02;
      table.add(tLamp);

      // 4 Chairs around table
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const cx = Math.cos(ang) * 1.65;
        const cz = Math.sin(ang) * 1.65;
        const chair = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.48, 12)),
          chairTealMat,
        );
        chair.position.set(cx, 0.24, cz);
        chair.castShadow = true;
        table.add(chair);
      }

      colliders.push({ kind: 'circle', x: tx, z: tz, radius: 1.95 });
    }

    const mathNpcCfg = ROOM_APPS_CONFIG.clm2;
    const mathNpc = createRoomNpc(
      {
        id: mathNpcCfg.id,
        buildingId: 'clm2',
        npcName: mathNpcCfg.npcName,
        npcRole: mathNpcCfg.npcRole,
        position: new THREE.Vector3(2.45, 0, 0.85),
        yaw: -0.35,
        accentHex: mathNpcCfg.accentHex,
        maxAnisotropy,
      },
      materials.contactShadow,
    );
    roomGroup.add(mathNpc.group);
    colliders.push({ kind: 'circle', x: 2.45, z: 0.85, radius: 0.45 });

    return {
      id: 'clm2',
      name: '(CLM)² Math Learning Center',
      group: roomGroup,
      walkableMeshes,
      colliders,
      bounds: { minX: -11.2, maxX: 11.2, minY: 0.7, maxY: 6.1, minZ: -8.2, maxZ: 8.2 },
      spawnPos: new THREE.Vector3(0, 0, 4.4),
      spawnYaw: Math.PI,
      exitDoor: shell.exitDoor,
      npc: mathNpc,
      lighting: {
        bgColor: new THREE.Color('#eef5fa'),
        fogColor: new THREE.Color('#eef5fa'),
        fogDensity: 0.006,
        hemiSky: new THREE.Color('#ffffff'),
        hemiGround: new THREE.Color('#cbd5e1'),
        hemiIntensity: 1.25,
        sunColor: new THREE.Color('#f8fbff'),
        sunIntensity: 1.15,
        exposure: 1.08,
      },
      groundHeightAt: () => 0,
      showDestinationMarker: shell.showDestinationMarker,
      hideDestinationMarker: shell.hideDestinationMarker,
      update: (dt, elapsed, isNearbyNpc) => {
        shell.updateMarker(dt);
        mathNpc.update(dt, elapsed, isNearbyNpc);
        for (const s of floatShapes) {
          s.mesh.rotation.y += dt * s.speed;
          s.mesh.rotation.x += dt * s.speed * 0.45;
          s.mesh.position.y = s.baseY + Math.sin(elapsed * 1.6 + s.phase) * 0.22;
        }
      },
    };
  };

  // =========================================================================
  // 3. GAME CENTER INTERIOR — Dark Neon-Lit Arcade Room
  // =========================================================================
  const buildGameCenterInterior = (): InteriorRoom => {
    const roomGroup = new THREE.Group();
    roomGroup.visible = false;
    const walkableMeshes: THREE.Object3D[] = [];
    const colliders: Collider[] = [];

    const arcadeCarpetTex = trackTex(
      makeCanvasTex(
        512,
        512,
        (ctx, w, h) => {
          ctx.fillStyle = '#0c1020';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.lineWidth = 2;
          for (let i = 0; i <= 512; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(w, i);
            ctx.stroke();
          }
          const flecks = ['#38bdf8', '#f59e0b', '#ec4899'];
          for (let i = 0; i < 180; i++) {
            ctx.fillStyle = flecks[i % flecks.length];
            ctx.fillRect((i * 89) % w, (i * 137) % h, 4, 4);
          }
        },
        maxAnisotropy,
        5,
      ),
    );

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: arcadeCarpetTex, roughness: 0.65, metalness: 0.12 }),
    );
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#141928', roughness: 0.72, metalness: 0.22 }),
    );
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0b0e18', roughness: 0.8 }),
    );
    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1f2638', roughness: 0.4, metalness: 0.65 }),
    );
    const doorLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.55 }),
    );

    const shell = buildShellAndExitDoor(roomGroup, {
      roomW: 22,
      roomD: 18,
      roomH: 6.2,
      floorMat,
      wallMat,
      ceilingMat,
      doorFrameMat: frameMat,
      doorLeafMat,
      doorAccentHex: '#38bdf8',
      doorId: 'exit-gameCenter',
      walkableMeshes,
      colliders,
    });

    // Neon Pool Point Lights
    const cyanLight = new THREE.PointLight('#38bdf8', 22, 24, 1.6);
    cyanLight.position.set(-5.5, 4.6, -1.5);
    roomGroup.add(cyanLight);

    const amberLight = new THREE.PointLight('#f59e0b', 20, 24, 1.6);
    amberLight.position.set(5.5, 4.6, -1.5);
    roomGroup.add(amberLight);

    const magentaLight = new THREE.PointLight('#ec4899', 16, 22, 1.6);
    magentaLight.position.set(0, 4.8, 3.2);
    roomGroup.add(magentaLight);

    // Neon Light Strips on Ceiling & Floor Perimeter
    const neonCyanMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.75,
      }),
    );
    const neonMagentaMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f472b6',
        emissive: '#ec4899',
        emissiveIntensity: 1.75,
      }),
    );
    const neonAmberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#f59e0b',
        emissiveIntensity: 1.75,
      }),
    );

    for (const [cx, mat] of [
      [-6.5, neonCyanMat],
      [0, neonMagentaMat],
      [6.5, neonAmberMat],
    ] as [number, THREE.Material][]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.1, 14.5)), mat);
      strip.position.set(cx, 6.08, 0);
      roomGroup.add(strip);
    }

    // Main High-Score Leaderboard Wall Screen at Front (-Z)
    const arcadeBannerTex = trackTex(
      makeCanvasTex(
        1536,
        440,
        (ctx, w, h) => {
          ctx.fillStyle = '#090d18';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 12;
          ctx.strokeRect(14, 14, w - 28, h - 28);

          ctx.fillStyle = '#38bdf8';
          ctx.font = '700 68px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CAED PLAZA GAME CENTER', w * 0.5, 118);

          ctx.fillStyle = '#fde047';
          ctx.font = '600 42px "JetBrains Mono", monospace';
          ctx.fillText('1. CLM  —  99,450   |   2. ACE  —  87,200   |   3. NEO  —  79,840', w * 0.5, 255);

          ctx.fillStyle = '#f472b6';
          ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('STEP UP TO ANY CABINET TO PLAY', w * 0.5, 360);
        },
        maxAnisotropy,
      ),
    );
    const bannerFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11.4, 3.3, 0.2)),
      frameMat,
    );
    bannerFrame.position.set(0, 3.2, -8.84);
    roomGroup.add(bannerFrame);

    const bannerFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(11.0, 3.0)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: arcadeBannerTex,
          emissiveMap: arcadeBannerTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.9,
        }),
      ),
    );
    bannerFace.position.set(0, 3.2, -8.72);
    roomGroup.add(bannerFace);

    // Glowing Upright Arcade Machine Builder
    const cabinetBodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1b2130', roughness: 0.42, metalness: 0.4 }),
    );
    const buttonMats = [neonCyanMat, neonAmberMat, neonMagentaMat];

    const screenColors = ['#0ea5e9', '#ec4899', '#f59e0b', '#10b981'];
    const gameTitles = ['STAR VECTOR', 'NEON DRIFT', 'PIXEL QUEST', 'CYBER BEAT'];

    const screenMaterials = screenColors.map((accent, idx) => {
      const tex = trackTex(
        makeCanvasTex(
          256,
          256,
          (ctx, w, h) => {
            ctx.fillStyle = '#070b14';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = accent;
            ctx.lineWidth = 6;
            ctx.strokeRect(10, 10, w - 20, h - 20);
            ctx.fillStyle = accent;
            ctx.font = '700 24px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(gameTitles[idx], w * 0.5, 58);

            // Retro pixel sprites/shapes
            for (let b = 0; b < 5; b++) {
              ctx.fillStyle = b % 2 === 0 ? accent : '#fde047';
              ctx.fillRect(36 + b * 38, 105 + (b % 2) * 28, 24, 24);
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(92, 206, 72, 16);
          },
          maxAnisotropy,
        ),
      );
      return trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.05,
        }),
      );
    });

    const buildArcadeMachine = (
      ax: number,
      az: number,
      rotY: number,
      variantIdx: number,
    ) => {
      const cab = new THREE.Group();
      cab.position.set(ax, 0, az);
      cab.rotation.y = rotY;
      roomGroup.add(cab);

      const trimMat = buttonMats[variantIdx % buttonMats.length];
      const screenMat = screenMaterials[variantIdx % screenMaterials.length];

      // Lower Base + Upper Screen Hood
      const lower = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.05, 1.15, 0.95)),
        cabinetBodyMat,
      );
      lower.position.y = 0.575;
      lower.castShadow = true;
      cab.add(lower);

      const upper = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.05, 1.1, 0.72)),
        cabinetBodyMat,
      );
      upper.position.set(0, 1.68, -0.1);
      upper.castShadow = true;
      cab.add(upper);

      // Control Deck
      const deck = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.08, 0.14, 0.46)),
        frameMat,
      );
      deck.position.set(0, 1.08, 0.34);
      deck.rotation.x = 0.14;
      cab.add(deck);

      // Joystick + Glowing Buttons
      const stick = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.055, 8, 8)),
        trimMat,
      );
      stick.position.set(-0.24, 1.24, 0.38);
      cab.add(stick);

      for (let b = 0; b < 3; b++) {
        const btn = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8)),
          buttonMats[(variantIdx + b) % buttonMats.length],
        );
        btn.position.set(0.06 + b * 0.11, 1.17, 0.38);
        cab.add(btn);
      }

      // Glowing CRT Screen
      const screen = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.84, 0.72)),
        screenMat,
      );
      screen.position.set(0, 1.56, 0.275);
      screen.rotation.x = -0.14;
      cab.add(screen);

      // Top Glowing Marquee
      const marquee = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.96, 0.24, 0.08)),
        trimMat,
      );
      marquee.position.set(0, 2.08, 0.26);
      cab.add(marquee);

      // Vertical Neon Side Trim
      for (const sx of [-0.535, 0.535]) {
        const edge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.035, 2.15, 0.05)),
          trimMat,
        );
        edge.position.set(sx, 1.12, 0.28);
        cab.add(edge);
      }

      colliders.push({
        kind: 'obb',
        cx: ax,
        cz: az,
        halfW: 0.6,
        halfD: 0.65,
        rotY,
      });
    };

    // Left Wall Row (4 cabinets facing +X)
    [-5.0, -2.2, 0.6, 3.4].forEach((zPos, i) => {
      buildArcadeMachine(-9.6, zPos, Math.PI / 2, i);
    });

    // Right Wall Row (4 cabinets facing -X)
    [-5.0, -2.2, 0.6, 3.4].forEach((zPos, i) => {
      buildArcadeMachine(9.6, zPos, -Math.PI / 2, i + 1);
    });

    // Center Multiplayer Island (4 cabinets back-to-back)
    buildArcadeMachine(-1.6, -2.0, -Math.PI / 2, 0);
    buildArcadeMachine(-1.6, 0.2, -Math.PI / 2, 2);
    buildArcadeMachine(1.6, -2.0, Math.PI / 2, 1);
    buildArcadeMachine(1.6, 0.2, Math.PI / 2, 3);

    const gameNpcCfg = ROOM_APPS_CONFIG.gameCenter;
    const gameNpc = createRoomNpc(
      {
        id: gameNpcCfg.id,
        buildingId: 'gameCenter',
        npcName: gameNpcCfg.npcName,
        npcRole: gameNpcCfg.npcRole,
        position: new THREE.Vector3(0, 0, 1.25),
        yaw: 0,
        accentHex: gameNpcCfg.accentHex,
        maxAnisotropy,
      },
      materials.contactShadow,
    );
    roomGroup.add(gameNpc.group);
    colliders.push({ kind: 'circle', x: 0, z: 1.25, radius: 0.45 });

    return {
      id: 'gameCenter',
      name: 'Game Center',
      group: roomGroup,
      walkableMeshes,
      colliders,
      bounds: { minX: -10.2, maxX: 10.2, minY: 0.7, maxY: 5.6, minZ: -8.2, maxZ: 8.2 },
      spawnPos: new THREE.Vector3(0, 0, 4.4),
      spawnYaw: Math.PI,
      exitDoor: shell.exitDoor,
      npc: gameNpc,
      lighting: {
        bgColor: new THREE.Color('#090d18'),
        fogColor: new THREE.Color('#090d18'),
        fogDensity: 0.015,
        hemiSky: new THREE.Color('#4f46e5'),
        hemiGround: new THREE.Color('#0f172a'),
        hemiIntensity: 0.75,
        sunColor: new THREE.Color('#7dd3fc'),
        sunIntensity: 0.55,
        exposure: 1.18,
      },
      groundHeightAt: () => 0,
      showDestinationMarker: shell.showDestinationMarker,
      hideDestinationMarker: shell.hideDestinationMarker,
      update: (dt, elapsed, isNearbyNpc) => {
        shell.updateMarker(dt);
        gameNpc.update(dt, elapsed, isNearbyNpc);
      },
    };
  };

  const rooms: Record<BuildingId, InteriorRoom> = {
    school: buildSchoolInterior(),
    clm2: buildMathCenterInterior(),
    gameCenter: buildGameCenterInterior(),
  };

  const dispose = () => {
    Object.values(rooms).forEach((room) => room.npc.dispose());
    geometries.forEach((g) => g.dispose());
    localMaterials.forEach((m) => m.dispose());
    localTextures.forEach((t) => t.dispose());
  };

  return {
    rooms,
    dispose,
  };
}
