import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  paving: THREE.MeshStandardMaterial;
  terraceStone: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  castBronze: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  lanternGlass: THREE.MeshPhysicalMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  waterSurface: THREE.MeshPhysicalMaterial;
  foliage: THREE.MeshStandardMaterial;
  treeBark: THREE.MeshStandardMaterial;
  planterSoil: THREE.MeshStandardMaterial;
  canopyFabric: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const paving = new THREE.MeshStandardMaterial({
    map: textures.pavingColor,
    roughnessMap: textures.pavingRoughness,
    bumpMap: textures.pavingBump,
    bumpScale: 0.035,
    roughness: 0.85,
    metalness: 0.03,
  });

  const terraceStone = new THREE.MeshStandardMaterial({
    map: textures.stoneColor,
    color: new THREE.Color('#ebe4d8'),
    roughness: 0.72,
    metalness: 0.04,
  });

  const darkBasalt = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b4046'),
    roughness: 0.64,
    metalness: 0.08,
  });

  const grass = new THREE.MeshStandardMaterial({
    map: textures.grassColor,
    roughness: 0.92,
    metalness: 0.0,
  });

  const timber = new THREE.MeshStandardMaterial({
    map: textures.woodColor,
    roughness: 0.62,
    metalness: 0.02,
  });

  const castBronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3e32'),
    roughness: 0.34,
    metalness: 0.86,
  });

  const brushedBrass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c9a25e'),
    roughness: 0.22,
    metalness: 0.94,
    anisotropy: 0.75,
    clearcoat: 0.2,
  });

  const lanternGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f7fa'),
    roughness: 0.12,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.85,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 1.0,
    ior: 1.5,
    thickness: 0.35,
    depthWrite: false,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffebc2'),
    emissive: new THREE.Color('#ffbe55'),
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.0,
  });

  const waterSurface = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#4599ad'),
    normalMap: textures.waterRippleNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.92,
    ior: 1.333,
    thickness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const foliage = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.8,
    metalness: 0.02,
  });

  const treeBark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b5544'),
    roughness: 0.9,
    metalness: 0.0,
  });

  const planterSoil = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4d3e32'),
    roughness: 0.95,
    metalness: 0.0,
  });

  const canopyFabric = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4efe6'),
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });

  const allMaterials: THREE.Material[] = [
    paving,
    terraceStone,
    darkBasalt,
    grass,
    timber,
    castBronze,
    brushedBrass,
    lanternGlass,
    lanternGlow,
    waterSurface,
    foliage,
    treeBark,
    planterSoil,
    canopyFabric,
    contactShadow,
  ];

  return {
    paving,
    terraceStone,
    darkBasalt,
    grass,
    timber,
    castBronze,
    brushedBrass,
    lanternGlass,
    lanternGlow,
    waterSurface,
    foliage,
    treeBark,
    planterSoil,
    canopyFabric,
    contactShadow,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
