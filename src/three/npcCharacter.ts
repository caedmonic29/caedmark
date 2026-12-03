import * as THREE from 'three';
import type { BuildingId } from './types';

export interface RoomNpcOptions {
  id: string;
  buildingId: BuildingId;
  npcName: string;
  npcRole: string;
  position: THREE.Vector3;
  yaw: number;
  accentHex: string;
  maxAnisotropy: number;
}

export interface RoomNpc {
  id: string;
  buildingId: BuildingId;
  npcName: string;
  npcRole: string;
  group: THREE.Group;
  triggerPos: THREE.Vector3;
  approachPos: THREE.Vector3;
  hitMesh: THREE.Mesh;
  setName: (nextName: string) => void;
  update: (dt: number, elapsed: number, isNearby: boolean) => void;
  dispose: () => void;
}

function createTalkBadgeTexture(
  npcName: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded speech bubble card
  const x = 32;
  const y = 18;
  const w = canvas.width - 64;
  const h = 204;
  const r = 34;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Pointer tail
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.5 - 24, y + h - 2);
  ctx.lineTo(canvas.width * 0.5, y + h + 32);
  ctx.lineTo(canvas.width * 0.5 + 24, y + h - 2);
  ctx.closePath();
  ctx.fill();

  // Crisp accent border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // NPC Name (top row, auto-sized to fit cleanly)
  const cleanName = npcName.trim() || 'Guide';
  const maxNameW = w - 68;
  let nameSize = 56;
  ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(cleanName).width > maxNameW && nameSize > 30) {
    nameSize -= 2;
    ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanName, canvas.width * 0.5, y + 66);

  // Subtle divider line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 114);
  ctx.lineTo(x + w - 48, y + 114);
  ctx.stroke();

  // Bottom row: speech dot icon + "Talk"
  const talkCenterY = y + 158;
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(canvas.width * 0.5 - 64, talkCenterY, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(canvas.width * 0.5 - 70, talkCenterY, 3.5, 0, Math.PI * 2);
  ctx.arc(canvas.width * 0.5 - 58, talkCenterY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accentHex;
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Talk', canvas.width * 0.5 - 32, talkCenterY + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRoomNpc(
  opts: RoomNpcOptions,
  contactShadowMaterial: THREE.MeshBasicMaterial,
): RoomNpc {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.position.copy(opts.position);
  root.rotation.y = opts.yaw;

  // Theme palette per building NPC
  const theme =
    opts.buildingId === 'school'
      ? {
          topColor: '#1e3a5f', // Navy teacher blazer
          innerColor: '#f8fafc', // Cream blouse
          pantsColor: '#334155',
          skinColor: '#e4b795',
          hairColor: '#3a261c',
          shoeColor: '#292524',
          accentColor: '#f59e0b',
        }
      : opts.buildingId === 'clm2'
        ? {
            topColor: '#0f766e', // Teal math mentor vest
            innerColor: '#ffffff',
            pantsColor: '#a89173', // Khaki chinos
            skinColor: '#dfb08c',
            hairColor: '#1e293b',
            shoeColor: '#e2e8f0',
            accentColor: '#38bdf8',
          }
        : {
            topColor: '#18181b', // Charcoal arcade host bomber jacket
            innerColor: '#2563eb',
            pantsColor: '#1e293b',
            skinColor: '#d9a47e',
            hairColor: '#111827',
            shoeColor: '#38bdf8',
            accentColor: '#f472b6',
          };

  const topMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.topColor, roughness: 0.7, metalness: 0.06 }),
  );
  const innerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.innerColor, roughness: 0.8 }),
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.pantsColor, roughness: 0.78 }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.skinColor, roughness: 0.62 }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.hairColor, roughness: 0.82 }),
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: theme.shoeColor, roughness: 0.45 }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      emissive: theme.accentColor,
      emissiveIntensity: opts.buildingId === 'gameCenter' ? 0.9 : 0.25,
      roughness: 0.35,
    }),
  );

  // Contact shadow & subtle interactive floor ring
  const shadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.1, 1.1)),
    contactShadowMaterial,
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);

  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(opts.accentHex),
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const floorRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.62, 0.76, 28)),
    ringMat,
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.024;
  root.add(floorRing);

  // Articulated Body
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.86, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.18, 0.25)), pantsMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.72, 10)),
      pantsMat,
    );
    leg.position.set(side * 0.11, -0.42, 0);
    leg.castShadow = true;
    pelvis.add(leg);

    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.24)), shoeMat);
    shoe.position.set(side * 0.11, -0.81, 0.04);
    shoe.castShadow = true;
    pelvis.add(shoe);
  }

  // Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.09, 0);
  pelvis.add(torsoPivot);

  const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.48, 0.27)), topMat);
  chest.position.y = 0.24;
  chest.castShadow = true;
  torsoPivot.add(chest);

  const shirtFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.42, 0.285)), innerMat);
  shirtFront.position.set(0, 0.26, 0.005);
  torsoPivot.add(shirtFront);

  // Theme-specific torso accessory
  if (opts.buildingId === 'school') {
    // Gold lapel pin / scarf accent
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.03)), accentMat);
    badge.position.set(0.14, 0.35, 0.145);
    torsoPivot.add(badge);
  } else if (opts.buildingId === 'clm2') {
    // Cheerful sky-blue bowtie
    const bowtie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.065, 0.05)), accentMat);
    bowtie.position.set(0, 0.45, 0.15);
    torsoPivot.add(bowtie);
  } else {
    // Neon glowing collar & zipper stripe on arcade host jacket
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.44, 0.295)), accentMat);
    stripe.position.set(0, 0.24, 0.01);
    torsoPivot.add(stripe);
  }

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.54, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 10)), skinMat);
  neck.position.y = 0.02;
  headPivot.add(neck);

  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.29, 0.28)), skinMat);
  head.position.y = 0.19;
  head.castShadow = true;
  headPivot.add(head);

  const hairTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.11, 0.31)), hairMat);
  hairTop.position.set(0, 0.31, -0.01);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  // Expressive Eyes
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#0f172a' }));
  for (const ex of [-0.06, 0.06]) {
    const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.038, 0.02)), eyeMat);
    eye.position.set(ex, 0.21, 0.142);
    headPivot.add(eye);
  }

  // Theme-specific head & handheld props
  if (opts.buildingId === 'school') {
    // Neat short back hair + teacher glasses
    const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.295, 0.18, 0.08)), hairMat);
    hairBack.position.set(0, 0.2, -0.12);
    headPivot.add(hairBack);

    const glassesBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.03)), accentMat);
    glassesBar.position.set(0, 0.22, 0.15);
    headPivot.add(glassesBar);
  } else if (opts.buildingId === 'clm2') {
    // Hair quiff
    const quiff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.14)), hairMat);
    quiff.position.set(0, 0.36, 0.08);
    headPivot.add(quiff);
  } else {
    // Cool neon-tinted shades + headset
    const shades = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 0.075, 0.04)), accentMat);
    shades.position.set(0, 0.21, 0.15);
    headPivot.add(shades);

    for (const hx of [-0.16, 0.16]) {
      const earCup = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10)),
        accentMat,
      );
      earCup.rotation.z = Math.PI / 2;
      earCup.position.set(hx, 0.21, 0);
      headPivot.add(earCup);
    }
  }

  // Arms
  const buildNpcArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.3, 0.42, 0);
    torsoPivot.add(armGroup);

    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.48, 10)),
      topMat,
    );
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 10)), skinMat);
    hand.position.y = -0.48;
    armGroup.add(hand);

    return armGroup;
  };

  const leftArm = buildNpcArm(1);
  const rightArm = buildNpcArm(-1);

  if (opts.buildingId === 'school') {
    // Teacher holds a red textbook/gradebook
    const book = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.06)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.65 })),
    );
    book.position.set(0, -0.46, 0.12);
    book.rotation.x = -0.5;
    rightArm.add(book);
    rightArm.rotation.x = -0.45;
  } else if (opts.buildingId === 'clm2') {
    // Math mentor holds a floating glowing octahedron model
    const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), accentMat);
    crystal.position.set(0, -0.46, 0.16);
    leftArm.add(crystal);
    leftArm.rotation.x = -0.55;
  } else {
    // Arcade host holds a glowing mini controller / badge
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.06)), accentMat);
    pad.position.set(0, -0.48, 0.12);
    leftArm.add(pad);
    leftArm.rotation.x = -0.4;
  }

  // Floating Name + 'Talk' Indicator Sprite above NPC head
  let currentNpcName = opts.npcName;
  let talkTex = createTalkBadgeTexture(currentNpcName, opts.accentHex, opts.maxAnisotropy);
  const talkMat = trackMat(
    new THREE.SpriteMaterial({
      map: talkTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    }),
  );
  const talkSprite = new THREE.Sprite(talkMat);
  talkSprite.position.set(0, 2.46, 0);
  talkSprite.scale.set(1.5, 0.66, 1);
  root.add(talkSprite);

  // Invisible Raycast Hitbox covering character + floating Talk indicator
  const hitMat = trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 2.75, 1.05)), hitMat);
  hitMesh.position.set(0, 1.4, 0);
  hitMesh.userData.npcId = opts.id;
  root.add(hitMesh);

  // Approach spot 1.65m directly in front of the NPC (+Z in local yaw)
  const forwardX = Math.sin(opts.yaw);
  const forwardZ = Math.cos(opts.yaw);
  const approachPos = new THREE.Vector3(
    opts.position.x + forwardX * 1.65,
    opts.position.y,
    opts.position.z + forwardZ * 1.65,
  );

  let idlePhase = opts.buildingId === 'school' ? 0 : opts.buildingId === 'clm2' ? 1.8 : 3.4;

  const setName = (nextName: string) => {
    const normalized = nextName.trim() || 'Guide';
    if (normalized === currentNpcName) return;
    currentNpcName = normalized;
    npcObj.npcName = normalized;
    const prevTex = talkTex;
    talkTex = createTalkBadgeTexture(normalized, opts.accentHex, opts.maxAnisotropy);
    talkMat.map = talkTex;
    talkMat.needsUpdate = true;
    prevTex.dispose();
  };

  const update = (dt: number, elapsed: number, isNearby: boolean) => {
    idlePhase += dt;

    // Gentle idle breathing & friendly head movement
    pelvis.position.y = 0.86 + Math.sin(idlePhase * 2.2) * 0.015;
    headPivot.rotation.y = Math.sin(idlePhase * 0.85) * 0.14;
    headPivot.rotation.x = Math.sin(idlePhase * 1.6) * 0.03;

    // Gentle welcoming wave/gesture on free arm when player approaches
    const waveAmt = isNearby ? 0.25 + Math.sin(elapsed * 4.2) * 0.16 : Math.sin(idlePhase * 1.8) * 0.04;
    if (opts.buildingId === 'school') {
      leftArm.rotation.z = 0.12 + waveAmt * 0.45;
      leftArm.rotation.x = isNearby ? -0.35 : 0;
    } else {
      rightArm.rotation.z = -0.12 - waveAmt * 0.45;
      rightArm.rotation.x = isNearby ? -0.35 : 0;
    }

    // Floating Talk badge gentle hover & subtle emphasis when close
    talkSprite.position.y = 2.46 + Math.sin(elapsed * 2.6) * 0.075;
    const targetScale = isNearby ? 1.12 : 1.0;
    talkSprite.scale.set(1.5 * targetScale, 0.66 * targetScale, 1);

    ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, isNearby ? 0.88 : 0.34, 10, dt);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    talkTex.dispose();
  };

  const npcObj: RoomNpc = {
    id: opts.id,
    buildingId: opts.buildingId,
    npcName: currentNpcName,
    npcRole: opts.npcRole,
    group: root,
    triggerPos: opts.position.clone(),
    approachPos,
    hitMesh,
    setName,
    update,
    dispose,
  };

  return npcObj;
}
