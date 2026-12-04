import * as THREE from 'three';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import {
  DEFAULT_BILLBOARD_CONFIG,
  getYouTubeEmbedUrl,
  type BillboardConfig,
  type BillboardVideoItem,
} from '../config/billboardConfig';
import type { MaterialLibrary } from './materials';
import type { Collider } from './types';

export interface PlazaBillboard {
  id: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  seatHitMesh: THREE.Mesh;
  colliders: Collider[];
  triggerPos: THREE.Vector3;
  approachPos: THREE.Vector3;
  seatTriggerPos: THREE.Vector3;
  seatApproachPos: THREE.Vector3;
  seatSpotPos: THREE.Vector3;
  seatExitPos: THREE.Vector3;
  seatYaw: number;
  promptRingMat: THREE.MeshBasicMaterial;
  cssObject: CSS3DObject;
  setConfig: (config: BillboardConfig) => void;
  setActiveVideo: (video: BillboardVideoItem | null) => void;
  hasActiveVideo: () => boolean;
  syncCssTransform: () => void;
  update: (dt: number, elapsed: number, isNear: boolean) => void;
  dispose: () => void;
}

const BILLBOARD_POS = new THREE.Vector3(-13.5, 0, 1.5);
const BILLBOARD_LOOK_TARGET = new THREE.Vector3(0, 0, 16);

