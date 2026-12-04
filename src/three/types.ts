import type { BillboardConfig, BillboardVideoItem } from '../config/billboardConfig';
import type { CharacterAppearance } from '../config/characterPresets';
import type { RoomNpcConfig } from '../config/roomApps';

export type AtmospherePreset = 'morning' | 'golden' | 'twilight';

export type CameraPreset = 'thirdPerson' | 'overShoulder' | 'promenade';

export type MovementState = 'idle' | 'walk' | 'sprint' | 'airborne' | 'seated';

export interface ColliderCircle {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface ColliderBox {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ColliderObb {
  kind: 'obb';
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

export type Collider = ColliderCircle | ColliderBox | ColliderObb;

export type BuildingId = 'school' | 'clm2' | 'gameCenter';

export type ActiveLocation = 'plaza' | BuildingId;

export interface DoorPromptInfo {
  id: string;
  action: 'enter' | 'exit';
  buildingId: BuildingId;
  buildingName: string;
  promptText: string;
}

export interface NpcPromptInfo {
  id: string;
  buildingId: BuildingId;
  npcName: string;
  npcRole: string;
  promptText: string;
}

export interface BillboardPromptInfo {
  id: string;
  title: string;
  promptText: string;
}

export interface SeatPromptInfo {
  id: string;
  label: string;
  promptText: string;
}

export interface PlazaTelemetry {
  x: number;
  z: number;
  speed: number;
  movementState: MovementState;
  navMode: 'keyboard' | 'click';
  nearLandmark: string | null;
  location: ActiveLocation;
  isSeated: boolean;
  nearbyDoor: DoorPromptInfo | null;
  nearbyNpc: NpcPromptInfo | null;
  nearbyBillboard: BillboardPromptInfo | null;
  nearbySeat: SeatPromptInfo | null;
}

export interface PlazaControllerHandle {
  setAtmosphere: (preset: AtmospherePreset) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setAutoFollow: (enabled: boolean) => void;
  setAudioEnabled: (enabled: boolean) => void;
  resetCharacter: () => void;
  triggerDoor: () => void;
  triggerNpcTalk: () => void;
  triggerBillboardInteract: () => void;
  triggerSeat: () => void;
  setDialogueOpen: (open: boolean) => void;
  setCharacterAppearance: (appearance: CharacterAppearance) => void;
  setCharacterPreview: (open: boolean) => void;
  syncRoomConfigs: (configs: Record<BuildingId, RoomNpcConfig>) => void;
  setBillboardConfig: (config: BillboardConfig) => void;
  setActiveBillboardVideo: (video: BillboardVideoItem | null) => void;
}
