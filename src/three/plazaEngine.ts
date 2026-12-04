import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import type { BillboardConfig, BillboardVideoItem } from '../config/billboardConfig';
import type { CharacterAppearance } from '../config/characterPresets';
import type { RoomNpcConfig } from '../config/roomApps';
import { createPlazaAudio } from './audio';
import { createArticulatedCharacter } from './character';
import { createInteriorRooms } from './interiorRooms';
import { createMaterialLibrary } from './materials';
import { createPlazaWorld, groundHeightAt as plazaGroundHeightAt } from './plazaWorld';
import { createProceduralTextures } from './textures';
import { createThirdPersonCamera } from './thirdPersonCamera';
import type {
  ActiveLocation,
  AtmospherePreset,
  BillboardPromptInfo,
  BuildingId,
  CameraPreset,
  Collider,
  DoorPromptInfo,
  NpcPromptInfo,
  PlazaControllerHandle,
  PlazaTelemetry,
  SeatPromptInfo,
} from './types';

export interface PlazaEngineOptions {
  container: HTMLElement;
  initialAppearance?: CharacterAppearance;
  onTelemetry: (telemetry: PlazaTelemetry) => void;
  onContextLost: (lost: boolean) => void;
  onTransitionFade: (fading: boolean) => void;
  onNpcTalk: (buildingId: BuildingId) => void;
  onBillboardInteract: () => void;
}

interface AtmosphereConfig {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  lampIntensity: number;
  lanternEmissive: number;
  exposure: number;
}

const ATMOSPHERES: Record<AtmospherePreset, AtmosphereConfig> = {
  morning: {
    skyTop: new THREE.Color('#6ca8e0'),
    skyHorizon: new THREE.Color('#dfeaf5'),
    fogColor: new THREE.Color('#d8e6f2'),
    fogDensity: 0.0085,
    sunColor: new THREE.Color('#fff5e0'),
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(28, 42, 24),
    hemiSky: new THREE.Color('#9ecbf5'),
    hemiGround: new THREE.Color('#948a78'),
    hemiIntensity: 0.9,
    lampIntensity: 0.0,
    lanternEmissive: 0.25,
    exposure: 1.08,
  },
  golden: {
    skyTop: new THREE.Color('#5b7aa8'),
    skyHorizon: new THREE.Color('#f4c694'),
    fogColor: new THREE.Color('#ebc39c'),
    fogDensity: 0.0105,
    sunColor: new THREE.Color('#ffb974'),
    sunIntensity: 2.6,
    sunPos: new THREE.Vector3(-42, 16, 26),
    hemiSky: new THREE.Color('#a4b6dc'),
    hemiGround: new THREE.Color('#8a6b54'),
    hemiIntensity: 0.78,
    lampIntensity: 1.8,
    lanternEmissive: 1.4,
    exposure: 1.1,
  },
  twilight: {
    skyTop: new THREE.Color('#192744'),
    skyHorizon: new THREE.Color('#47577a'),
    fogColor: new THREE.Color('#344260'),
    fogDensity: 0.012,
    sunColor: new THREE.Color('#8ea9e6'),
    sunIntensity: 0.85,
    sunPos: new THREE.Vector3(22, 26, -34),
    hemiSky: new THREE.Color('#4a6294'),
    hemiGround: new THREE.Color('#2d2c36'),
    hemiIntensity: 0.55,
    lampIntensity: 7.5,
    lanternEmissive: 2.6,
    exposure: 1.18,
  },
};

