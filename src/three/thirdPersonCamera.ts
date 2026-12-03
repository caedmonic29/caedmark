import * as THREE from 'three';
import type { RoomBounds } from './interiorRooms';
import type { CameraPreset } from './types';

export interface ThirdPersonCameraController {
  yaw: number;
  pitch: number;
  distance: number;
  autoFollow: boolean;
  setPreset: (preset: CameraPreset) => void;
  setPreviewMode: (enabled: boolean, characterYaw: number, fallbackPreset: CameraPreset) => void;
  orbitBy: (deltaYaw: number, deltaPitch: number) => void;
  zoomBy: (deltaDistance: number) => void;
  resetBehind: (characterYaw: number) => void;
  snapBehind: (characterPos: THREE.Vector3, characterYaw: number, distanceOverride?: number) => void;
  update: (
    dt: number,
    characterPos: THREE.Vector3,
    characterYaw: number,
    characterSpeed: number,
    moveForwardDot: number,
    isManuallyOrbiting: boolean,
    groundHeightAt: (x: number, z: number) => number,
    roomBounds?: RoomBounds,
  ) => void;
}

const _desiredLookAt = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _rightVec = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createThirdPersonCamera(
  camera: THREE.PerspectiveCamera,
): ThirdPersonCameraController {
  // Yaw = 0 puts camera at -Z looking toward +Z; yaw = Math.PI puts camera at +Z looking toward -Z
  let currentYaw = Math.PI;
  let targetYaw = Math.PI;
  let currentPitch = 0.42; // ~24 deg elevation above horizon
  let targetPitch = 0.42;
  let currentDistance = 9.0;
  let targetDistance = 9.0;
  let currentLookHeight = 1.45;
  let targetLookHeight = 1.45;
  let currentShoulderOffset = 0.0;
  let targetShoulderOffset = 0.0;
  let autoFollow = true;
  let previewMode = false;

  const currentLookAt = new THREE.Vector3(0, 1.45, 16);
  camera.position.set(0, 5.2, 24.5);
  camera.lookAt(currentLookAt);

  const setPreset = (preset: CameraPreset) => {
    if (previewMode) return;
    if (preset === 'thirdPerson') {
      targetDistance = 9.0;
      targetPitch = 0.42;
      targetLookHeight = 1.45;
      targetShoulderOffset = 0.0;
    } else if (preset === 'overShoulder') {
      targetDistance = 4.6;
      targetPitch = 0.26;
      targetLookHeight = 1.55;
      targetShoulderOffset = 0.78;
    } else {
      targetDistance = 16.5;
      targetPitch = 0.68;
      targetLookHeight = 1.25;
      targetShoulderOffset = 0.0;
    }
  };

  const setPreviewMode = (enabled: boolean, characterYaw: number, fallbackPreset: CameraPreset) => {
    previewMode = enabled;
    if (enabled) {
      targetYaw = characterYaw + 0.36;
      targetDistance = 3.85;
      targetPitch = 0.16;
      targetLookHeight = 1.18;
      targetShoulderOffset = 0.62;
    } else {
      setPreset(fallbackPreset);
      targetYaw = characterYaw + Math.PI;
    }
  };

  const orbitBy = (deltaYaw: number, deltaPitch: number) => {
    targetYaw += deltaYaw;
    targetPitch = THREE.MathUtils.clamp(targetPitch + deltaPitch, 0.08, 1.28);
  };

  const zoomBy = (deltaDistance: number) => {
    const minDist = previewMode ? 2.8 : 3.6;
    targetDistance = THREE.MathUtils.clamp(targetDistance + deltaDistance, minDist, 22.0);
  };

  const resetBehind = (characterYaw: number) => {
    targetYaw = characterYaw + Math.PI;
  };

  const snapBehind = (
    characterPos: THREE.Vector3,
    characterYaw: number,
    distanceOverride?: number,
  ) => {
    const behindYaw = characterYaw + Math.PI;
    currentYaw = behindYaw;
    targetYaw = behindYaw;
    if (distanceOverride !== undefined) {
      currentDistance = distanceOverride;
      targetDistance = distanceOverride;
    }
    currentLookAt.set(
      characterPos.x,
      characterPos.y + currentLookHeight,
      characterPos.z,
    );
    const horizDist = currentDistance * Math.cos(currentPitch);
    const vertOffset = currentDistance * Math.sin(currentPitch);
    camera.position.set(
      currentLookAt.x + Math.sin(currentYaw) * horizDist,
      currentLookAt.y + vertOffset,
      currentLookAt.z + Math.cos(currentYaw) * horizDist,
    );
    camera.lookAt(currentLookAt);
  };

  const update = (
    dt: number,
    characterPos: THREE.Vector3,
    characterYaw: number,
    characterSpeed: number,
    moveForwardDot: number,
    isManuallyOrbiting: boolean,
    groundHeightAt: (x: number, z: number) => number,
    roomBounds?: RoomBounds,
  ) => {
    const safeDt = Math.min(dt, 0.05);

    // Gentle auto-follow behind character when moving forward/laterally (never fights manual drag or walking backward)
    if (
      autoFollow &&
      !previewMode &&
      !isManuallyOrbiting &&
      characterSpeed > 1.2 &&
      moveForwardDot > -0.35
    ) {
      const behindCharYaw = characterYaw + Math.PI;
      const diff = shortestAngleDiff(targetYaw, behindCharYaw);
      const followRate = 1.15 * THREE.MathUtils.clamp(characterSpeed / 5.5, 0.3, 1.0);
      targetYaw += diff * Math.min(1, followRate * safeDt);
    }

    // Exponential damping on spherical coordinates
    const yawDiff = shortestAngleDiff(currentYaw, targetYaw);
    currentYaw += yawDiff * (1 - Math.exp(-12 * safeDt));
    currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, 12, safeDt);
    currentDistance = THREE.MathUtils.damp(currentDistance, targetDistance, 10, safeDt);
    currentLookHeight = THREE.MathUtils.damp(currentLookHeight, targetLookHeight, 10, safeDt);
    currentShoulderOffset = THREE.MathUtils.damp(
      currentShoulderOffset,
      targetShoulderOffset,
      10,
      safeDt,
    );

    // Compute camera look-at target (character pivot + height + optional over-shoulder right offset)
    _rightVec.set(Math.cos(currentYaw), 0, -Math.sin(currentYaw));
    _desiredLookAt
      .set(characterPos.x, characterPos.y + currentLookHeight, characterPos.z)
      .addScaledVector(_rightVec, currentShoulderOffset);

    currentLookAt.x = THREE.MathUtils.damp(currentLookAt.x, _desiredLookAt.x, 15, safeDt);
    currentLookAt.y = THREE.MathUtils.damp(currentLookAt.y, _desiredLookAt.y, 15, safeDt);
    currentLookAt.z = THREE.MathUtils.damp(currentLookAt.z, _desiredLookAt.z, 15, safeDt);

    // Spherical offset from lookAt
    const horizDist = currentDistance * Math.cos(currentPitch);
    const vertOffset = currentDistance * Math.sin(currentPitch);

    _desiredCamPos.set(
      currentLookAt.x + Math.sin(currentYaw) * horizDist,
      currentLookAt.y + vertOffset,
      currentLookAt.z + Math.cos(currentYaw) * horizDist,
    );

    // Prevent camera from dipping below floor or steps
    const camGroundY = groundHeightAt(_desiredCamPos.x, _desiredCamPos.z);
    if (_desiredCamPos.y < camGroundY + 0.65) {
      _desiredCamPos.y = camGroundY + 0.65;
    }

    // Keep camera inside interior room walls when indoors
    if (roomBounds) {
      _desiredCamPos.x = THREE.MathUtils.clamp(_desiredCamPos.x, roomBounds.minX, roomBounds.maxX);
      _desiredCamPos.y = THREE.MathUtils.clamp(_desiredCamPos.y, roomBounds.minY, roomBounds.maxY);
      _desiredCamPos.z = THREE.MathUtils.clamp(_desiredCamPos.z, roomBounds.minZ, roomBounds.maxZ);
    }

    camera.position.copy(_desiredCamPos);
    camera.lookAt(currentLookAt);
  };

  return {
    get yaw() {
      return currentYaw;
    },
    get pitch() {
      return currentPitch;
    },
    get distance() {
      return currentDistance;
    },
    get autoFollow() {
      return autoFollow;
    },
    set autoFollow(v: boolean) {
      autoFollow = v;
    },
    setPreset,
    setPreviewMode,
    orbitBy,
    zoomBy,
    resetBehind,
    snapBehind,
    update,
  };
}