const SCREEN_WIDTH_M = 6.72;
const SCREEN_HEIGHT_M = 3.78;
const CSS_PIXEL_WIDTH = 1280;
const CSS_PIXEL_HEIGHT = 720;
const CSS_WORLD_SCALE = SCREEN_WIDTH_M / CSS_PIXEL_WIDTH;

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Fill last line with remaining words clipped cleanly
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (clipped.length > 4 && ctx.measureText(`${clipped}...`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped === rest ? rest : `${clipped.trimEnd()}...`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createPlazaBillboard(
  materials: MaterialLibrary,
  maxAnisotropy: number,
): PlazaBillboard {
  const group = new THREE.Group();
  group.name = 'PlazaJumbotronBillboard';
  group.position.copy(BILLBOARD_POS);
  group.lookAt(BILLBOARD_LOOK_TARGET);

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

  // Materials for modern brushed steel & glowing LED accents
  const cabinetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#18202c'),
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  const trimSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#344052'),
      roughness: 0.32,
      metalness: 0.78,
    }),
  );
  const speakerGrilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f141c'),
      roughness: 0.78,
      metalness: 0.28,
    }),
  );
  const accentStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38bdf8'),
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );

  // 1. Stepped architectural plinth base
  const plinthBottom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.2, 0.24, 1.8)),
    materials.terraceStone,
  );
  plinthBottom.position.set(0, 0.12, 0);
  plinthBottom.castShadow = true;
  plinthBottom.receiveShadow = true;
  group.add(plinthBottom);

  const plinthUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.6, 0.24, 1.35)),
    materials.darkBasalt,
  );
  plinthUpper.position.set(0, 0.36, 0);
  plinthUpper.castShadow = true;
  plinthUpper.receiveShadow = true;
  group.add(plinthUpper);

  // 2. Twin structural steel pylons + cross truss
  for (const px of [-1.75, 1.75]) {
    const column = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 2.25, 0.48)),
      trimSteelMat,
    );
    column.position.set(px, 1.5, 0);
    column.castShadow = true;
    column.receiveShadow = true;
    group.add(column);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.2, 0.64)),
      materials.brushedBrass,
    );
    collar.position.set(px, 0.56, 0);
    collar.castShadow = true;
    group.add(collar);
  }

  const lowerCrossBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.5, 0.22, 0.3)),
    cabinetMat,
  );
  lowerCrossBeam.position.set(0, 1.28, 0);
  lowerCrossBeam.castShadow = true;
  group.add(lowerCrossBeam);

  // 3. Main Jumbotron Housing Cabinet + Visor + Side Speaker Wings
  const cabinetBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.24, 4.32, 0.54)),
    cabinetMat,
  );
  cabinetBody.position.set(0, 4.28, 0);
  cabinetBody.castShadow = true;
  cabinetBody.receiveShadow = true;
  group.add(cabinetBody);

  const innerBezel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.92, 3.98, 0.08)),
    trimSteelMat,
  );
  innerBezel.position.set(0, 4.28, 0.26);
  group.add(innerBezel);

  // Side acoustic speaker wings
  for (const sx of [-3.92, 3.92]) {
    const wing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 3.4, 0.42)),
      speakerGrilleMat,
    );
    wing.position.set(sx, 4.28, -0.02);
    wing.castShadow = true;
    group.add(wing);

    const lightBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 2.9, 0.08)),
      accentStripMat,
    );
    lightBar.position.set(sx > 0 ? sx - 0.26 : sx + 0.26, 4.28, 0.2);
    group.add(lightBar);
  }

  // Top marquee header
  const topHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 0.52, 0.46)),
    trimSteelMat,
  );
  topHeader.position.set(0, 6.7, 0);
  topHeader.castShadow = true;
  group.add(topHeader);

  const visorLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.36, 0.12, 0.42)),
    trimSteelMat,
  );
  visorLip.position.set(0, 6.46, 0.34);
  visorLip.castShadow = true;
  group.add(visorLip);

  // Marquee header signage texture
  const marqueeCanvas = document.createElement('canvas');
  marqueeCanvas.width = 1024;
  marqueeCanvas.height = 128;
  const mCtx = marqueeCanvas.getContext('2d')!;
  mCtx.fillStyle = '#0f172a';
  mCtx.fillRect(0, 0, 1024, 128);
  mCtx.strokeStyle = '#38bdf8';
  mCtx.lineWidth = 4;
  mCtx.strokeRect(10, 10, 1004, 108);
  mCtx.fillStyle = '#f8fafc';
  mCtx.font = 'bold 48px Inter, system-ui, sans-serif';
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.fillText('CAED PLAZA  ·  JUMBOTRON', 512, 64);
  const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
  marqueeTex.colorSpace = THREE.SRGBColorSpace;
  marqueeTex.anisotropy = maxAnisotropy;

  const marqueeMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: marqueeTex,
    }),
  );
  const marqueeFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 0.4)), marqueeMat);
  marqueeFace.position.set(0, 6.7, 0.24);
  group.add(marqueeFace);

  // 4. Welcome Screen Dynamic Canvas Texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = CSS_PIXEL_WIDTH;
  screenCanvas.height = CSS_PIXEL_HEIGHT;
  const sCtx = screenCanvas.getContext('2d')!;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = maxAnisotropy;

  const welcomeScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: screenTex,
    }),
  );
  const videoBackingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#06090f'),
    }),
  );

  const screenMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(SCREEN_WIDTH_M, SCREEN_HEIGHT_M)),
    welcomeScreenMat,
  );
  screenMesh.position.set(0, 4.28, 0.305);
  group.add(screenMesh);

  // Anchor right in front of the WebGL plane for CSS3DObject sync
  const cssAnchor = new THREE.Object3D();
  cssAnchor.position.set(0, 4.28, 0.325);
  group.add(cssAnchor);

  // 5. Interactive Click Hitbox & Ground Approach Marker
  const hitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.6, 5.2, 1.0)),
    hitMat,
  );
  hitMesh.position.set(0, 3.85, 0.1);
  hitMesh.userData.billboardId = 'main-billboard';
  group.add(hitMesh);

  const promptRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8'),
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const promptPad = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.15, 32)),
    promptRingMat,
  );
  promptPad.rotation.x = -Math.PI / 2;
  promptPad.position.set(0, 0.03, 3.1);
  group.add(promptPad);

  // 5B. Viewing Bench / Lounge Seat in front of Billboard (faces -Z toward screen)
  const seatGroup = new THREE.Group();
  seatGroup.position.set(0, 0, 5.45);
  group.add(seatGroup);

  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1e293b'),
      roughness: 0.78,
      metalness: 0.06,
    }),
  );

  // Twin pedestal steel legs + ground footpads
  for (const lx of [-1.35, 0, 1.35]) {
    const footPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.72)),
      trimSteelMat,
    );
    footPad.position.set(lx, 0.02, 0.04);
    footPad.castShadow = true;
    footPad.receiveShadow = true;
    seatGroup.add(footPad);

    const legPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.38, 0.56)),
      materials.castBronze,
    );
    legPost.position.set(lx, 0.21, 0.04);
    legPost.castShadow = true;
    seatGroup.add(legPost);
  }

  // Timber seat base deck + upholstered comfort cushion (top at y = 0.46)
  const seatDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.15, 0.06, 0.68)),
    materials.timber,
  );
  seatDeck.position.set(0, 0.4, 0.02);
  seatDeck.castShadow = true;
  seatDeck.receiveShadow = true;
  seatGroup.add(seatDeck);

  const seatCushion = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.86, 0.055, 0.56)),
    cushionMat,
  );
  seatCushion.position.set(0, 0.445, -0.01);
  seatCushion.castShadow = true;
  seatCushion.receiveShadow = true;
  seatGroup.add(seatCushion);

  // Subtle sky-blue under-seat accent strip tying seat visually to Jumbotron
  const seatGlowTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 0.03, 0.04)),
    accentStripMat,
  );
  seatGlowTrim.position.set(0, 0.39, -0.32);
  seatGroup.add(seatGlowTrim);

  // Backrest supports + slatted timber backrest + back pad on +Z (behind seated guest)
  for (const bx of [-1.35, 1.35]) {
    const backPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.54, 0.09)),
      materials.castBronze,
    );
    backPost.position.set(bx, 0.65, 0.3);
    backPost.rotation.x = 0.14;
    backPost.castShadow = true;
    seatGroup.add(backPost);

    // Sculpted armrests
    const armSupport = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, 0.24, 0.07)),
      materials.castBronze,
    );
    armSupport.position.set(bx * 1.11, 0.54, -0.15);
    armSupport.castShadow = true;
    seatGroup.add(armSupport);

    const armRest = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.055, 0.58)),
      materials.timber,
    );
    armRest.position.set(bx * 1.11, 0.66, 0.05);
    armRest.castShadow = true;
    seatGroup.add(armRest);
  }

  for (let s = 0; s < 2; s++) {
    const backSlat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.96, 0.14, 0.06)),
      materials.timber,
    );
    backSlat.position.set(0, 0.64 + s * 0.18, 0.28 + s * 0.025);
    backSlat.rotation.x = 0.14;
    backSlat.castShadow = true;
    backSlat.receiveShadow = true;
    seatGroup.add(backSlat);
  }

  const backCushion = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.74, 0.26, 0.055)),
    cushionMat,
  );
  backCushion.position.set(0, 0.72, 0.25);
  backCushion.rotation.x = 0.14;
  backCushion.castShadow = true;
  seatGroup.add(backCushion);

  // Invisible click hitbox for the viewing bench
  const seatHitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 1.1, 1.05)),
    hitMat,
  );
  seatHitMesh.position.set(0, 0.55, 0.04);
  seatHitMesh.userData.billboardSeatId = 'main-billboard-seat';
  seatGroup.add(seatHitMesh);

  // Compute world positions & OBB colliders for plinth and viewing bench
  group.updateMatrixWorld(true);
  const triggerPos = new THREE.Vector3(0, 0, 3.1).applyMatrix4(group.matrixWorld);
  const approachPos = new THREE.Vector3(0, 0, 3.4).applyMatrix4(group.matrixWorld);
  const seatWorldCenter = new THREE.Vector3(0, 0, 5.45).applyMatrix4(group.matrixWorld);
  const seatSpotPos = new THREE.Vector3(0, 0, 5.38).applyMatrix4(group.matrixWorld);
  const seatExitPos = new THREE.Vector3(0, 0, 4.35).applyMatrix4(group.matrixWorld);
  const seatApproachPos = new THREE.Vector3(0, 0, 4.45).applyMatrix4(group.matrixWorld);
  const seatTriggerPos = seatWorldCenter.clone();
  const seatYaw = Math.atan2(
    BILLBOARD_POS.x - seatSpotPos.x,
    BILLBOARD_POS.z - seatSpotPos.z,
  );

  const colliders: Collider[] = [
    {
      kind: 'obb',
      cx: BILLBOARD_POS.x,
      cz: BILLBOARD_POS.z,
      halfW: 2.7,
      halfD: 1.0,
      rotY: group.rotation.y,
    },
    {
      kind: 'obb',
      cx: seatWorldCenter.x,
      cz: seatWorldCenter.z,
      halfW: 1.72,
      halfD: 0.52,
      rotY: group.rotation.y,
    },
  ];

  // 6. CSS3DObject YouTube Player Wrapper
  const cssContainerEl = document.createElement('div');
  cssContainerEl.style.width = `${CSS_PIXEL_WIDTH}px`;
  cssContainerEl.style.height = `${CSS_PIXEL_HEIGHT}px`;
  cssContainerEl.style.backgroundColor = '#05080f';
  cssContainerEl.style.overflow = 'hidden';
  cssContainerEl.style.borderRadius = '8px';
  cssContainerEl.style.boxSizing = 'border-box';
  cssContainerEl.style.pointerEvents = 'auto';

  const iframeEl = document.createElement('iframe');
  iframeEl.style.width = '100%';
  iframeEl.style.height = '100%';
  iframeEl.style.border = '0';
  iframeEl.style.display = 'block';
  iframeEl.allow =
    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframeEl.allowFullscreen = true;
  iframeEl.title = 'Caed Plaza Jumbotron Video Player';
  cssContainerEl.appendChild(iframeEl);

  const cssObject = new CSS3DObject(cssContainerEl);
  cssObject.scale.setScalar(CSS_WORLD_SCALE);
  cssObject.visible = false;

  let currentConfig: BillboardConfig = DEFAULT_BILLBOARD_CONFIG;
  let activeVideo: BillboardVideoItem | null = null;

  const renderWelcomeScreen = () => {
    const w = CSS_PIXEL_WIDTH;
    const h = CSS_PIXEL_HEIGHT;

    // Deep studio gradient background
    const bgGrad = sCtx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#0b1324');
    bgGrad.addColorStop(0.55, '#111c33');
    bgGrad.addColorStop(1, '#09111f');
    sCtx.fillStyle = bgGrad;
    sCtx.fillRect(0, 0, w, h);

    // Subtle architectural grid lines
    sCtx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    sCtx.lineWidth = 2;
    for (let gx = 80; gx < w; gx += 120) {
      sCtx.beginPath();
      sCtx.moveTo(gx, 0);
      sCtx.lineTo(gx, h);
      sCtx.stroke();
    }
    for (let gy = 80; gy < h; gy += 120) {
      sCtx.beginPath();
      sCtx.moveTo(0, gy);
      sCtx.lineTo(w, gy);
      sCtx.stroke();
    }

    // Soft top-center ambient glow
    const glow = sCtx.createRadialGradient(w * 0.5, 160, 20, w * 0.5, 160, 520);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    sCtx.fillStyle = glow;
    sCtx.fillRect(0, 0, w, h);

    // Outer inner frame
    sCtx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    sCtx.lineWidth = 4;
    drawRoundedRect(sCtx, 36, 36, w - 72, h - 72, 24);
    sCtx.stroke();

    // Header label
    sCtx.fillStyle = '#38bdf8';
    sCtx.font = '600 26px Inter, system-ui, sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText(
      `CAED PLAZA BILLBOARD  ·  ${currentConfig.videos.length} ${
        currentConfig.videos.length === 1 ? 'VIDEO' : 'VIDEOS'
      } AVAILABLE`,
      w / 2,
      115,
    );

    // Headline
    sCtx.fillStyle = '#ffffff';
    sCtx.font = '700 64px Inter, system-ui, sans-serif';
    sCtx.fillText('Welcome to Caed Plaza', w / 2, 225);

    // Dynamic Admin-editable welcome message
    sCtx.fillStyle = '#cbd5e1';
    sCtx.font = '500 36px Inter, system-ui, sans-serif';
    const lines = wrapTextLines(sCtx, currentConfig.welcomeMessage, 1000, 3);
    const startY = lines.length === 1 ? 355 : lines.length === 2 ? 335 : 315;
    lines.forEach((line, idx) => {
      sCtx.fillText(line, w / 2, startY + idx * 52);
    });

    // Interactive Call-to-Action button box
    const ctaW = 660;
    const ctaH = 92;
    const ctaX = (w - ctaW) / 2;
    const ctaY = 535;
    sCtx.fillStyle = '#0ea5e9';
    drawRoundedRect(sCtx, ctaX, ctaY, ctaW, ctaH, 18);
    sCtx.fill();

    sCtx.fillStyle = '#082f49';
    sCtx.font = '700 32px Inter, system-ui, sans-serif';
    sCtx.fillText('Click Screen or Press E to Select a Video', w / 2, ctaY + ctaH / 2);

    screenTex.needsUpdate = true;
  };

  renderWelcomeScreen();

  const setConfig = (config: BillboardConfig) => {
    currentConfig = config;
    renderWelcomeScreen();
  };

  const setActiveVideo = (video: BillboardVideoItem | null) => {
    activeVideo = video;
    if (video) {
      screenMesh.material = videoBackingMat;
      const nextUrl = getYouTubeEmbedUrl(video.youtubeId);
      if (iframeEl.src !== nextUrl) {
        iframeEl.src = nextUrl;
      }
      cssObject.visible = true;
    } else {
      if (iframeEl.src) {
        iframeEl.removeAttribute('src');
      }
      cssObject.visible = false;
      screenMesh.material = welcomeScreenMat;
      renderWelcomeScreen();
    }
  };

  const syncCssTransform = () => {
    cssAnchor.updateWorldMatrix(true, false);
    cssAnchor.getWorldPosition(cssObject.position);
    cssAnchor.getWorldQuaternion(cssObject.quaternion);
  };
  syncCssTransform();

  const update = (_dt: number, elapsed: number, isNear: boolean) => {
    promptRingMat.opacity = isNear
      ? 0.72 + Math.sin(elapsed * 4.5) * 0.18
      : 0.28 + Math.sin(elapsed * 2.2) * 0.08;
    accentStripMat.emissiveIntensity = activeVideo
      ? 1.35 + Math.sin(elapsed * 3.0) * 0.2
      : 0.95 + Math.sin(elapsed * 2.0) * 0.15;
  };

  const dispose = () => {
    if (iframeEl.src) {
      iframeEl.removeAttribute('src');
    }
    marqueeTex.dispose();
    screenTex.dispose();
    geometries.forEach((g) => g.dispose());
    localMaterials.forEach((m) => m.dispose());
  };

  return {
    id: 'main-billboard',
    group,
    hitMesh,
    seatHitMesh,
    colliders,
    triggerPos,
    approachPos,
    seatTriggerPos,
    seatApproachPos,
    seatSpotPos,
    seatExitPos,
    seatYaw,
    promptRingMat,
    cssObject,
    setConfig,
    setActiveVideo,
    hasActiveVideo: () => activeVideo !== null,
    syncCssTransform,
    update,
    dispose,
  };
}
