import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import type { BuildingId, Collider } from './types';

export interface OutdoorDoorEntry {
  id: string;
  buildingId: BuildingId;
  buildingName: string;
  triggerPos: THREE.Vector3;
  approachPos: THREE.Vector3;
  returnPos: THREE.Vector3;
  returnYaw: number;
  hitMesh: THREE.Mesh;
  thresholdMat: THREE.MeshBasicMaterial;
}

export interface PlazaBuildingsBundle {
  group: THREE.Group;
  walkableMeshes: THREE.Object3D[];
  colliders: Collider[];
  landmarks: { name: string; x: number; z: number; radius: number }[];
  doors: OutdoorDoorEntry[];
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface SignCanvasOptions {
  width: number;
  height: number;
  bgTop: string;
  bgBottom: string;
  borderColor: string;
  accentColor: string;
  title: string;
  subtitle?: string;
  badge?: string;
  titleColor?: string;
  subtitleColor?: string;
  iconKind: 'school' | 'math' | 'game';
}

function createSignTexture(
  opts: SignCanvasOptions,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d')!;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, opts.height);
  grad.addColorStop(0, opts.bgTop);
  grad.addColorStop(1, opts.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, opts.width, opts.height);

  // Subtle architectural grid lines in background
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let gx = 48; gx < opts.width; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, opts.height);
    ctx.stroke();
  }

  // Outer & inner trim frame
  ctx.strokeStyle = opts.borderColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, opts.width - 24, opts.height - 24);

  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, opts.width - 56, opts.height - 56);

  // Left architectural emblem
  const iconCx = opts.height * 0.56;
  const iconCy = opts.height * 0.5;
  const iconR = opts.height * 0.25;

  ctx.save();
  ctx.strokeStyle = opts.accentColor;
  ctx.fillStyle = opts.accentColor;
  ctx.lineWidth = 6;

  if (opts.iconKind === 'school') {
    // Open book + pediment crest
    ctx.beginPath();
    ctx.moveTo(iconCx - iconR, iconCy - iconR * 0.2);
    ctx.lineTo(iconCx, iconCy - iconR * 0.85);
    ctx.lineTo(iconCx + iconR, iconCy - iconR * 0.2);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(iconCx - iconR * 0.78, iconCy + iconR * 0.05);
    ctx.quadraticCurveTo(iconCx - iconR * 0.35, iconCy - iconR * 0.12, iconCx, iconCy + iconR * 0.14);
    ctx.quadraticCurveTo(iconCx + iconR * 0.35, iconCy - iconR * 0.12, iconCx + iconR * 0.78, iconCy + iconR * 0.05);
    ctx.lineTo(iconCx + iconR * 0.78, iconCy + iconR * 0.72);
    ctx.quadraticCurveTo(iconCx + iconR * 0.35, iconCy + iconR * 0.52, iconCx, iconCy + iconR * 0.78);
    ctx.quadraticCurveTo(iconCx - iconR * 0.35, iconCy + iconR * 0.52, iconCx - iconR * 0.78, iconCy + iconR * 0.72);
    ctx.closePath();
    ctx.stroke();
  } else if (opts.iconKind === 'math') {
    // Bold (CLM)² geometric badge
    ctx.beginPath();
    ctx.arc(iconCx, iconCy, iconR * 1.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = `700 ${Math.round(opts.height * 0.2)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('(CLM)²', iconCx, iconCy + 2);
  } else {
    // Gamepad silhouette emblem
    const gw = iconR * 1.9;
    const gh = iconR * 1.15;
    ctx.beginPath();
    ctx.roundRect(iconCx - gw * 0.5, iconCy - gh * 0.5, gw, gh, 26);
    ctx.stroke();

    // D-pad on left
    ctx.fillRect(iconCx - gw * 0.32, iconCy - 5, 28, 10);
    ctx.fillRect(iconCx - gw * 0.32 + 9, iconCy - 14, 10, 28);

    // Buttons on right
    ctx.beginPath();
    ctx.arc(iconCx + gw * 0.22, iconCy - 10, 7, 0, Math.PI * 2);
    ctx.arc(iconCx + gw * 0.31, iconCy + 6, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Text layout centered in remaining horizontal region
  const textStartX = iconCx + iconR + 40;
  const textCenterX = textStartX + (opts.width - 48 - textStartX) * 0.5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (opts.subtitle) {
    // Auto-fit title font size cleanly inside available width
    const maxTextW = opts.width - textStartX - 70;
    let titleSize = Math.round(opts.height * 0.27);
    ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    while (ctx.measureText(opts.title).width > maxTextW && titleSize > 30) {
      titleSize -= 2;
      ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    }

    ctx.fillStyle = opts.titleColor ?? '#ffffff';
    ctx.fillText(opts.title, textCenterX, opts.height * 0.37);

    let subSize = Math.round(opts.height * 0.2);
    ctx.font = `600 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    while (ctx.measureText(opts.subtitle).width > maxTextW && subSize > 24) {
      subSize -= 2;
      ctx.font = `600 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    }

    ctx.fillStyle = opts.subtitleColor ?? opts.accentColor;
    ctx.fillText(opts.subtitle, textCenterX, opts.height * 0.69);
  } else {
    const maxTextW = opts.width - textStartX - 70;
    let titleSize = Math.round(opts.height * 0.38);
    ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    while (ctx.measureText(opts.title).width > maxTextW && titleSize > 36) {
      titleSize -= 2;
      ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.fillStyle = opts.titleColor ?? '#ffffff';
    ctx.fillText(opts.title, textCenterX, opts.height * 0.51);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPlazaBuildings(
  materials: MaterialLibrary,
  maxAnisotropy: number,
): PlazaBuildingsBundle {
  const group = new THREE.Group();
  group.name = 'PlazaBuildings';

  const walkableMeshes: THREE.Object3D[] = [];
  const colliders: Collider[] = [];
  const landmarks: { name: string; x: number; z: number; radius: number }[] = [];
  const doors: OutdoorDoorEntry[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  const localToWorldXZ = (
    bx: number,
    bz: number,
    rotY: number,
    lx: number,
    lz: number,
    ly = 0,
  ) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    return new THREE.Vector3(
      bx + lx * cosR + lz * sinR,
      ly,
      bz - lx * sinR + lz * cosR,
    );
  };

  const registerBuildingDoor = (
    parent: THREE.Group,
    opts: {
      id: string;
      buildingId: BuildingId;
      buildingName: string;
      bx: number;
      bz: number;
      rotY: number;
      doorZ: number;
      doorY: number;
      doorWidth: number;
      doorHeight: number;
      stepY: number;
      triggerZ: number;
      returnZ: number;
      accentHex: string;
    },
  ) => {
    // Central door seam + twin brass handles
    const seam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, opts.doorHeight * 0.9, 0.36)),
      darkFrameMat,
    );
    seam.position.set(0, opts.doorY, opts.doorZ);
    parent.add(seam);

    const handleGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.14));
    for (const hx of [-0.18, 0.18]) {
      const handle = new THREE.Mesh(handleGeo, materials.brushedBrass);
      handle.position.set(hx, opts.doorY - 0.15, opts.doorZ + 0.18);
      parent.add(handle);
    }

    // Subtle glowing threshold indicator on the top step in front of the door
    const thresholdMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(opts.accentHex),
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const thresholdRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.62, 0.78, 28)),
      thresholdMat,
    );
    thresholdRing.rotation.x = -Math.PI / 2;
    thresholdRing.position.set(0, opts.stepY + 0.025, opts.triggerZ - 0.15);
    parent.add(thresholdRing);

    // Raycastable door hit mesh
    const hitMat = trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.doorWidth + 0.7, opts.doorHeight + 0.4, 1.1)),
      hitMat,
    );
    hitMesh.position.set(0, opts.doorY, opts.doorZ + 0.35);
    hitMesh.userData.doorId = opts.id;
    parent.add(hitMesh);

    doors.push({
      id: opts.id,
      buildingId: opts.buildingId,
      buildingName: opts.buildingName,
      triggerPos: localToWorldXZ(opts.bx, opts.bz, opts.rotY, 0, opts.triggerZ, 0),
      approachPos: localToWorldXZ(opts.bx, opts.bz, opts.rotY, 0, opts.triggerZ + 0.45, 0),
      returnPos: localToWorldXZ(opts.bx, opts.bz, opts.rotY, 0, opts.returnZ, 0),
      returnYaw: opts.rotY,
      hitMesh,
      thresholdMat,
    });
  };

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

  // Shared architectural window & glass materials
  const warmWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fce5b4'),
      emissive: new THREE.Color('#ffcb75'),
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );

  const coolWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#a7d8f5'),
      emissive: new THREE.Color('#3b82f6'),
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.25,
    }),
  );

  const darkFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#232933'),
      roughness: 0.4,
      metalness: 0.72,
    }),
  );

  const addRooftopSign = (
    parent: THREE.Group,
    signW: number,
    signH: number,
    yCenter: number,
    zOffset: number,
    tex: THREE.CanvasTexture,
    frameMat: THREE.Material,
  ) => {
    const signGroup = new THREE.Group();
    signGroup.position.set(0, yCenter, zOffset);
    parent.add(signGroup);

    // Structural mounting posts anchoring sign to roofline
    const postGeo = trackGeo(new THREE.BoxGeometry(0.22, 1.35, 0.22));
    for (const px of [-signW * 0.34, 0, signW * 0.34]) {
      const post = new THREE.Mesh(postGeo, materials.castBronze);
      post.position.set(px, -signH * 0.5 - 0.45, -0.18);
      post.castShadow = true;
      signGroup.add(post);
    }

    // 3D Sign Backing Cabinet
    const backing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(signW + 0.36, signH + 0.34, 0.38)),
      frameMat,
    );
    backing.castShadow = true;
    signGroup.add(backing);

    // Subtle brass bevel collar
    const trim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(signW + 0.44, signH + 0.42, 0.14)),
      materials.brushedBrass,
    );
    trim.position.z = -0.06;
    signGroup.add(trim);

    // Self-illuminated crisp sign face facing plaza (+Z in building local coords)
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.52,
        roughness: 0.35,
        metalness: 0.05,
      }),
    );
    const frontFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(signW, signH)),
      faceMat,
    );
    frontFace.position.z = 0.205;
    signGroup.add(frontFace);

    // Mirror sign on rear face too so orbiting behind the building still reads clearly
    const backFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(signW, signH)),
      faceMat,
    );
    backFace.position.z = -0.205;
    backFace.rotation.y = Math.PI;
    signGroup.add(backFace);
  };

  // =========================================================================
  // 1. SCHOOL — Northwest Corner (-28, -28), facing plaza center
  // =========================================================================
  const buildSchool = (bx: number, bz: number) => {
    const rotY = Math.atan2(-bx, -bz); // Local +Z points toward (0,0)
    const bldg = new THREE.Group();
    bldg.position.set(bx, 0, bz);
    bldg.rotation.y = rotY;
    group.add(bldg);

    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#9e493b'),
        roughness: 0.82,
        metalness: 0.02,
      }),
    );
    const slateRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#333e4c'),
        roughness: 0.68,
        metalness: 0.12,
      }),
    );

    // Stone Forecourt Apron & Entrance Steps
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.2, 0.22, 14.5)),
      materials.terraceStone,
    );
    apron.position.set(0, -0.09, 2.0);
    apron.receiveShadow = true;
    bldg.add(apron);
    walkableMeshes.push(apron);

    const step1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.8, 0.16, 2.0)),
      materials.terraceStone,
    );
    step1.position.set(0, 0.1, 4.9);
    step1.receiveShadow = true;
    bldg.add(step1);
    walkableMeshes.push(step1);

    const step2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.2, 0.16, 1.4)),
      materials.terraceStone,
    );
    step2.position.set(0, 0.26, 4.35);
    step2.receiveShadow = true;
    bldg.add(step2);
    walkableMeshes.push(step2);

    // Main Brick Hall Body
    const mainHall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.6, 6.2, 8.2)),
      brickMat,
    );
    mainHall.position.set(0, 3.1, -0.2);
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    bldg.add(mainHall);

    // Limestone base water-table & upper cornice
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.0, 0.8, 8.6)),
      materials.terraceStone,
    );
    plinth.position.set(0, 0.4, -0.2);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    bldg.add(plinth);

    const cornice = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.3, 0.42, 8.9)),
      materials.terraceStone,
    );
    cornice.position.set(0, 6.32, -0.2);
    cornice.castShadow = true;
    bldg.add(cornice);

    // Hip/Pitched Slate Roof
    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(9.6, 2.1, 4)),
      slateRoofMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.68);
    roof.position.set(0, 7.5, -0.2);
    roof.castShadow = true;
    bldg.add(roof);

    // Front Classical Portico (4 columns + triangular pediment)
    const colGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 14));
    for (const cx of [-2.4, -0.95, 0.95, 2.4]) {
      const col = new THREE.Mesh(colGeo, materials.terraceStone);
      col.position.set(cx, 2.6, 4.45);
      col.castShadow = true;
      bldg.add(col);
    }
    const porticoHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.8, 0.55, 1.45)),
      materials.terraceStone,
    );
    porticoHeader.position.set(0, 5.15, 4.35);
    porticoHeader.castShadow = true;
    bldg.add(porticoHeader);

    // Double Oak & Glass Entry Doors
    const doorFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.35, 3.1, 0.28)),
      materials.timber,
    );
    doorFrame.position.set(0, 1.88, 4.1);
    bldg.add(doorFrame);

    const doorGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.85, 2.7, 0.3)),
      warmWindowMat,
    );
    doorGlass.position.set(0, 1.82, 4.14);
    bldg.add(doorGlass);

    registerBuildingDoor(bldg, {
      id: 'door-school',
      buildingId: 'school',
      buildingName: 'Guisguis National High School',
      bx,
      bz,
      rotY,
      doorZ: 4.18,
      doorY: 1.85,
      doorWidth: 2.35,
      doorHeight: 3.1,
      stepY: 0.34,
      triggerZ: 4.8,
      returnZ: 7.8,
      accentHex: '#f59e0b',
    });

    // Classroom Windows (2 rows flanking portico)
    const winGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.55, 0.16));
    const sillGeo = trackGeo(new THREE.BoxGeometry(1.35, 0.14, 0.26));
    for (const wx of [-5.2, -3.55, 3.55, 5.2]) {
      for (const wy of [2.1, 4.4]) {
        const win = new THREE.Mesh(winGeo, warmWindowMat);
        win.position.set(wx, wy, 3.92);
        bldg.add(win);

        const sill = new THREE.Mesh(sillGeo, materials.terraceStone);
        sill.position.set(wx, wy - 0.82, 3.95);
        bldg.add(sill);
      }
    }

    // Cupola Bell Tower on Roof
    const cupolaBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.1, 1.2, 2.1)),
      materials.terraceStone,
    );
    cupolaBase.position.set(0, 8.3, -0.6);
    cupolaBase.castShadow = true;
    bldg.add(cupolaBase);

    const cupolaSpire = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.25, 1.75, 8)),
      materials.brushedBrass,
    );
    cupolaSpire.position.set(0, 9.75, -0.6);
    cupolaSpire.castShadow = true;
    bldg.add(cupolaSpire);

    // Crisp 3D Rooftop Sign
    const schoolTex = trackTex(
      createSignTexture(
        {
          width: 2048,
          height: 400,
          bgTop: '#1f2d3d',
          bgBottom: '#141e29',
          borderColor: '#d9b56c',
          accentColor: '#eab308',
          title: 'Guisguis National',
          subtitle: 'High School',
          subtitleColor: '#f3d285',
          iconKind: 'school',
        },
        maxAnisotropy,
      ),
    );
    addRooftopSign(bldg, 11.8, 2.3, 8.35, 3.85, schoolTex, darkFrameMat);

    colliders.push({
      kind: 'obb',
      cx: bx,
      cz: bz,
      halfW: 7.2,
      halfD: 4.6,
      rotY,
    });
    landmarks.push({ name: 'Guisguis National High School', x: bx, z: bz, radius: 13.5 });
  };

  // =========================================================================
  // 2. (CLM)² CAED LILANIE MONIQUE MATH LEARNING CENTER — Northeast (28, -28)
  // =========================================================================
  const buildMathCenter = (bx: number, bz: number) => {
    const rotY = Math.atan2(-bx, -bz);
    const bldg = new THREE.Group();
    bldg.position.set(bx, 0, bz);
    bldg.rotation.y = rotY;
    group.add(bldg);

    const whiteArchMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f1efe9'),
        roughness: 0.45,
        metalness: 0.06,
      }),
    );
    const accentTealMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#0f766e'),
        roughness: 0.35,
        metalness: 0.25,
      }),
    );

    // Forecourt Stone Apron & Entry Steps
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.8, 0.22, 15.0)),
      materials.terraceStone,
    );
    apron.position.set(0, -0.09, 2.0);
    apron.receiveShadow = true;
    bldg.add(apron);
    walkableMeshes.push(apron);

    const entryStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.4, 0.14, 1.3)),
      materials.terraceStone,
    );
    entryStep.position.set(0, 0.08, 6.15);
    entryStep.receiveShadow = true;
    bldg.add(entryStep);
    walkableMeshes.push(entryStep);

    const entryDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.2, 0.26, 10.6)),
      materials.terraceStone,
    );
    entryDeck.position.set(0, 0.15, 0.4);
    entryDeck.receiveShadow = true;
    bldg.add(entryDeck);
    walkableMeshes.push(entryDeck);

    // Modernist Main Volume
    const coreBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.4, 6.4, 8.2)),
      whiteArchMat,
    );
    coreBody.position.set(0, 3.44, -0.5);
    coreBody.castShadow = true;
    coreBody.receiveShadow = true;
    bldg.add(coreBody);

    // Cantilevered Architectural Roof Slab
    const roofSlab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.0, 0.56, 10.4)),
      whiteArchMat,
    );
    roofSlab.position.set(0, 6.85, 0.15);
    roofSlab.castShadow = true;
    bldg.add(roofSlab);

    const roofAccentBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16.12, 0.16, 10.52)),
      accentTealMat,
    );
    roofAccentBand.position.set(0, 6.85, 0.15);
    bldg.add(roofAccentBand);

    // Double-Height Glass Atrium Facade + Vertical Timber/Bronze Louvers
    const glassAtrium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.6, 5.4, 0.22)),
      coolWindowMat,
    );
    glassAtrium.position.set(0, 3.15, 3.65);
    bldg.add(glassAtrium);

    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.16, 5.6, 0.45));
    for (let mx = -5.2; mx <= 5.25; mx += 1.3) {
      if (Math.abs(mx) < 1.25) continue; // Keep entrance doorway unobstructed
      const mullion = new THREE.Mesh(mullionGeo, materials.timber);
      mullion.position.set(mx, 3.25, 3.75);
      mullion.castShadow = true;
      bldg.add(mullion);
    }

    // Cantilevered Entrance Canopy + Clear Double Glass Doors
    const entryCanopy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.4, 0.24, 2.2)),
      accentTealMat,
    );
    entryCanopy.position.set(0, 3.48, 4.6);
    entryCanopy.castShadow = true;
    bldg.add(entryCanopy);

    const clmDoorFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.05, 3.12, 0.28)),
      accentTealMat,
    );
    clmDoorFrame.position.set(0, 1.82, 3.84);
    bldg.add(clmDoorFrame);

    const doorPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 2.86, 0.26)),
      warmWindowMat,
    );
    doorPanel.position.set(0, 1.72, 3.92);
    bldg.add(doorPanel);

    registerBuildingDoor(bldg, {
      id: 'door-clm2',
      buildingId: 'clm2',
      buildingName: '(CLM)² Math Learning Center',
      bx,
      bz,
      rotY,
      doorZ: 3.96,
      doorY: 1.72,
      doorWidth: 3.05,
      doorHeight: 3.1,
      stepY: 0.28,
      triggerZ: 5.15,
      returnZ: 8.0,
      accentHex: '#38bdf8',
    });

    // Architectural Polyhedron Sculpture on Forecourt Plinth (right side of entry)
    const sculpPlinth = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.85, 0.98, 0.65, 8)),
      materials.darkBasalt,
    );
    sculpPlinth.position.set(-5.8, 0.56, 4.9);
    sculpPlinth.castShadow = true;
    bldg.add(sculpPlinth);

    const mathSculpture = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(0.75, 0)),
      materials.brushedBrass,
    );
    mathSculpture.position.set(-5.8, 1.72, 4.9);
    mathSculpture.castShadow = true;
    bldg.add(mathSculpture);

    // Crisp 3D Rooftop Sign with full exact name
    const clm2Tex = trackTex(
      createSignTexture(
        {
          width: 2048,
          height: 400,
          bgTop: '#0f2336',
          bgBottom: '#0a1826',
          borderColor: '#d4af64',
          accentColor: '#38bdf8',
          title: '(CLM)² Caed Lilanie Monique',
          subtitle: 'Math Learning Center',
          subtitleColor: '#bae6fd',
          iconKind: 'math',
        },
        maxAnisotropy,
      ),
    );
    addRooftopSign(bldg, 12.6, 2.45, 8.95, 4.4, clm2Tex, darkFrameMat);

    colliders.push({
      kind: 'obb',
      cx: bx,
      cz: bz,
      halfW: 7.7,
      halfD: 4.8,
      rotY,
    });
    landmarks.push({
      name: '(CLM)² Caed Lilanie Monique Math Learning Center',
      x: bx,
      z: bz,
      radius: 14.0,
    });
  };

  // =========================================================================
  // 3. GAME CENTER — Southeast Corner (+28, +28), facing plaza center
  // =========================================================================
  const rotatingGameEmblems: THREE.Mesh[] = [];

  const buildGameCenter = (bx: number, bz: number) => {
    const rotY = Math.atan2(-bx, -bz);
    const bldg = new THREE.Group();
    bldg.position.set(bx, 0, bz);
    bldg.rotation.y = rotY;
    group.add(bldg);

    const slatePanelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#252b38'),
        roughness: 0.42,
        metalness: 0.38,
      }),
    );
    const amberGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#fbbf24'),
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 1.15,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );
    const skyGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#38bdf8'),
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 1.1,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );

    // Dark Basalt Forecourt Apron, Entry Step & Illuminated Podium
    const apron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.6, 0.22, 14.5)),
      materials.terraceStone,
    );
    apron.position.set(0, -0.09, 2.0);
    apron.receiveShadow = true;
    bldg.add(apron);
    walkableMeshes.push(apron);

    const gameStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.2, 0.14, 1.3)),
      materials.terraceStone,
    );
    gameStep.position.set(0, 0.08, 5.65);
    gameStep.receiveShadow = true;
    bldg.add(gameStep);
    walkableMeshes.push(gameStep);

    const podium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.6, 0.26, 9.8)),
      materials.darkBasalt,
    );
    podium.position.set(0, 0.15, 0.2);
    podium.receiveShadow = true;
    bldg.add(podium);
    walkableMeshes.push(podium);

    // Main Faceted Entertainment Hall
    const mainBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.8, 6.2, 8.2)),
      slatePanelMat,
    );
    mainBox.position.set(0, 3.36, -0.4);
    mainBox.castShadow = true;
    mainBox.receiveShadow = true;
    bldg.add(mainBox);

    // Angled Metallic Roof Crown
    const roofCrown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.5, 0.65, 8.9)),
      darkFrameMat,
    );
    roofCrown.position.set(0, 6.72, -0.4);
    roofCrown.castShadow = true;
    bldg.add(roofCrown);

    // Glowing Vertical Light Fins Flanking Entrance
    const finGeo = trackGeo(new THREE.BoxGeometry(0.18, 5.2, 0.48));
    for (const [fx, mat] of [
      [-5.6, skyGlowMat],
      [-4.1, amberGlowMat],
      [4.1, amberGlowMat],
      [5.6, skyGlowMat],
    ] as [number, THREE.Material][]) {
      const fin = new THREE.Mesh(finGeo, mat);
      fin.position.set(fx, 3.2, 3.8);
      bldg.add(fin);
    }

    // Angled Marquee Entrance Portal
    const portalHood = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.6, 0.34, 2.3)),
      darkFrameMat,
    );
    portalHood.position.set(0, 3.65, 4.45);
    portalHood.rotation.x = -0.1;
    portalHood.castShadow = true;
    bldg.add(portalHood);

    const portalTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.7, 0.1, 2.4)),
      amberGlowMat,
    );
    portalTrim.position.set(0, 3.52, 4.45);
    portalTrim.rotation.x = -0.1;
    bldg.add(portalTrim);

    // Illuminated Arcade Lobby Windows & Neon-Framed Double Doors
    const lobbyGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 3.2, 0.22)),
      coolWindowMat,
    );
    lobbyGlass.position.set(0, 1.9, 3.74);
    bldg.add(lobbyGlass);

    const gameDoorNeonTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.92, 3.16, 0.16)),
      skyGlowMat,
    );
    gameDoorNeonTrim.position.set(0, 1.84, 3.8);
    bldg.add(gameDoorNeonTrim);

    const gameDoorFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.76, 3.04, 0.24)),
      darkFrameMat,
    );
    gameDoorFrame.position.set(0, 1.79, 3.84);
    bldg.add(gameDoorFrame);

    const gameDoorLeafMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#38bdf8'),
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 0.48,
        roughness: 0.16,
        metalness: 0.25,
      }),
    );
    const gameDoorLeaf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.36, 2.8, 0.24)),
      gameDoorLeafMat,
    );
    gameDoorLeaf.position.set(0, 1.7, 3.91);
    bldg.add(gameDoorLeaf);

    registerBuildingDoor(bldg, {
      id: 'door-gameCenter',
      buildingId: 'gameCenter',
      buildingName: 'Game Center',
      bx,
      bz,
      rotY,
      doorZ: 3.96,
      doorY: 1.7,
      doorWidth: 2.76,
      doorHeight: 3.04,
      stepY: 0.28,
      triggerZ: 4.9,
      returnZ: 7.8,
      accentHex: '#38bdf8',
    });

    // Side Display Windows
    for (const wx of [-4.85, 4.85]) {
      const sideWin = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.1, 2.2, 0.22)),
        amberGlowMat,
      );
      sideWin.position.set(wx, 2.3, 3.72);
      bldg.add(sideWin);
    }

    // Twin Rotating Geometric Octahedron Trophies on Roof Corners
    const emblemGeo = trackGeo(new THREE.OctahedronGeometry(0.65, 0));
    for (const ex of [-5.8, 5.8]) {
      const ped = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.28, 0.35, 0.7, 8)),
        darkFrameMat,
      );
      ped.position.set(ex, 7.35, 3.2);
      bldg.add(ped);

      const emblem = new THREE.Mesh(emblemGeo, ex < 0 ? skyGlowMat : amberGlowMat);
      emblem.position.set(ex, 8.35, 3.2);
      emblem.castShadow = true;
      bldg.add(emblem);
      rotatingGameEmblems.push(emblem);
    }

    // Crisp 3D Rooftop Sign
    const gameTex = trackTex(
      createSignTexture(
        {
          width: 1440,
          height: 340,
          bgTop: '#141926',
          bgBottom: '#0b0e17',
          borderColor: '#f59e0b',
          accentColor: '#38bdf8',
          title: 'GAME CENTER',
          subtitle: 'ARCADE · LOUNGE · ARENA',
          subtitleColor: '#fde047',
          iconKind: 'game',
        },
        maxAnisotropy,
      ),
    );
    addRooftopSign(bldg, 9.6, 2.25, 8.65, 3.85, gameTex, darkFrameMat);

    colliders.push({
      kind: 'obb',
      cx: bx,
      cz: bz,
      halfW: 7.3,
      halfD: 4.5,
      rotY,
    });
    landmarks.push({ name: 'Game Center', x: bx, z: bz, radius: 13.5 });
  };

  // Place the three buildings cleanly at three diagonal corners facing plaza center
  buildSchool(-28.0, -28.0);
  buildMathCenter(28.0, -28.0);
  buildGameCenter(28.0, 28.0);

  const update = (dt: number) => {
    for (let i = 0; i < rotatingGameEmblems.length; i++) {
      rotatingGameEmblems[i].rotation.y += dt * (i % 2 === 0 ? 1.1 : -1.1);
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    localMaterials.forEach((m) => m.dispose());
    localTextures.forEach((t) => t.dispose());
  };

  return {
    group,
    walkableMeshes,
    colliders,
    landmarks,
    doors,
    update,
    dispose,
  };
}
