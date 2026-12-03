import * as THREE from 'three';

export interface ProceduralTextureSet {
  pavingColor: THREE.CanvasTexture;
  pavingRoughness: THREE.CanvasTexture;
  pavingBump: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterRippleNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = seededRandom(42081);

  // 1. Architectural Travertine & Basalt Plaza Paving (1024x1024)
  const pavingCanvas = document.createElement('canvas');
  pavingCanvas.width = 1024;
  pavingCanvas.height = 1024;
  const pCtx = pavingCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 1024;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base warm limestone mortar
  pCtx.fillStyle = '#b9b1a3';
  pCtx.fillRect(0, 0, 1024, 1024);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, 1024, 1024);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, 1024, 1024);

  const tilesX = 8;
  const tilesY = 8;
  const tileW = 1024 / tilesX;
  const tileH = 1024 / tilesY;
  const gap = 5;

  for (let row = 0; row < tilesY; row++) {
    const rowOffset = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= tilesX; col++) {
      const x = col * tileW + rowOffset;
      const y = row * tileH;
      const isAccentBand = row === 0 || row === 4;
      const shade = (rand() - 0.5) * 16;

      const baseR = (isAccentBand ? 186 : 226) + shade;
      const baseG = (isAccentBand ? 176 : 218) + shade * 0.9;
      const baseB = (isAccentBand ? 162 : 204) + shade * 0.8;

      pCtx.fillStyle = `rgb(${Math.round(baseR)}, ${Math.round(baseG)}, ${Math.round(baseB)})`;
      pCtx.fillRect(x + gap * 0.5, y + gap * 0.5, tileW - gap, tileH - gap);

      // Subtle travertine striations
      for (let v = 0; v < 5; v++) {
        const vy = y + gap + rand() * (tileH - gap * 2);
        pCtx.fillStyle = `rgba(145, 134, 118, ${0.06 + rand() * 0.08})`;
        pCtx.fillRect(x + gap, vy, tileW - gap * 2, 1.5 + rand() * 2.5);
      }

      // Roughness per tile (linear grayscale: honed limestone ~0.62-0.78)
      const rVal = Math.round(158 + (rand() - 0.5) * 32);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.fillRect(x + gap * 0.5, y + gap * 0.5, tileW - gap, tileH - gap);

      // Bump height (tile surface higher than mortar seam)
      const bVal = Math.round(196 + (rand() - 0.5) * 20);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x + gap * 0.5, y + gap * 0.5, tileW - gap, tileH - gap);
    }
  }

  // Fine mineral grain overlay
  for (let i = 0; i < 6000; i++) {
    const gx = rand() * 1024;
    const gy = rand() * 1024;
    const dark = rand() > 0.5;
    pCtx.fillStyle = dark ? 'rgba(90,82,70,0.06)' : 'rgba(255,252,244,0.08)';
    pCtx.fillRect(gx, gy, 2, 2);
  }

  const configureTiled = (tex: THREE.CanvasTexture, isSRGB: boolean, repeat: number) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = maxAnisotropy;
    if (isSRGB) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const pavingColor = configureTiled(new THREE.CanvasTexture(pavingCanvas), true, 12);
  const pavingRoughness = configureTiled(new THREE.CanvasTexture(roughCanvas), false, 12);
  const pavingBump = configureTiled(new THREE.CanvasTexture(bumpCanvas), false, 12);

  // 2. Parkland Lawn Grass (512x512)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#5f7f47';
  gCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const g = Math.round(115 + (rand() - 0.5) * 34);
    const r = Math.round(84 + (rand() - 0.5) * 26);
    const b = Math.round(62 + (rand() - 0.5) * 20);
    gCtx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
    gCtx.fillRect(x, y, 2 + rand() * 3, 4 + rand() * 6);
  }
  const grassColor = configureTiled(new THREE.CanvasTexture(grassCanvas), true, 18);

  // 3. Warm Cedar / Teak Timber Grain (512x512)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#9a643d';
  wCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.08) * 10 + (rand() - 0.5) * 12;
    const r = Math.min(255, Math.max(0, 152 + wave));
    const g = Math.min(255, Math.max(0, 99 + wave * 0.65));
    const b = Math.min(255, Math.max(0, 60 + wave * 0.4));
    wCtx.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    wCtx.fillRect(0, y, 512, 2);
  }
  const woodColor = configureTiled(new THREE.CanvasTexture(woodCanvas), true, 2);

  // 4. Dressed Limestone / Travertine Architectural Stone (512x512)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#dfd8cb';
  sCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const sx = rand() * 512;
    const sy = rand() * 512;
    sCtx.fillStyle = rand() > 0.5 ? 'rgba(155, 145, 130, 0.08)' : 'rgba(255, 252, 245, 0.1)';
    sCtx.fillRect(sx, sy, 4 + rand() * 14, 1.5);
  }
  const stoneColor = configureTiled(new THREE.CanvasTexture(stoneCanvas), true, 2);

  // 5. Soft Radial Contact Shadow (256x256)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(18, 22, 28, 0.72)');
  grad.addColorStop(0.5, 'rgba(18, 22, 28, 0.32)');
  grad.addColorStop(1, 'rgba(18, 22, 28, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 6. Fountain Water Ripple Normal Map (256x256, linear space)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const waCtx = waterCanvas.getContext('2d')!;
  const imgData = waCtx.createImageData(256, 256);
  const data = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 5 - v * 4) * 0.25 +
        Math.cos(u * 8 + v) * 0.15;
      const dy =
        Math.sin(v * 3 - u * 2) * 0.35 +
        Math.sin(v * 6 + u * 3) * 0.25 +
        Math.sin(v * 7 - u * 2) * 0.15;
      const idx = (y * 256 + x) * 4;
      data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }
  waCtx.putImageData(imgData, 0, 0);
  const waterRippleNormal = configureTiled(new THREE.CanvasTexture(waterCanvas), false, 3);

  return {
    pavingColor,
    pavingRoughness,
    pavingBump,
    grassColor,
    woodColor,
    stoneColor,
    contactShadow,
    waterRippleNormal,
    dispose: () => {
      pavingColor.dispose();
      pavingRoughness.dispose();
      pavingBump.dispose();
      grassColor.dispose();
      woodColor.dispose();
      stoneColor.dispose();
      contactShadow.dispose();
      waterRippleNormal.dispose();
    },
  };
}