// Pre-allocated math helpers for zero GC inside render loop
const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _billboardVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcPointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSkyTexture(top: THREE.Color, horizon: THREE.Color): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `#${top.getHexString()}`);
  grad.addColorStop(0.55, `#${horizon.getHexString()}`);
  grad.addColorStop(1, `#${horizon.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function resolveCollisions(
  pos: THREE.Vector3,
  playerRadius: number,
  colliders: Collider[],
  maxRadius: number,
) {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.kind === 'circle') {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const minDist = c.radius + playerRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      } else if (c.kind === 'box') {
        const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < playerRadius * playerRadius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = playerRadius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      } else {
        // OBB collider: transform player offset into box local space
        const relX = pos.x - c.cx;
        const relZ = pos.z - c.cz;
        const cosR = Math.cos(c.rotY);
        const sinR = Math.sin(c.rotY);
        const localX = relX * cosR - relZ * sinR;
        const localZ = relX * sinR + relZ * cosR;

        const closestX = THREE.MathUtils.clamp(localX, -c.halfW, c.halfW);
        const closestZ = THREE.MathUtils.clamp(localZ, -c.halfD, c.halfD);
        const dx = localX - closestX;
        const dz = localZ - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < playerRadius * playerRadius) {
          let pushLocalX = 0;
          let pushLocalZ = 0;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = playerRadius - dist;
            pushLocalX = (dx / dist) * push;
            pushLocalZ = (dz / dist) * push;
          } else {
            // Inside box center fallback: push out along nearest edge
            const penX = c.halfW - Math.abs(localX);
            const penZ = c.halfD - Math.abs(localZ);
            if (penX < penZ) {
              pushLocalX = (localX >= 0 ? 1 : -1) * (penX + playerRadius);
            } else {
              pushLocalZ = (localZ >= 0 ? 1 : -1) * (penZ + playerRadius);
            }
          }
          // Rotate local push back to world space
          pos.x += pushLocalX * cosR + pushLocalZ * sinR;
          pos.z += -pushLocalX * sinR + pushLocalZ * cosR;
        }
      }
    }

    // Clamp within playable plaza promenade radius
    const r = Math.hypot(pos.x, pos.z);
    if (r > maxRadius) {
      const scale = maxRadius / r;
      pos.x *= scale;
      pos.z *= scale;
    }
  }
}

export function mountPlazaEngine(
  options: PlazaEngineOptions,
): PlazaControllerHandle & { dispose: () => void } {
  const {
    container,
    initialAppearance,
    onTelemetry,
    onContextLost,
    onTransitionFade,
    onNpcTalk,
    onBillboardInteract,
  } = options;
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const initWidth = container.clientWidth || window.innerWidth;
  const initHeight = container.clientHeight || window.innerHeight;
  renderer.setSize(initWidth, initHeight);

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.position = 'relative';
  canvas.style.zIndex = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.setSize(initWidth, initHeight);
  const cssDom = cssRenderer.domElement;
  cssDom.style.position = 'absolute';
  cssDom.style.inset = '0';
  cssDom.style.width = '100%';
  cssDom.style.height = '100%';
  cssDom.style.pointerEvents = 'none';
  cssDom.style.overflow = 'hidden';
  cssDom.style.zIndex = '1';
  cssDom.style.visibility = 'hidden';
  container.appendChild(cssDom);

  const scene = new THREE.Scene();
  const cssScene = new THREE.Scene();
  const initialAtmo = ATMOSPHERES.morning;
  scene.fog = new THREE.FogExp2(initialAtmo.fogColor.getHex(), initialAtmo.fogDensity);

  const skyDomeGeo = new THREE.SphereGeometry(160, 24, 16);
  let skyTex = createSkyTexture(initialAtmo.skyTop, initialAtmo.skyHorizon);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  scene.add(skyDome);

  // Mandatory Studio PMREM Environment Map on every device
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(
    55,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.1,
    300,
  );

  // Three-point outdoor lighting rig
  const sunLight = new THREE.DirectionalLight(initialAtmo.sunColor, initialAtmo.sunIntensity);
  sunLight.position.copy(initialAtmo.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 130;
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(
    initialAtmo.hemiSky,
    initialAtmo.hemiGround,
    initialAtmo.hemiIntensity,
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#b9d4f5', 0.45);
  rimLight.position.set(-22, 18, -28);
  scene.add(rimLight);

  // Textures, Materials, World, Interiors, Character, Camera, Audio
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures = createProceduralTextures(maxAnisotropy);
  const materials = createMaterialLibrary(textures, isSoftwareGl);
  const world = createPlazaWorld(materials, isSoftwareGl, maxAnisotropy);
  scene.add(world.group);
  cssScene.add(world.billboard.cssObject);

  const interiors = createInteriorRooms(materials, maxAnisotropy);
  scene.add(interiors.rooms.school.group);
  scene.add(interiors.rooms.clm2.group);
  scene.add(interiors.rooms.gameCenter.group);

  const character = createArticulatedCharacter(
    materials.contactShadow,
    initialAppearance,
    maxAnisotropy,
  );
  character.group.position.set(0, 0, 15.5);
  character.group.rotation.y = Math.PI; // Facing central fountain at spawn
  scene.add(character.group);
  scene.add(character.contactShadow);

  const thirdPersonCam = createThirdPersonCamera(camera);
  const audio = createPlazaAudio();

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // PLAYER PHYSICS & NAVIGATION STATE
  // =========================================================================
  const PLAYER_RADIUS = 0.42;
  const WALK_SPEED = 5.4;
  const SPRINT_SPEED = 9.2;
  const GRAVITY = 24.0;
  const JUMP_VELOCITY = 8.4;

  const velocity = new THREE.Vector3();
  let characterYaw = Math.PI;
  let isGrounded = true;
  let clickTarget: THREE.Vector3 | null = null;
  let clickStuckTimer = 0;
  let lastClickDist = Infinity;
  let navMode: 'keyboard' | 'click' = 'keyboard';
  let activeAtmosphere: AtmospherePreset = 'morning';
  let activeCameraPreset: CameraPreset = 'thirdPerson';
  let activeLocation: ActiveLocation = 'plaza';
  let nearbyDoor: DoorPromptInfo | null = null;
  let nearbyNpc: NpcPromptInfo | null = null;
  let nearbyBillboard: BillboardPromptInfo | null = null;
  let nearbySeat: SeatPromptInfo | null = null;
  let isSeated = false;
  let pendingAutoDoorId: string | null = null;
  let pendingAutoNpcId: string | null = null;
  let pendingAutoSeat = false;
  let dialogueOpen = false;
  let characterPreviewOpen = false;
  let isTransitioning = false;
  let transitionTimerA = 0;
  let transitionTimerB = 0;

  const keys = new Set<string>();

  // Pointer drag vs click state
  let isPointerDown = false;
  let pointerIdActive = -1;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragDistance = 0;
  let isDraggingCamera = false;
  let lastHoverCheck = 0;

  // Touch pinch zoom tracking
  const activeTouches = new Map<number, { x: number; y: number }>();
  let lastPinchDist = 0;

  const applyImmediateLightingForLocation = (loc: ActiveLocation) => {
    if (loc === 'plaza') {
      const cfg = ATMOSPHERES[activeAtmosphere];
      scene.background = null;
      sunLight.color.copy(cfg.sunColor);
      sunLight.intensity = cfg.sunIntensity;
      sunLight.position.copy(cfg.sunPos);
      hemiLight.color.copy(cfg.hemiSky);
      hemiLight.groundColor.copy(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(cfg.fogColor);
        scene.fog.density = cfg.fogDensity;
      }
      renderer.toneMappingExposure = cfg.exposure;
    } else {
      const l = interiors.rooms[loc].lighting;
      scene.background = l.bgColor;
      sunLight.color.copy(l.sunColor);
      sunLight.intensity = l.sunIntensity;
      hemiLight.color.copy(l.hemiSky);
      hemiLight.groundColor.copy(l.hemiGround);
      hemiLight.intensity = l.hemiIntensity;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(l.fogColor);
        scene.fog.density = l.fogDensity;
      }
      renderer.toneMappingExposure = l.exposure;
    }
  };

  const transitionToLocation = (
    targetLoc: ActiveLocation,
    exitFromBuildingId?: BuildingId,
  ) => {
    if (isTransitioning || targetLoc === activeLocation) return;
    isTransitioning = true;
    dialogueOpen = false;
    isSeated = false;
    clickTarget = null;
    pendingAutoDoorId = null;
    pendingAutoNpcId = null;
    pendingAutoSeat = false;
    keys.clear();
    world.hideDestinationMarker();
    Object.values(interiors.rooms).forEach((r) => r.hideDestinationMarker());

    onTransitionFade(true);

    transitionTimerA = window.setTimeout(() => {
      if (disposed) return;

      // Toggle scene groups
      world.group.visible = targetLoc === 'plaza';
      skyDome.visible = targetLoc === 'plaza';
      (Object.keys(interiors.rooms) as BuildingId[]).forEach((bid) => {
        interiors.rooms[bid].group.visible = targetLoc === bid;
      });

      activeLocation = targetLoc;
      velocity.set(0, 0, 0);
      isGrounded = true;

      if (targetLoc === 'plaza') {
        const doorMeta = exitFromBuildingId
          ? world.doors.find((d) => d.buildingId === exitFromBuildingId)
          : undefined;
        if (doorMeta) {
          character.group.position.copy(doorMeta.returnPos);
          characterYaw = doorMeta.returnYaw;
        } else {
          character.group.position.set(0, 0, 15.5);
          characterYaw = Math.PI;
        }
        character.group.rotation.y = characterYaw;
        thirdPersonCam.snapBehind(character.group.position, characterYaw, 9.0);
      } else {
        const room = interiors.rooms[targetLoc];
        character.group.position.copy(room.spawnPos);
        characterYaw = room.spawnYaw;
        character.group.rotation.y = characterYaw;
        thirdPersonCam.snapBehind(character.group.position, characterYaw, 6.2);
      }

      applyImmediateLightingForLocation(targetLoc);
      nearbyDoor = null;
      nearbyNpc = null;

      onTransitionFade(false);
      transitionTimerB = window.setTimeout(() => {
        isTransitioning = false;
      }, 240);
    }, 220);
  };

  const triggerDoor = () => {
    if (isTransitioning || dialogueOpen || !nearbyDoor) return;
    if (nearbyDoor.action === 'enter') {
      transitionToLocation(nearbyDoor.buildingId);
    } else {
      transitionToLocation('plaza', nearbyDoor.buildingId);
    }
  };

  const triggerNpcTalk = () => {
    if (isTransitioning || dialogueOpen || !nearbyNpc) return;
    clickTarget = null;
    pendingAutoNpcId = null;
    pendingAutoDoorId = null;
    keys.clear();
    if (activeLocation !== 'plaza') {
      interiors.rooms[activeLocation].hideDestinationMarker();
    }
    onNpcTalk(nearbyNpc.buildingId);
  };

  const sitDownAtBillboardSeat = () => {
    if (isTransitioning || dialogueOpen || characterPreviewOpen || activeLocation !== 'plaza') {
      return;
    }
    isSeated = true;
    isGrounded = true;
    velocity.set(0, 0, 0);
    clickTarget = null;
    pendingAutoDoorId = null;
    pendingAutoNpcId = null;
    pendingAutoSeat = false;
    keys.clear();
    world.hideDestinationMarker();
    characterYaw = world.billboard.seatYaw;
  };

  const standUpFromSeat = (withJump = false) => {
    if (!isSeated) return;
    isSeated = false;
    character.group.position.copy(world.billboard.seatExitPos);
    if (withJump) {
      velocity.y = JUMP_VELOCITY;
      isGrounded = false;
      audio.playJump();
    }
  };

  const triggerSeat = () => {
    if (isTransitioning || dialogueOpen || characterPreviewOpen || activeLocation !== 'plaza') {
      return;
    }
    if (isSeated) {
      standUpFromSeat(false);
    } else if (nearbySeat) {
      sitDownAtBillboardSeat();
    } else {
      clickTarget = world.billboard.seatApproachPos.clone();
      pendingAutoSeat = true;
      pendingAutoDoorId = null;
      pendingAutoNpcId = null;
      clickStuckTimer = 0;
      lastClickDist = Infinity;
      navMode = 'click';
      world.showDestinationMarker(world.billboard.seatApproachPos.x, world.billboard.seatApproachPos.z);
    }
  };

  const triggerBillboardInteract = () => {
    if (isTransitioning || dialogueOpen || characterPreviewOpen || activeLocation !== 'plaza') {
      return;
    }
    clickTarget = null;
    pendingAutoNpcId = null;
    pendingAutoDoorId = null;
    pendingAutoSeat = false;
    keys.clear();
    world.hideDestinationMarker();
    onBillboardInteract();
  };

  const setDialogueOpen = (open: boolean) => {
    dialogueOpen = open;
    if (open) {
      keys.clear();
      clickTarget = null;
      pendingAutoDoorId = null;
      pendingAutoNpcId = null;
      pendingAutoSeat = false;
    }
  };

  const setCharacterAppearance = (appearance: CharacterAppearance) => {
    character.setAppearance(appearance);
  };

  const setCharacterPreview = (open: boolean) => {
    characterPreviewOpen = open;
    if (open) {
      keys.clear();
      clickTarget = null;
      pendingAutoDoorId = null;
      pendingAutoNpcId = null;
      pendingAutoSeat = false;
      world.hideDestinationMarker();
      if (activeLocation !== 'plaza') {
        interiors.rooms[activeLocation].hideDestinationMarker();
      }
    }
    thirdPersonCam.setPreviewMode(open, characterYaw, activeCameraPreset);
  };

  const resetCharacter = () => {
    if (dialogueOpen || characterPreviewOpen) return;
    isSeated = false;
    pendingAutoSeat = false;
    if (activeLocation !== 'plaza') {
      transitionToLocation('plaza', activeLocation);
      return;
    }
    character.group.position.set(0, 0, 15.5);
    velocity.set(0, 0, 0);
    characterYaw = Math.PI;
    character.group.rotation.y = characterYaw;
    isGrounded = true;
    clickTarget = null;
    pendingAutoDoorId = null;
    pendingAutoNpcId = null;
    world.hideDestinationMarker();
    thirdPersonCam.resetBehind(characterYaw);
  };

  // =========================================================================
  // INPUT LISTENERS
  // =========================================================================
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (isTransitioning || dialogueOpen || characterPreviewOpen) return;
    const code = e.code;
    keys.add(code);

    if (code === 'KeyE') {
      if (isSeated) {
        standUpFromSeat(false);
      } else if (nearbyNpc) {
        triggerNpcTalk();
      } else if (nearbyDoor) {
        triggerDoor();
      } else if (nearbySeat) {
        sitDownAtBillboardSeat();
      } else if (nearbyBillboard) {
        triggerBillboardInteract();
      }
    }
    if (code === 'Space') {
      e.preventDefault();
      if (isSeated) {
        standUpFromSeat(true);
      } else if (isGrounded) {
        velocity.y = JUMP_VELOCITY;
        isGrounded = false;
        audio.playJump();
      }
    }
    if (code === 'KeyR') {
      resetCharacter();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onWindowBlur = () => {
    keys.clear();
    isPointerDown = false;
    isDraggingCamera = false;
    activeTouches.clear();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activeTouches.size === 2) {
      const pts = Array.from(activeTouches.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      isDraggingCamera = true;
      return;
    }

    isPointerDown = true;
    pointerIdActive = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragDistance = 0;
    isDraggingCamera = false;
    canvas.setPointerCapture(e.pointerId);
  };

  const getActiveInteractiveMeshes = (): THREE.Object3D[] => {
    if (activeLocation === 'plaza') {
      return [
        ...world.doors.map((d) => d.hitMesh),
        world.billboard.hitMesh,
        world.billboard.seatHitMesh,
      ];
    }
    const room = interiors.rooms[activeLocation];
    return [room.exitDoor.hitMesh, room.npc.hitMesh];
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activeTouches.size === 2) {
      const pts = Array.from(activeTouches.values());
      const pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const delta = (lastPinchDist - pinchDist) * 0.03;
      thirdPersonCam.zoomBy(delta);
      lastPinchDist = pinchDist;
      return;
    }

    if (!isPointerDown || e.pointerId !== pointerIdActive) {
      const now = performance.now();
      if (now - lastHoverCheck > 65 && !isTransitioning && !dialogueOpen) {
        lastHoverCheck = now;
        const rect = canvas.getBoundingClientRect();
        _ndcPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndcPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndcPointer, camera);
        const hits = _raycaster.intersectObjects(getActiveInteractiveMeshes(), false);
        canvas.style.cursor = hits.length > 0 ? 'pointer' : 'default';
      }
      return;
    }

    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    dragDistance += Math.hypot(dx, dy);
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    if (dragDistance > 5) {
      isDraggingCamera = true;
      canvas.style.cursor = 'grabbing';
      thirdPersonCam.orbitBy(-dx * 0.0065, dy * 0.0055);
    }
  };

  const handleClickToMove = (clientX: number, clientY: number) => {
    if (isTransitioning || dialogueOpen || characterPreviewOpen) return;
    const rect = canvas.getBoundingClientRect();
    _ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_ndcPointer, camera);

    // 1. Check if player clicked an interactive front door, billboard, viewing seat, exit door, or room NPC
    const interactiveHits = _raycaster.intersectObjects(getActiveInteractiveMeshes(), false);
    if (interactiveHits.length > 0) {
      const userData = interactiveHits[0].object.userData;
      const billboardSeatId = userData.billboardSeatId as string | undefined;
      if (billboardSeatId && activeLocation === 'plaza') {
        if (isSeated) {
          standUpFromSeat(false);
        } else {
          const dist = Math.hypot(
            character.group.position.x - world.billboard.seatTriggerPos.x,
            character.group.position.z - world.billboard.seatTriggerPos.z,
          );
          if (dist <= 3.1) {
            sitDownAtBillboardSeat();
          } else {
            clickTarget = world.billboard.seatApproachPos.clone();
            pendingAutoSeat = true;
            pendingAutoDoorId = null;
            pendingAutoNpcId = null;
            clickStuckTimer = 0;
            lastClickDist = Infinity;
            navMode = 'click';
            world.showDestinationMarker(
              world.billboard.seatApproachPos.x,
              world.billboard.seatApproachPos.z,
            );
          }
        }
        return;
      }

      const billboardId = userData.billboardId as string | undefined;
      if (billboardId && activeLocation === 'plaza') {
        triggerBillboardInteract();
        return;
      }

      const npcId = userData.npcId as string | undefined;
      if (npcId && activeLocation !== 'plaza') {
        const room = interiors.rooms[activeLocation];
        const dist = Math.hypot(
          character.group.position.x - room.npc.triggerPos.x,
          character.group.position.z - room.npc.triggerPos.z,
        );
        if (dist <= 4.5) {
          onNpcTalk(activeLocation);
        } else {
          clickTarget = room.npc.approachPos.clone();
          pendingAutoNpcId = room.npc.id;
          pendingAutoDoorId = null;
          clickStuckTimer = 0;
          lastClickDist = Infinity;
          navMode = 'click';
          room.showDestinationMarker(room.npc.approachPos.x, room.npc.approachPos.z);
        }
        return;
      }

      const doorId = userData.doorId as string | undefined;
      if (doorId) {
        if (activeLocation === 'plaza') {
          const door = world.doors.find((d) => d.id === doorId);
          if (door) {
            const dist = Math.hypot(
              character.group.position.x - door.triggerPos.x,
              character.group.position.z - door.triggerPos.z,
            );
            if (dist <= 4.8) {
              transitionToLocation(door.buildingId);
            } else {
              // Walk smoothly up to the door, then enter automatically
              clickTarget = door.approachPos.clone();
              pendingAutoDoorId = door.id;
              pendingAutoNpcId = null;
              clickStuckTimer = 0;
              lastClickDist = Infinity;
              navMode = 'click';
              world.showDestinationMarker(door.approachPos.x, door.approachPos.z);
            }
            return;
          }
        } else {
          const room = interiors.rooms[activeLocation];
          const dist = Math.hypot(
            character.group.position.x - room.exitDoor.triggerPos.x,
            character.group.position.z - room.exitDoor.triggerPos.z,
          );
          if (dist <= 4.8) {
            transitionToLocation('plaza', activeLocation);
          } else {
            clickTarget = room.exitDoor.approachPos.clone();
            pendingAutoDoorId = room.exitDoor.id;
            pendingAutoNpcId = null;
            clickStuckTimer = 0;
            lastClickDist = Infinity;
            navMode = 'click';
            room.showDestinationMarker(room.exitDoor.approachPos.x, room.exitDoor.approachPos.z);
          }
          return;
        }
      }
    }

    // 2. Otherwise click-to-move on active walkable floor
    const activeWalkables =
      activeLocation === 'plaza'
        ? world.walkableMeshes
        : interiors.rooms[activeLocation].walkableMeshes;
    const activeColliders =
      activeLocation === 'plaza'
        ? world.colliders
        : interiors.rooms[activeLocation].colliders;
    const activeMaxRadius = activeLocation === 'plaza' ? world.maxPlayableRadius : 20;

    const hits = _raycaster.intersectObjects(activeWalkables, false);
    if (hits.length === 0) return;

    const hitPt = hits[0].point.clone();
    if (activeLocation === 'plaza') {
      const r = Math.hypot(hitPt.x, hitPt.z);
      if (r > activeMaxRadius) {
        const s = activeMaxRadius / r;
        hitPt.x *= s;
        hitPt.z *= s;
      }
    }

    resolveCollisions(hitPt, PLAYER_RADIUS + 0.12, activeColliders, activeMaxRadius);

    if (isSeated) {
      standUpFromSeat(false);
    }

    clickTarget = hitPt;
    pendingAutoDoorId = null;
    pendingAutoNpcId = null;
    pendingAutoSeat = false;
    clickStuckTimer = 0;
    lastClickDist = Infinity;
    navMode = 'click';
    if (activeLocation === 'plaza') {
      world.showDestinationMarker(hitPt.x, hitPt.z);
    } else {
      interiors.rooms[activeLocation].showDestinationMarker(hitPt.x, hitPt.z);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    activeTouches.delete(e.pointerId);
    if (e.pointerId !== pointerIdActive) return;

    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    // Left-click without dragging -> move character to clicked ground point
    if (e.button === 0 && !isDraggingCamera && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) < 6) {
      handleClickToMove(e.clientX, e.clientY);
    }

    isPointerDown = false;
    isDraggingCamera = false;
    pointerIdActive = -1;
    canvas.style.cursor = 'default';
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    thirdPersonCam.zoomBy(e.deltaY * 0.009);
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    cssRenderer.setSize(w, h);
  };

  const onWebglLost = (e: Event) => {
    e.preventDefault();
    onContextLost(true);
  };
  const onWebglRestored = () => {
    onContextLost(false);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('resize', onResize);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onWebglLost);
  canvas.addEventListener('webglcontextrestored', onWebglRestored);

  // =========================================================================
  // MAIN SIMULATION & RENDER LOOP (Software-WebGL afterDraw Pacing)
  // =========================================================================
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;
  let telemetryTimer = 0;
  let lastSentLocation: ActiveLocation = 'plaza';
  let lastSentDoorId: string | null = null;
  let lastSentNpcId: string | null = null;
  let lastSentBillboardId: string | null = null;
  let lastSentSeatId: string | null = null;
  let lastSentSeated = false;
  let currentLampIntensity = initialAtmo.lampIntensity;
  let currentLanternEmissive = initialAtmo.lanternEmissive;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const updateAtmosphereTransition = (dt: number) => {
    if (activeLocation !== 'plaza') return;
    const target = ATMOSPHERES[activeAtmosphere];
    const k = 1 - Math.exp(-3.2 * dt);

    sunLight.color.lerp(target.sunColor, k);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, target.sunIntensity, k);
    sunLight.position.lerp(target.sunPos, k);

    hemiLight.color.lerp(target.hemiSky, k);
    hemiLight.groundColor.lerp(target.hemiGround, k);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, target.hemiIntensity, k);

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(target.fogColor, k);
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, target.fogDensity, k);
    }

    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      target.exposure,
      k,
    );

    currentLampIntensity = THREE.MathUtils.lerp(currentLampIntensity, target.lampIntensity, k);
    for (let i = 0; i < world.lampLights.length; i++) {
      world.lampLights[i].intensity = currentLampIntensity;
    }

    currentLanternEmissive = THREE.MathUtils.lerp(
      currentLanternEmissive,
      target.lanternEmissive,
      k,
    );
    materials.lanternGlow.emissiveIntensity = currentLanternEmissive;
  };

  const tick = () => {
    if (disposed) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    const currentRoom = activeLocation === 'plaza' ? null : interiors.rooms[activeLocation];

    // 1. Read keyboard movement input (paused during fade transition, NPC dialogue, or character preview)
    const movementLocked = isTransitioning || dialogueOpen || characterPreviewOpen;
    const kbForward = movementLocked
      ? 0
      : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const kbStrafe = movementLocked
      ? 0
      : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');

    const hasKeyboardInput = kbForward !== 0 || kbStrafe !== 0;

    if (hasKeyboardInput) {
      if (isSeated) {
        standUpFromSeat(false);
      }
      navMode = 'keyboard';
      pendingAutoDoorId = null;
      pendingAutoNpcId = null;
      pendingAutoSeat = false;
      if (clickTarget) {
        clickTarget = null;
        world.hideDestinationMarker();
        currentRoom?.hideDestinationMarker();
      }
    }

    // 2. Compute desired horizontal direction in world space
    _moveDir.set(0, 0, 0);
    let maxSpeed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
    let moveForwardDot = 1;

    _forwardVec.set(-Math.sin(thirdPersonCam.yaw), 0, -Math.cos(thirdPersonCam.yaw)).normalize();
    _rightVec.set(Math.cos(thirdPersonCam.yaw), 0, -Math.sin(thirdPersonCam.yaw)).normalize();

    if (isSeated) {
      // Gently glide character center onto the viewing seat & lock yaw toward the billboard
      velocity.set(0, 0, 0);
      character.group.position.x = THREE.MathUtils.damp(
        character.group.position.x,
        world.billboard.seatSpotPos.x,
        16,
        dt,
      );
      character.group.position.z = THREE.MathUtils.damp(
        character.group.position.z,
        world.billboard.seatSpotPos.z,
        16,
        dt,
      );
      character.group.position.y = THREE.MathUtils.damp(character.group.position.y, 0, 16, dt);
      let diff = ((world.billboard.seatYaw - characterYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      characterYaw += diff * (1 - Math.exp(-16 * dt));
      character.group.rotation.y = characterYaw;
    } else if (hasKeyboardInput) {
      _moveDir
        .addScaledVector(_forwardVec, kbForward)
        .addScaledVector(_rightVec, kbStrafe)
        .normalize();
      moveForwardDot = _moveDir.dot(_forwardVec);
    } else if (clickTarget && !movementLocked) {
      const dx = clickTarget.x - character.group.position.x;
      const dz = clickTarget.z - character.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.42) {
        const autoDoor = pendingAutoDoorId;
        const autoNpc = pendingAutoNpcId;
        const autoSeat = pendingAutoSeat;
        clickTarget = null;
        pendingAutoDoorId = null;
        pendingAutoNpcId = null;
        pendingAutoSeat = false;
        world.hideDestinationMarker();
        currentRoom?.hideDestinationMarker();
        if (autoSeat && activeLocation === 'plaza') {
          sitDownAtBillboardSeat();
        } else if (autoNpc && activeLocation !== 'plaza') {
          onNpcTalk(activeLocation);
        } else if (autoDoor) {
          if (activeLocation === 'plaza') {
            const d = world.doors.find((entry) => entry.id === autoDoor);
            if (d) transitionToLocation(d.buildingId);
          } else {
            transitionToLocation('plaza', activeLocation);
          }
        }
      } else {
        _moveDir.set(dx / dist, 0, dz / dist);
        moveForwardDot = _moveDir.dot(_forwardVec);
        maxSpeed = dist > 9.5 ? SPRINT_SPEED * 0.85 : dist < 1.8 ? WALK_SPEED * 0.55 : WALK_SPEED;

        if (dist >= lastClickDist - 0.005) {
          clickStuckTimer += dt;
          if (clickStuckTimer > 0.65) {
            clickTarget = null;
            pendingAutoDoorId = null;
            pendingAutoNpcId = null;
            pendingAutoSeat = false;
            world.hideDestinationMarker();
            currentRoom?.hideDestinationMarker();
          }
        } else {
          clickStuckTimer = 0;
          lastClickDist = dist;
        }
      }
    }

    // 3. Smooth horizontal velocity acceleration / deceleration
    const targetVx = isSeated ? 0 : _moveDir.x * maxSpeed;
    const targetVz = isSeated ? 0 : _moveDir.z * maxSpeed;
    const accelLambda = _moveDir.lengthSq() > 0.001 ? 12 : 14;
    velocity.x = THREE.MathUtils.damp(velocity.x, targetVx, accelLambda, dt);
    velocity.z = THREE.MathUtils.damp(velocity.z, targetVz, accelLambda, dt);

    const horizontalSpeed = isSeated ? 0 : Math.hypot(velocity.x, velocity.z);

    // 4. Smoothly rotate character to face velocity direction
    let turnAngleDelta = 0;
    if (!isSeated && horizontalSpeed > 0.25) {
      const targetCharYaw = Math.atan2(velocity.x, velocity.z);
      let diff = ((targetCharYaw - characterYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const step = diff * (1 - Math.exp(-14 * dt));
      characterYaw += step;
      turnAngleDelta = step / Math.max(dt, 0.001);
      character.group.rotation.y = characterYaw;
    }

    // 5. Integrate horizontal position + resolve active scene collisions
    const activeColliders = currentRoom ? currentRoom.colliders : world.colliders;
    const activeMaxRadius = currentRoom ? 25 : world.maxPlayableRadius;
    const activeGroundFn = currentRoom ? currentRoom.groundHeightAt : plazaGroundHeightAt;

    const pos = character.group.position;
    if (!isSeated) {
      pos.x += velocity.x * dt;
      pos.z += velocity.z * dt;
      resolveCollisions(pos, PLAYER_RADIUS, activeColliders, activeMaxRadius);
    }

    // 6. Vertical gravity & stepped ground height
    const floorY = activeGroundFn(pos.x, pos.z);
    if (!isSeated && (!isGrounded || pos.y > floorY + 0.02)) {
      velocity.y -= GRAVITY * dt;
      pos.y += velocity.y * dt;
      if (pos.y <= floorY) {
        if (!isGrounded && velocity.y < -3.5) {
          audio.playLand();
        }
        pos.y = floorY;
        velocity.y = 0;
        isGrounded = true;
      }
    } else {
      pos.y = THREE.MathUtils.damp(pos.y, floorY, 22, dt);
      velocity.y = 0;
      isGrounded = true;
    }

    // 7. Update articulated character, active world/interior, camera, atmosphere & audio
    const movementState = character.update(
      dt,
      horizontalSpeed,
      SPRINT_SPEED,
      isGrounded,
      velocity.y,
      turnAngleDelta,
      floorY,
      isSeated,
    );

    // 8. Door, NPC, Billboard & Viewing Seat proximity detection + threshold feedback
    let detectedDoor: DoorPromptInfo | null = null;
    let detectedNpc: NpcPromptInfo | null = null;
    let detectedBillboard: BillboardPromptInfo | null = null;
    let detectedSeat: SeatPromptInfo | null = null;
    if (!isTransitioning && !dialogueOpen && !characterPreviewOpen) {
      if (currentRoom) {
        const dNpc = Math.hypot(
          pos.x - currentRoom.npc.triggerPos.x,
          pos.z - currentRoom.npc.triggerPos.z,
        );
        if (dNpc <= 2.95) {
          detectedNpc = {
            id: currentRoom.npc.id,
            buildingId: currentRoom.id,
            npcName: currentRoom.npc.npcName,
            npcRole: currentRoom.npc.npcRole,
            promptText: 'Press E or Click NPC to Talk',
          };
        }

        const dExit = Math.hypot(
          pos.x - currentRoom.exitDoor.triggerPos.x,
          pos.z - currentRoom.exitDoor.triggerPos.z,
        );
        const near = dExit <= 3.1;
        currentRoom.exitDoor.thresholdMat.opacity = THREE.MathUtils.damp(
          currentRoom.exitDoor.thresholdMat.opacity,
          near ? 0.88 : 0.4,
          10,
          dt,
        );
        if (near) {
          detectedDoor = {
            id: currentRoom.exitDoor.id,
            action: 'exit',
            buildingId: currentRoom.id,
            buildingName: currentRoom.name,
            promptText: 'Press E or Click Door to Exit',
          };
        }
      } else {
        for (let i = 0; i < world.doors.length; i++) {
          const d = world.doors[i];
          const dist = Math.hypot(pos.x - d.triggerPos.x, pos.z - d.triggerPos.z);
          const near = dist <= 3.2;
          d.thresholdMat.opacity = THREE.MathUtils.damp(
            d.thresholdMat.opacity,
            near ? 0.9 : 0.36,
            10,
            dt,
          );
          if (near) {
            detectedDoor = {
              id: d.id,
              action: 'enter',
              buildingId: d.buildingId,
              buildingName: d.buildingName,
              promptText: 'Press E or Click Door to Enter',
            };
          }
        }

        const dBillboard = Math.hypot(
          pos.x - world.billboard.triggerPos.x,
          pos.z - world.billboard.triggerPos.z,
        );
        if (dBillboard <= 3.6) {
          detectedBillboard = {
            id: world.billboard.id,
            title: 'Plaza Jumbotron',
            promptText: 'Press E or Click Screen to Select Video',
          };
        }

        const dSeat = Math.hypot(
          pos.x - world.billboard.seatTriggerPos.x,
          pos.z - world.billboard.seatTriggerPos.z,
        );
        if (dSeat <= 2.6) {
          detectedSeat = {
            id: 'main-billboard-seat',
            label: 'Viewing Bench',
            promptText: isSeated ? 'Press E or WASD to Stand Up' : 'Press E or Click Seat to Sit',
          };
        }
      }
    }
    nearbyDoor = detectedDoor;
    nearbyNpc = detectedNpc;
    nearbyBillboard = detectedBillboard;
    nearbySeat = detectedSeat;

    if (currentRoom) {
      currentRoom.update(dt, elapsed, Boolean(detectedNpc));
    } else {
      world.update(dt, elapsed, Boolean(detectedBillboard));
      updateAtmosphereTransition(dt);
    }

    thirdPersonCam.update(
      dt,
      pos,
      characterYaw,
      horizontalSpeed,
      moveForwardDot,
      isDraggingCamera,
      activeGroundFn,
      currentRoom?.bounds,
    );

    const distToFountain = currentRoom ? 999 : Math.hypot(pos.x, pos.z);
    audio.update(dt, horizontalSpeed, isGrounded, distToFountain);

    skyDome.position.copy(camera.position);

    // 9. Throttled HUD telemetry (~12 Hz, or immediately if door/NPC/billboard/seat/location changed)
    telemetryTimer += dt;
    const nextDoorId = nearbyDoor ? nearbyDoor.id : null;
    const nextNpcId = nearbyNpc ? nearbyNpc.id : null;
    const nextBillboardId = nearbyBillboard ? nearbyBillboard.id : null;
    const nextSeatId = nearbySeat ? nearbySeat.id : null;
    if (
      telemetryTimer >= 0.08 ||
      activeLocation !== lastSentLocation ||
      nextDoorId !== lastSentDoorId ||
      nextNpcId !== lastSentNpcId ||
      nextBillboardId !== lastSentBillboardId ||
      nextSeatId !== lastSentSeatId ||
      isSeated !== lastSentSeated
    ) {
      telemetryTimer = 0;
      lastSentLocation = activeLocation;
      lastSentDoorId = nextDoorId;
      lastSentNpcId = nextNpcId;
      lastSentBillboardId = nextBillboardId;
      lastSentSeatId = nextSeatId;
      lastSentSeated = isSeated;
      let nearLandmark: string | null = null;
      if (currentRoom) {
        nearLandmark = currentRoom.name;
      } else {
        for (let i = 0; i < world.landmarks.length; i++) {
          const lm = world.landmarks[i];
          if (Math.hypot(pos.x - lm.x, pos.z - lm.z) <= lm.radius) {
            nearLandmark = lm.name;
            break;
          }
        }
      }
      onTelemetry({
        x: pos.x,
        z: pos.z,
        speed: horizontalSpeed,
        movementState,
        navMode,
        nearLandmark,
        location: activeLocation,
        isSeated,
        nearbyDoor,
        nearbyNpc,
        nearbyBillboard,
        nearbySeat,
      });
    }

    renderer.render(scene, camera);

    // Synchronize CSS3DRenderer YouTube embed cleanly only when outdoors, in front of camera, and no overlay open
    const shouldShowCss =
      activeLocation === 'plaza' &&
      !isTransitioning &&
      !dialogueOpen &&
      !characterPreviewOpen &&
      world.billboard.hasActiveVideo();

    if (shouldShowCss) {
      world.billboard.syncCssTransform();
      _billboardVec.subVectors(world.billboard.cssObject.position, camera.position);
      camera.getWorldDirection(_camForward);
      if (_billboardVec.dot(_camForward) > 0.25) {
        cssDom.style.visibility = 'visible';
        cssRenderer.render(cssScene, camera);
      } else {
        cssDom.style.visibility = 'hidden';
      }
    } else {
      cssDom.style.visibility = 'hidden';
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  const setAtmosphere = (preset: AtmospherePreset) => {
    activeAtmosphere = preset;
    const cfg = ATMOSPHERES[preset];
    const nextSky = createSkyTexture(cfg.skyTop, cfg.skyHorizon);
    skyDomeMat.map = nextSky;
    skyDomeMat.needsUpdate = true;
    skyTex.dispose();
    skyTex = nextSky;
  };

  const setCameraPreset = (preset: CameraPreset) => {
    activeCameraPreset = preset;
    thirdPersonCam.setPreset(preset);
  };

  const setAutoFollow = (enabled: boolean) => {
    thirdPersonCam.autoFollow = enabled;
  };

  const setAudioEnabled = (enabled: boolean) => {
    audio.setEnabled(enabled);
  };

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    clearTimeout(transitionTimerA);
    clearTimeout(transitionTimerB);

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('webglcontextlost', onWebglLost);
    canvas.removeEventListener('webglcontextrestored', onWebglRestored);

    audio.dispose();
    character.dispose();
    interiors.dispose();
    world.dispose();
    materials.dispose();
    textures.dispose();
    skyDomeGeo.dispose();
    skyDomeMat.dispose();
    skyTex.dispose();
    envRT.dispose();
    renderer.dispose();

    if (canvas.parentElement === container) {
      container.removeChild(canvas);
    }
    if (cssDom.parentElement === container) {
      container.removeChild(cssDom);
    }
  };

  const syncRoomConfigs = (configs: Record<BuildingId, RoomNpcConfig>) => {
    (['school', 'clm2', 'gameCenter'] as BuildingId[]).forEach((bid) => {
      const nextCfg = configs[bid];
      if (nextCfg) {
        interiors.rooms[bid].npc.setName(nextCfg.npcName);
      }
    });
    // Force telemetry emit on next frame if currently near an NPC
    lastSentNpcId = '__refresh__';
  };

  const setBillboardConfig = (config: BillboardConfig) => {
    world.billboard.setConfig(config);
  };

  const setActiveBillboardVideo = (video: BillboardVideoItem | null) => {
    world.billboard.setActiveVideo(video);
  };

  return {
    setAtmosphere,
    setCameraPreset,
    setAutoFollow,
    setAudioEnabled,
    resetCharacter,
    triggerDoor,
    triggerNpcTalk,
    triggerBillboardInteract,
    triggerSeat,
    setDialogueOpen,
    setCharacterAppearance,
    setCharacterPreview,
    syncRoomConfigs,
    setBillboardConfig,
    setActiveBillboardVideo,
    dispose,
  };
}
