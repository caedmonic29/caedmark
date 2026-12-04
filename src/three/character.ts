import * as THREE from 'three';
import {
  DEFAULT_CHARACTER_APPEARANCE,
  type CharacterAppearance,
} from '../config/characterPresets';
import type { MovementState } from './types';

export interface ArticulatedCharacter {
  group: THREE.Group;
  contactShadow: THREE.Mesh;
  setAppearance: (appearance: CharacterAppearance) => void;
  update: (
    dt: number,
    horizontalSpeed: number,
    maxSpeed: number,
    isGrounded: boolean,
    verticalVelocity: number,
    turnAngleDelta: number,
    groundY: number,
    isSeated?: boolean,
  ) => MovementState;
  dispose: () => void;
}

function createPlayerNameTexture(
  guestName: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const label = guestName.trim();
  const maxTextW = 420;
  let fontSize = 50;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(label).width > maxTextW && fontSize > 26) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  }

  const textWidth = ctx.measureText(label).width;
  const boxW = Math.min(canvas.width - 24, Math.max(180, textWidth + 68));
  const boxH = 82;
  const boxX = (canvas.width - boxW) * 0.5;
  const boxY = 14;
  const radius = 22;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, radius);
  ctx.fill();

  // Subtle downward pointer
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.5 - 12, boxY + boxH - 1);
  ctx.lineTo(canvas.width * 0.5, boxY + boxH + 16);
  ctx.lineTo(canvas.width * 0.5 + 12, boxY + boxH - 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, radius);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width * 0.5, boxY + boxH * 0.5 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createArticulatedCharacter(
  contactShadowMaterial: THREE.MeshBasicMaterial,
  initialAppearance: CharacterAppearance = DEFAULT_CHARACTER_APPEARANCE,
  maxAnisotropy = 4,
): ArticulatedCharacter {
  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  // Local forward is +Z, character stands on y = 0 at bottom-center pivot
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Calibrated PBR materials with >= 0.25 roughness contrast
  const topMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.topHex),
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.accentHex),
      roughness: 0.8,
      metalness: 0.04,
    }),
  );
  const bottomMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.bottomHex),
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const innerShirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f4f4f0'),
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const sockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f1f5f9'),
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.skinHex),
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const blushMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e08a7e'),
      roughness: 0.75,
      metalness: 0.0,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.hairHex),
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6b4228'),
      roughness: 0.45,
      metalness: 0.08,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d6ae62'),
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eceae4'),
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#181c22'),
      roughness: 0.14,
      metalness: 0.75,
    }),
  );
  const clearLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dbeafe'),
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.35,
    }),
  );
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#14171f' }));
  const eyeWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
  const mouthMat = trackMat(new THREE.MeshBasicMaterial({ color: '#8f4f47' }));

  // 1. Pelvis / Hip Hub (center at y = 0.86)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.86, 0);
  bodyRig.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.26)),
    bottomMat,
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Belt + Brass Buckle (for jacket / blazer / cardigan trousers)
  const beltGroup = new THREE.Group();
  const beltMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.28)),
    leatherMat,
  );
  beltMesh.position.set(0, 0.07, 0);
  beltMesh.castShadow = true;
  beltGroup.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.065, 0.04)),
    brassMat,
  );
  buckleMesh.position.set(0, 0.07, 0.135);
  beltGroup.add(buckleMesh);
  pelvisPivot.add(beltGroup);

  // Female Pleated Skirt Group (mounted on pelvisPivot)
  const skirtGroup = new THREE.Group();
  const skirtBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.2, 0.31, 0.29, 16)),
    bottomMat,
  );
  skirtBody.scale.set(1.06, 1, 0.78);
  skirtBody.position.set(0, -0.08, 0);
  skirtBody.castShadow = true;
  skirtBody.receiveShadow = true;
  skirtGroup.add(skirtBody);

  const skirtWaistband = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 16)),
    accentMat,
  );
  skirtWaistband.scale.set(1.06, 1, 0.78);
  skirtWaistband.position.set(0, 0.065, 0);
  skirtGroup.add(skirtWaistband);

  // Subtle skirt hem stripe
  const skirtStripe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.292, 0.308, 0.032, 16)),
    accentMat,
  );
  skirtStripe.scale.set(1.06, 1, 0.78);
  skirtStripe.position.set(0, -0.2, 0);
  skirtGroup.add(skirtStripe);
  pelvisPivot.add(skirtGroup);

  // 2. Upper Torso & Outfit Layers (pivots from pelvis)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.09, 0);
  pelvisPivot.add(torsoPivot);

  const chestMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.28)),
    topMat,
  );
  chestMesh.position.set(0, 0.24, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoPivot.add(chestMesh);

  // Female subtle bust/waist contour
  const femaleContourMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.17, 0.09)),
    topMat,
  );
  femaleContourMesh.position.set(0, 0.32, 0.11);
  femaleContourMesh.castShadow = true;
  torsoPivot.add(femaleContourMesh);

  // Male explorer jacket lower flared hem
  const hemMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.16, 12)),
    topMat,
  );
  hemMesh.scale.set(1.05, 1, 0.65);
  hemMesh.position.set(0, 0.02, 0);
  hemMesh.castShadow = true;
  torsoPivot.add(hemMesh);

  // Outfit Detail A: Explorer Jacket (scarf + leather satchel backpack)
  const jacketExtras = new THREE.Group();
  const scarfMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.155, 0.055, 10, 20)),
    accentMat,
  );
  scarfMesh.rotation.x = Math.PI / 2;
  scarfMesh.position.set(0, 0.49, 0.01);
  scarfMesh.castShadow = true;
  jacketExtras.add(scarfMesh);

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.26, -0.2);
  const packBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.14)),
    leatherMat,
  );
  packBody.castShadow = true;
  packGroup.add(packBody);
  const packFlap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.34, 0.12, 0.155)),
    leatherMat,
  );
  packFlap.position.set(0, 0.13, -0.005);
  packFlap.castShadow = true;
  packGroup.add(packFlap);
  const packClasp = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.05, 0.03)),
    brassMat,
  );
  packClasp.position.set(0, 0.08, -0.08);
  packGroup.add(packClasp);
  jacketExtras.add(packGroup);
  torsoPivot.add(jacketExtras);

  // Outfit Detail B: Hoodie (back hood + pocket + drawstrings)
  const hoodieExtras = new THREE.Group();
  const hoodBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.34, 0.18, 0.16)),
    topMat,
  );
  hoodBack.position.set(0, 0.46, -0.15);
  hoodBack.rotation.x = 0.25;
  hoodBack.castShadow = true;
  hoodieExtras.add(hoodBack);

  const hoodiePocket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.04)),
    accentMat,
  );
  hoodiePocket.position.set(0, 0.11, 0.145);
  hoodieExtras.add(hoodiePocket);

  for (const sx of [-0.045, 0.045]) {
    const stringMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.02, 0.16, 0.02)),
      innerShirtMat,
    );
    stringMesh.position.set(sx, 0.39, 0.145);
    hoodieExtras.add(stringMesh);
  }
  torsoPivot.add(hoodieExtras);

  // Outfit Detail C: Blazer / Cardigan / Varsity shirt front + collar
  const shirtFrontExtras = new THREE.Group();
  const shirtFrontMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.41, 0.03)),
    innerShirtMat,
  );
  shirtFrontMesh.position.set(0, 0.26, 0.135);
  shirtFrontExtras.add(shirtFrontMesh);

  const lapelTie = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.035)),
    accentMat,
  );
  lapelTie.position.set(0, 0.34, 0.145);
  shirtFrontExtras.add(lapelTie);
  torsoPivot.add(shirtFrontExtras);

  // Varsity white chest stripe
  const varsityExtras = new THREE.Group();
  const varsityCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.14, 0.036, 8, 18)),
    accentMat,
  );
  varsityCollar.rotation.x = Math.PI / 2;
  varsityCollar.position.set(0, 0.48, 0);
  varsityExtras.add(varsityCollar);

  const varsityStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.41, 0.055, 0.295)),
    accentMat,
  );
  varsityStripe.position.set(0, 0.05, 0);
  varsityExtras.add(varsityStripe);
  torsoPivot.add(varsityExtras);

  // 3. Head + Facial Details + 6 Modular Hairstyles + Eyewear
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.54, 0);
  torsoPivot.add(headPivot);

  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.072, 0.082, 0.1, 12)),
    skinMat,
  );
  neckMesh.position.set(0, 0.02, 0);
  headPivot.add(neckMesh);

  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.29, 0.28)),
    skinMat,
  );
  headMesh.position.set(0, 0.19, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Expressive Eyes, Sclera, Mouth & Subtle Cheek Blush
  for (const side of [-1, 1] as const) {
    const eyeBg = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.048, 0.044, 0.015)),
      eyeWhiteMat,
    );
    eyeBg.position.set(side * 0.062, 0.205, 0.141);
    headPivot.add(eyeBg);

    const pupil = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.038, 0.018)),
      eyeMat,
    );
    pupil.position.set(side * 0.06, 0.204, 0.144);
    headPivot.add(pupil);

    const brow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.016, 0.016)),
      hairMat,
    );
    brow.position.set(side * 0.062, 0.245, 0.143);
    headPivot.add(brow);
  }

  const smileMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.075, 0.018, 0.014)),
    mouthMat,
  );
  smileMesh.position.set(0, 0.125, 0.142);
  headPivot.add(smileMesh);

  const femaleFaceDetails = new THREE.Group();
  for (const side of [-1, 1] as const) {
    // Subtle cheek blush + winged lash corners
    const blush = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.042, 0.022, 0.012)),
      blushMat,
    );
    blush.position.set(side * 0.088, 0.165, 0.141);
    femaleFaceDetails.add(blush);

    const lash = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.022, 0.012, 0.014)),
      eyeMat,
    );
    lash.position.set(side * 0.09, 0.222, 0.144);
    lash.rotation.z = side * 0.3;
    femaleFaceDetails.add(lash);
  }
  headPivot.add(femaleFaceDetails);

  // Eyewear variants
  const sunglassesGroup = new THREE.Group();
  const visorBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.065, 0.04)),
    visorMat,
  );
  visorBar.position.set(0, 0.205, 0.15);
  sunglassesGroup.add(visorBar);
  const visorTemple = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.295, 0.02, 0.14)),
    brassMat,
  );
  visorTemple.position.set(0, 0.215, 0.07);
  sunglassesGroup.add(visorTemple);
  headPivot.add(sunglassesGroup);

  const glassesGroup = new THREE.Group();
  const bridge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.045, 0.016, 0.02)),
    brassMat,
  );
  bridge.position.set(0, 0.21, 0.155);
  glassesGroup.add(bridge);
  for (const gx of [-0.064, 0.064]) {
    const rim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.084, 0.066, 0.02)),
      visorMat,
    );
    rim.position.set(gx, 0.205, 0.152);
    glassesGroup.add(rim);
    const lens = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.068, 0.05, 0.024)),
      clearLensMat,
    );
    lens.position.set(gx, 0.205, 0.153);
    glassesGroup.add(lens);
  }
  headPivot.add(glassesGroup);

  // Hairstyles (6 clean groups)
  // H1: Male Classic Short
  const hairShort = new THREE.Group();
  const shortCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.305, 0.11, 0.31)), hairMat);
  shortCap.position.set(0, 0.31, -0.01);
  shortCap.castShadow = true;
  hairShort.add(shortCap);
  const shortBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.295, 0.19, 0.09)), hairMat);
  shortBack.position.set(0, 0.2, -0.115);
  shortBack.castShadow = true;
  hairShort.add(shortBack);
  headPivot.add(hairShort);

  // H2: Male Textured Quiff
  const hairQuiff = new THREE.Group();
  const quiffBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.305, 0.105, 0.31)), hairMat);
  quiffBase.position.set(0, 0.305, -0.01);
  quiffBase.castShadow = true;
  hairQuiff.add(quiffBase);
  const quiffWave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.105, 0.15)), hairMat);
  quiffWave.position.set(0, 0.365, 0.08);
  quiffWave.rotation.x = -0.18;
  quiffWave.castShadow = true;
  hairQuiff.add(quiffWave);
  const quiffBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.295, 0.18, 0.08)), hairMat);
  quiffBack.position.set(0, 0.2, -0.115);
  hairQuiff.add(quiffBack);
  headPivot.add(hairQuiff);

  // H3: Male Street Cap
  const hairCap = new THREE.Group();
  const capCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.315, 0.12, 0.315)), accentMat);
  capCrown.position.set(0, 0.315, -0.005);
  capCrown.castShadow = true;
  hairCap.add(capCrown);
  const capBrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.028, 0.16)), accentMat);
  capBrim.position.set(0, 0.268, 0.175);
  capBrim.rotation.x = 0.08;
  capBrim.castShadow = true;
  hairCap.add(capBrim);
  const capUnderHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.15, 0.08)), hairMat);
  capUnderHair.position.set(0, 0.19, -0.115);
  hairCap.add(capUnderHair);
  headPivot.add(hairCap);

  // H4: Female High Ponytail
  const hairPonytail = new THREE.Group();
  const ponyCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.305, 0.11, 0.31)), hairMat);
  ponyCrown.position.set(0, 0.31, -0.01);
  ponyCrown.castShadow = true;
  hairPonytail.add(ponyCrown);
  const ponyBangs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.06, 0.05)), hairMat);
  ponyBangs.position.set(0.02, 0.285, 0.145);
  ponyBangs.rotation.z = -0.12;
  hairPonytail.add(ponyBangs);
  const ponyBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.17, 0.08)), hairMat);
  ponyBack.position.set(0, 0.21, -0.115);
  hairPonytail.add(ponyBack);
  const ponyTie = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 10)), accentMat);
  ponyTie.rotation.x = Math.PI / 2;
  ponyTie.position.set(0, 0.29, -0.165);
  hairPonytail.add(ponyTie);
  const ponyTailPivot = new THREE.Group();
  ponyTailPivot.position.set(0, 0.29, -0.18);
  const ponyTailStrand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 10)),
    hairMat,
  );
  ponyTailStrand.position.set(0, -0.14, -0.06);
  ponyTailStrand.rotation.x = 0.34;
  ponyTailStrand.castShadow = true;
  ponyTailPivot.add(ponyTailStrand);
  hairPonytail.add(ponyTailPivot);
  headPivot.add(hairPonytail);

  // H5: Female Long Waves
  const hairLong = new THREE.Group();
  const longCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.315, 0.115, 0.32)), hairMat);
  longCrown.position.set(0, 0.31, -0.01);
  longCrown.castShadow = true;
  hairLong.add(longCrown);
  const longBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.33, 0.44, 0.11)), hairMat);
  longBack.position.set(0, 0.08, -0.135);
  longBack.castShadow = true;
  hairLong.add(longBack);
  for (const side of [-1, 1] as const) {
    const sideLock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.34, 0.13)), hairMat);
    sideLock.position.set(side * 0.15, 0.13, -0.01);
    sideLock.castShadow = true;
    hairLong.add(sideLock);
  }
  headPivot.add(hairLong);

  // H6: Female Chic Bob
  const hairBob = new THREE.Group();
  const bobCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.315, 0.115, 0.315)), hairMat);
  bobCrown.position.set(0, 0.31, -0.01);
  bobCrown.castShadow = true;
  hairBob.add(bobCrown);
  const bobBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.325, 0.26, 0.11)), hairMat);
  bobBack.position.set(0, 0.16, -0.125);
  bobBack.castShadow = true;
  hairBob.add(bobBack);
  const bobBangs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.065, 0.055)), hairMat);
  bobBangs.position.set(0, 0.285, 0.145);
  hairBob.add(bobBangs);
  for (const side of [-1, 1] as const) {
    const bobSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.24, 0.16)), hairMat);
    bobSide.position.set(side * 0.15, 0.17, -0.015);
    bobSide.castShadow = true;
    hairBob.add(bobSide);
  }
  headPivot.add(hairBob);

  // 4. Articulated Arms (Left & Right)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.43, 0);
    torsoPivot.add(shoulder);

    const upperArm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.28, 10)),
      topMat,
    );
    upperArm.position.set(0, -0.12, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.05, 0.24, 10)),
      topMat,
    );
    forearm.position.set(0, -0.11, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.056, 10, 10)),
      skinMat,
    );
    hand.position.set(0, -0.24, 0);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow, upperArm, forearm, hand };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // 5. Articulated Legs (Left & Right) with Thigh, Calf, Sneaker
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.06, 0);
    pelvisPivot.add(hip);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.082, 0.072, 0.38, 10)),
      bottomMat,
    );
    thigh.position.set(0, -0.19, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.36, 10)),
      bottomMat,
    );
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.135, 0.09, 0.24)),
      shoeMat,
    );
    shoe.position.set(0, -0.375, 0.045);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    knee.add(shoe);

    return { hip, knee, thigh, calf, shoe };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // 6. Floating Guest Nameplate Sprite above character's head
  let currentBadgeName = '';
  let currentBadgeAccent = '';
  let nameTex: THREE.CanvasTexture | null = null;
  const nameMat = trackMat(
    new THREE.SpriteMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
    }),
  );
  const nameSprite = new THREE.Sprite(nameMat);
  nameSprite.position.set(0, 2.22, 0);
  nameSprite.scale.set(1.5, 0.375, 1);
  nameSprite.visible = false;
  root.add(nameSprite);

  // 7. Soft Radial Contact Shadow Disc (grounded independently on floor height)
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.15, 1.15)),
    contactShadowMaterial,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0);
  contactShadow.renderOrder = 1;

  // Apply appearance dynamically without reallocating geometries
  const setAppearance = (appearance: CharacterAppearance) => {
    topMat.color.set(appearance.topHex);
    accentMat.color.set(appearance.accentHex);
    bottomMat.color.set(appearance.bottomHex);
    skinMat.color.set(appearance.skinHex);
    hairMat.color.set(appearance.hairHex);

    const isFemale = appearance.gender === 'female';
    const hasSkirt =
      isFemale && (appearance.outfit === 'skirt' || appearance.outfit === 'varsity');

    // Silhouette proportions
    pelvisMesh.scale.set(isFemale ? 0.94 : 1, 1, isFemale ? 0.94 : 1);
    chestMesh.scale.set(isFemale ? 0.85 : 1, 1, isFemale ? 0.88 : 1);
    femaleContourMesh.visible = isFemale;
    femaleFaceDetails.visible = isFemale;

    const shoulderX = isFemale ? 0.265 : 0.31;
    const armScale = isFemale ? 0.84 : 1;
    leftArm.shoulder.position.x = shoulderX;
    rightArm.shoulder.position.x = -shoulderX;
    leftArm.shoulder.scale.setScalar(armScale);
    rightArm.shoulder.scale.setScalar(armScale);

    const hipX = isFemale ? 0.1 : 0.115;
    const legXZ = isFemale ? 0.88 : 1;
    leftLeg.hip.position.x = hipX;
    rightLeg.hip.position.x = -hipX;
    leftLeg.thigh.scale.set(legXZ, 1, legXZ);
    rightLeg.thigh.scale.set(legXZ, 1, legXZ);
    leftLeg.calf.scale.set(legXZ, 1, legXZ);
    rightLeg.calf.scale.set(legXZ, 1, legXZ);

    // Skirt vs trousers leg materials
    skirtGroup.visible = hasSkirt;
    beltGroup.visible = !hasSkirt;
    leftLeg.thigh.material = hasSkirt ? skinMat : bottomMat;
    rightLeg.thigh.material = hasSkirt ? skinMat : bottomMat;
    leftLeg.calf.material = hasSkirt ? sockMat : bottomMat;
    rightLeg.calf.material = hasSkirt ? sockMat : bottomMat;
    shoeMat.color.set(isFemale ? '#f8fafc' : '#eceae4');

    // Outfit layers
    hemMesh.visible = appearance.outfit === 'jacket';
    jacketExtras.visible = appearance.outfit === 'jacket';
    hoodieExtras.visible = appearance.outfit === 'hoodie';
    shirtFrontExtras.visible =
      appearance.outfit === 'blazer' ||
      appearance.outfit === 'cardigan' ||
      appearance.outfit === 'skirt';
    varsityExtras.visible = appearance.outfit === 'varsity';

    // Hairstyles
    hairShort.visible = appearance.hairStyle === 'short';
    hairQuiff.visible = appearance.hairStyle === 'quiff';
    hairCap.visible = appearance.hairStyle === 'cap';
    hairPonytail.visible = appearance.hairStyle === 'ponytail';
    hairLong.visible = appearance.hairStyle === 'long';
    hairBob.visible = appearance.hairStyle === 'bob';

    // Eyewear
    sunglassesGroup.visible = appearance.eyewear === 'sunglasses';
    glassesGroup.visible = appearance.eyewear === 'glasses';

    // Floating Guest Nameplate
    const trimmedName = appearance.guestName.trim();
    if (!trimmedName) {
      nameSprite.visible = false;
      currentBadgeName = '';
    } else {
      nameSprite.visible = true;
      if (trimmedName !== currentBadgeName || appearance.accentHex !== currentBadgeAccent) {
        currentBadgeName = trimmedName;
        currentBadgeAccent = appearance.accentHex;
        const prevTex = nameTex;
        nameTex = createPlayerNameTexture(trimmedName, appearance.accentHex, maxAnisotropy);
        nameMat.map = nameTex;
        nameMat.needsUpdate = true;
        prevTex?.dispose();
      }
    }
  };

  setAppearance(initialAppearance);

  // Animation state
  let walkPhase = 0;
  let idleTime = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let airBlend = 0;
  let seatedBlend = 0;
  let leanRoll = 0;

  const update = (
    dt: number,
    horizontalSpeed: number,
    maxSpeed: number,
    isGrounded: boolean,
    verticalVelocity: number,
    turnAngleDelta: number,
    groundY: number,
    isSeated = false,
  ): MovementState => {
    const safeDt = Math.min(dt, 0.05);
    idleTime += safeDt;

    const targetMoveBlend =
      !isSeated && isGrounded ? THREE.MathUtils.clamp(horizontalSpeed / 1.4, 0, 1) : 0;
    const targetSprintBlend =
      !isSeated && isGrounded && horizontalSpeed > maxSpeed * 0.68
        ? THREE.MathUtils.clamp((horizontalSpeed - maxSpeed * 0.68) / (maxSpeed * 0.32), 0, 1)
        : 0;
    const targetAirBlend = !isSeated && !isGrounded ? 1 : 0;
    const targetSeatedBlend = isSeated ? 1 : 0;

    moveBlend = THREE.MathUtils.damp(moveBlend, targetMoveBlend, 12, safeDt);
    sprintBlend = THREE.MathUtils.damp(sprintBlend, targetSprintBlend, 10, safeDt);
    airBlend = THREE.MathUtils.damp(airBlend, targetAirBlend, 14, safeDt);
    seatedBlend = THREE.MathUtils.damp(seatedBlend, targetSeatedBlend, 14, safeDt);

    // Advance stride phase proportional to actual travel speed
    const strideFreq = 2.4 + sprintBlend * 0.75;
    walkPhase += horizontalSpeed * strideFreq * safeDt;

    // Banking lean when turning at speed
    const targetRoll = THREE.MathUtils.clamp(-turnAngleDelta * 0.45 * moveBlend, -0.22, 0.22);
    leanRoll = THREE.MathUtils.damp(leanRoll, targetRoll, 10, safeDt);

    const strideAmp = (0.58 + sprintBlend * 0.34) * moveBlend;
    const sinP = Math.sin(walkPhase);
    const cosP = Math.cos(walkPhase);

    // Idle breathing
    const idleBob = Math.sin(idleTime * 2.1) * 0.014 * (1 - moveBlend) * (1 - airBlend) * (1 - seatedBlend);
    const walkBob = Math.abs(sinP) * (0.045 + sprintBlend * 0.035) * moveBlend;

    const standingPelvisY = 0.86 + idleBob + walkBob;
    const seatedPelvisY = 0.55 + Math.sin(idleTime * 1.8) * 0.008;
    pelvisPivot.position.y = THREE.MathUtils.lerp(standingPelvisY, seatedPelvisY, seatedBlend);
    bodyRig.rotation.z = leanRoll * (1 - seatedBlend);
    if (nameSprite.visible) {
      const standSpriteY = 2.22 + idleBob + walkBob * 0.55;
      const sitSpriteY = 1.92;
      nameSprite.position.y = THREE.MathUtils.lerp(standSpriteY, sitSpriteY, seatedBlend);
    }

    // Forward torso lean when walking/sprinting, or subtle relaxed recline when seated
    const forwardLean =
      moveBlend * (0.08 + sprintBlend * 0.16) +
      airBlend * THREE.MathUtils.clamp(-verticalVelocity * 0.025, -0.14, 0.14);
    const desiredTorsoX = THREE.MathUtils.lerp(forwardLean, -0.09, seatedBlend);
    torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, desiredTorsoX, 12, safeDt);
    torsoPivot.rotation.y = sinP * 0.09 * moveBlend;

    // Subtle head stabilization, idle glance, or slight upward screen gaze when seated
    const standingHeadX =
      -torsoPivot.rotation.x * 0.55 + Math.sin(idleTime * 1.4) * 0.025 * (1 - moveBlend);
    const seatedHeadX = -0.12 + Math.sin(idleTime * 1.2) * 0.015;
    headPivot.rotation.x = THREE.MathUtils.lerp(standingHeadX, seatedHeadX, seatedBlend);
    headPivot.rotation.y =
      -torsoPivot.rotation.y * 0.5 +
      Math.sin(idleTime * 0.7) * (isSeated ? 0.03 : 0.07) * (1 - moveBlend);

    // Subtle ponytail sway when moving
    ponyTailPivot.rotation.x = moveBlend * (0.18 + Math.abs(sinP) * 0.16);
    ponyTailPivot.rotation.z = sinP * 0.12 * moveBlend;

    // Legs (ground stride vs airborne tuck vs seated bend)
    const airLegLeft = -0.35 + THREE.MathUtils.clamp(verticalVelocity * 0.04, -0.2, 0.25);
    const airLegRight = 0.24;

    const standLegL = THREE.MathUtils.lerp(sinP * strideAmp, airLegLeft, airBlend);
    const standLegR = THREE.MathUtils.lerp(-sinP * strideAmp, airLegRight, airBlend);
    leftLeg.hip.rotation.x = THREE.MathUtils.lerp(standLegL, -1.46, seatedBlend);
    rightLeg.hip.rotation.x = THREE.MathUtils.lerp(standLegR, -1.46, seatedBlend);

    // Natural knee bend during swing back, airborne, or 90-degree bench sit
    const standKneeL = THREE.MathUtils.lerp(
      Math.max(0, -cosP) * 0.65 * moveBlend,
      0.65,
      airBlend,
    );
    const standKneeR = THREE.MathUtils.lerp(
      Math.max(0, cosP) * 0.65 * moveBlend,
      0.42,
      airBlend,
    );
    leftLeg.knee.rotation.x = THREE.MathUtils.lerp(standKneeL, 1.46, seatedBlend);
    rightLeg.knee.rotation.x = THREE.MathUtils.lerp(standKneeR, 1.46, seatedBlend);

    // Arms (counter-swing to legs, gentle outward rest pose, or resting comfortably on lap)
    const armAmp = strideAmp * 0.82;
    const idleArmBreath = Math.sin(idleTime * 2.1 + 0.5) * 0.03 * (1 - moveBlend);
    const standArmLX = THREE.MathUtils.lerp(-sinP * armAmp, -0.45, airBlend);
    const standArmRX = THREE.MathUtils.lerp(sinP * armAmp, -0.45, airBlend);
    leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(standArmLX, -0.44, seatedBlend);
    rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(standArmRX, -0.44, seatedBlend);

    const standArmLZ = THREE.MathUtils.lerp(0.09 + idleArmBreath, 0.42, airBlend);
    const standArmRZ = THREE.MathUtils.lerp(-0.09 - idleArmBreath, -0.42, airBlend);
    leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(standArmLZ, 0.08, seatedBlend);
    rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(standArmRZ, -0.08, seatedBlend);

    const standElbowL = THREE.MathUtils.lerp(
      -0.18 - Math.max(0, sinP) * 0.45 * moveBlend,
      -0.65,
      airBlend,
    );
    const standElbowR = THREE.MathUtils.lerp(
      -0.18 - Math.max(0, -sinP) * 0.45 * moveBlend,
      -0.65,
      airBlend,
    );
    leftArm.elbow.rotation.x = THREE.MathUtils.lerp(standElbowL, -0.82, seatedBlend);
    rightArm.elbow.rotation.x = THREE.MathUtils.lerp(standElbowR, -0.82, seatedBlend);

    // Keep contact shadow pinned to ground beneath character
    const heightAboveGround = Math.max(0, root.position.y - groundY);
    contactShadow.position.set(root.position.x, groundY + 0.025, root.position.z);
    const shadowScale = THREE.MathUtils.clamp(1 - heightAboveGround * 0.18, 0.45, 1);
    contactShadow.scale.setScalar(shadowScale);
    contactShadowMaterial.opacity = THREE.MathUtils.clamp(
      0.46 - heightAboveGround * 0.14,
      0.12,
      0.46,
    );

    if (isSeated) return 'seated';
    if (!isGrounded) return 'airborne';
    if (horizontalSpeed > maxSpeed * 0.68) return 'sprint';
    if (horizontalSpeed > 0.25) return 'walk';
    return 'idle';
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    nameTex?.dispose();
  };

  return {
    group: root,
    contactShadow,
    setAppearance,
    update,
    dispose,
  };
}
