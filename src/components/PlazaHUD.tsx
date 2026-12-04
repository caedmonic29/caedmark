import {
  Armchair,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Lock,
  MessageSquare,
  MonitorPlay,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Sun,
  UserRound,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BillboardVideoItem } from '../config/billboardConfig';
import type { CharacterAppearance } from '../config/characterPresets';
import type { RoomNpcConfig } from '../config/roomApps';
import type { AtmospherePreset, BuildingId, CameraPreset, PlazaTelemetry } from '../three/types';
import { NpcDialogueBox } from './NpcDialogueBox';

interface PlazaHUDProps {
  telemetry: PlazaTelemetry;
  cameraPreset: CameraPreset;
  atmosphere: AtmospherePreset;
  autoFollow: boolean;
  audioEnabled: boolean;
  dockCollapsed: boolean;
  activeNpcBuildingId: BuildingId | null;
  roomConfigs: Record<BuildingId, RoomNpcConfig>;
  isAdminMode: boolean;
  characterAppearance: CharacterAppearance;
  characterPickerOpen: boolean;
  todayVisitorCount: number;
  visitorsModalOpen: boolean;
  activeBillboardVideo: BillboardVideoItem | null;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onAtmosphereChange: (preset: AtmospherePreset) => void;
  onToggleAutoFollow: () => void;
  onToggleAudio: () => void;
  onResetCharacter: () => void;
  onTriggerDoor: () => void;
  onTriggerNpcTalk: () => void;
  onTriggerSeat: () => void;
  onTriggerBillboard: () => void;
  onStopBillboardVideo: () => void;
  onCloseNpcDialogue: () => void;
  onToggleMode: () => void;
  onOpenAdminPanel: () => void;
  onToggleCharacterPicker: () => void;
  onChangeGuestName: (name: string) => void;
  onToggleVisitorsModal: () => void;
  onToggleDock: () => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'thirdPerson', label: 'Third-Person' },
  { id: 'overShoulder', label: 'Close' },
  { id: 'promenade', label: 'Promenade' },
];

const ATMOSPHERE_OPTIONS: { id: AtmospherePreset; label: string; swatch: string }[] = [
  { id: 'morning', label: 'Morning', swatch: '#7cc2f7' },
  { id: 'golden', label: 'Golden Hour', swatch: '#f3b06b' },
  { id: 'twilight', label: 'Twilight', swatch: '#506ca8' },
];

const STATE_LABELS: Record<PlazaTelemetry['movementState'], string> = {
  idle: 'Idle',
  walk: 'Walking',
  sprint: 'Sprinting',
  airborne: 'Airborne',
  seated: 'Seated',
};

export function PlazaHUD({
  telemetry,
  cameraPreset,
  atmosphere,
  autoFollow,
  audioEnabled,
  dockCollapsed,
  activeNpcBuildingId,
  roomConfigs,
  isAdminMode,
  characterAppearance,
  characterPickerOpen,
  todayVisitorCount,
  visitorsModalOpen,
  activeBillboardVideo,
  onCameraPresetChange,
  onAtmosphereChange,
  onToggleAutoFollow,
  onToggleAudio,
  onResetCharacter,
  onTriggerDoor,
  onTriggerNpcTalk,
  onTriggerSeat,
  onTriggerBillboard,
  onStopBillboardVideo,
  onCloseNpcDialogue,
  onToggleMode,
  onOpenAdminPanel,
  onToggleCharacterPicker,
  onChangeGuestName,
  onToggleVisitorsModal,
  onToggleDock,
}: PlazaHUDProps) {
  const isIndoors = telemetry.location !== 'plaza';
  const zoneLabel = telemetry.nearLandmark ?? 'Main Promenade';
  const stateLabel = STATE_LABELS[telemetry.movementState];
  const isTalking = activeNpcBuildingId !== null;
  const hideExploreOverlays = isTalking || characterPickerOpen;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Bar: Left Title/Telemetry + Right Guest/Admin Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <header className="pointer-events-auto rounded-xl border border-white/12 bg-slate-900/85 px-4 py-2.5 text-slate-100 shadow-lg">
            <div className="flex items-baseline gap-3">
              <h1 className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
                Caed Plaza
              </h1>
              <span className="text-xs text-slate-300 whitespace-nowrap shrink-0">
                {isIndoors ? `Inside · ${zoneLabel}` : zoneLabel}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span className="text-slate-200">{stateLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {telemetry.speed.toFixed(1)} m/s
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                ({telemetry.x.toFixed(1)}, {telemetry.z.toFixed(1)})
              </span>
            </div>
          </header>

          {!isIndoors && !hideExploreOverlays && activeBillboardVideo && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/30 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 shadow-lg">
              <MonitorPlay className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
              <span className="max-w-[180px] truncate font-medium text-white">
                {activeBillboardVideo.title}
              </span>
              <button
                type="button"
                onClick={onTriggerBillboard}
                className="rounded-md border border-white/15 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-700 hover:text-white"
              >
                Change Video
              </button>
              <button
                type="button"
                onClick={onStopBillboardVideo}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 whitespace-nowrap shrink-0 transition-colors hover:bg-rose-500/35"
              >
                <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                Stop / Back to Welcome Screen
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Guest Name + Character Picker + Guest / Admin Mode Toggle */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <input
            type="text"
            maxLength={24}
            aria-label="Your character name"
            value={characterAppearance.guestName}
            onChange={(e) => onChangeGuestName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.currentTarget.blur();
              }
            }}
            placeholder="Your name..."
            className="w-32 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-xs font-medium text-white shadow-lg placeholder:text-slate-400 focus:border-sky-400 focus:outline-none sm:w-40"
          />

          <button
            type="button"
            onClick={onToggleVisitorsModal}
            title="View visitor list and daily visitor count"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              visitorsModalOpen
                ? 'border-sky-300/60 bg-sky-500 text-slate-950'
                : 'border-white/15 bg-slate-900/90 text-slate-100 hover:border-white/30 hover:bg-slate-800'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Visitors</span>
            <span className="font-mono-tabular text-[11px] font-medium opacity-80">
              · {todayVisitorCount} today
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCharacterPicker}
            title="Choose male or female character and variations"
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
              characterPickerOpen
                ? 'border-sky-300/60 bg-sky-500 text-slate-950'
                : 'border-white/15 bg-slate-900/90 text-slate-100 hover:border-white/30 hover:bg-slate-800'
            }`}
          >
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Character</span>
            <span className="text-[11px] font-medium opacity-75">
              · {characterAppearance.gender === 'male' ? 'Male' : 'Female'}
            </span>
          </button>

          {isAdminMode && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 shadow-lg transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Panel
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMode}
            title={
              isAdminMode
                ? 'Switch back to Guest Mode'
                : 'Enter Admin PIN to switch to Admin Mode'
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 p-1 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 shadow-lg transition-colors hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                !isAdminMode ? 'bg-white text-slate-950 font-semibold' : 'text-slate-400'
              }`}
            >
              Guest
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                isAdminMode
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300'
              }`}
            >
              {isAdminMode ? (
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Lock className="h-3 w-3" aria-hidden="true" />
              )}
              Admin
            </span>
          </button>
        </div>
      </div>

      {/* NPC Talk Prompt (shown near an interior NPC when not already in dialogue) */}
      {!hideExploreOverlays && telemetry.nearbyNpc && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ease-out ${
            dockCollapsed ? 'bottom-16' : 'bottom-40 sm:bottom-36'
          }`}
        >
          <button
            type="button"
            onClick={onTriggerNpcTalk}
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-300/40 bg-slate-900/95 px-4 py-2.5 text-left text-slate-100 shadow-2xl transition-colors hover:border-amber-300/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-amber-300/40 bg-amber-500/20 font-mono text-xs font-semibold text-amber-200">
              E
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium text-white whitespace-nowrap">
                {telemetry.nearbyNpc.promptText}
              </span>
              <span className="text-xs text-slate-300 whitespace-nowrap">
                {telemetry.nearbyNpc.npcName} · {telemetry.nearbyNpc.npcRole}
              </span>
            </span>
            <MessageSquare className="ml-1 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Door Interaction Prompt (shown near building doors & interior exit doors) */}
      {!hideExploreOverlays && !telemetry.nearbyNpc && telemetry.nearbyDoor && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ease-out ${
            dockCollapsed ? 'bottom-16' : 'bottom-40 sm:bottom-36'
          }`}
        >
          <button
            type="button"
            onClick={onTriggerDoor}
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-sky-300/35 bg-slate-900/95 px-4 py-2.5 text-left text-slate-100 shadow-2xl transition-colors hover:border-sky-300/60 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sky-300/40 bg-sky-500/20 font-mono text-xs font-semibold text-sky-200">
              E
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium text-white whitespace-nowrap">
                {telemetry.nearbyDoor.promptText}
              </span>
              <span className="text-xs text-slate-300 whitespace-nowrap">
                {telemetry.nearbyDoor.buildingName}
              </span>
            </span>
            <DoorOpen className="ml-1 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Seated Viewing Controls (shown while sitting on the bench in front of the Jumbotron) */}
      {!hideExploreOverlays && !isIndoors && telemetry.isSeated && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ease-out ${
            dockCollapsed ? 'bottom-16' : 'bottom-40 sm:bottom-36'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-300/35 bg-slate-900/95 p-1.5 text-slate-100 shadow-2xl">
            <button
              type="button"
              onClick={onTriggerSeat}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:border-white/25 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-sky-300/40 bg-sky-500/20 font-mono text-[11px] font-semibold text-sky-200">
                E
              </span>
              <span>Stand Up</span>
            </button>
            <button
              type="button"
              onClick={onTriggerBillboard}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <MonitorPlay className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{activeBillboardVideo ? 'Change Video' : 'Select Video'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Viewing Seat Interaction Prompt (shown near the bench in front of the Jumbotron) */}
      {!hideExploreOverlays &&
        !telemetry.isSeated &&
        !telemetry.nearbyNpc &&
        !telemetry.nearbyDoor &&
        telemetry.nearbySeat && (
          <div
            className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ease-out ${
              dockCollapsed ? 'bottom-16' : 'bottom-40 sm:bottom-36'
            }`}
          >
            <button
              type="button"
              onClick={onTriggerSeat}
              className="pointer-events-auto flex items-center gap-3 rounded-xl border border-emerald-300/40 bg-slate-900/95 px-4 py-2.5 text-left text-slate-100 shadow-2xl transition-colors hover:border-emerald-300/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-emerald-300/40 bg-emerald-500/20 font-mono text-xs font-semibold text-emerald-200">
                E
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-white whitespace-nowrap">
                  {telemetry.nearbySeat.promptText}
                </span>
                <span className="text-xs text-slate-300 whitespace-nowrap">
                  {telemetry.nearbySeat.label}
                </span>
              </span>
              <Armchair className="ml-1 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            </button>
          </div>
        )}

      {/* Billboard Interaction Prompt (shown when standing near the 3D Jumbotron) */}
      {!hideExploreOverlays &&
        !telemetry.isSeated &&
        !telemetry.nearbyNpc &&
        !telemetry.nearbyDoor &&
        !telemetry.nearbySeat &&
        telemetry.nearbyBillboard && (
          <div
            className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-all duration-200 ease-out ${
              dockCollapsed ? 'bottom-16' : 'bottom-40 sm:bottom-36'
            }`}
          >
            <button
              type="button"
              onClick={onTriggerBillboard}
              className="pointer-events-auto flex items-center gap-3 rounded-xl border border-sky-300/40 bg-slate-900/95 px-4 py-2.5 text-left text-slate-100 shadow-2xl transition-colors hover:border-sky-300/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sky-300/40 bg-sky-500/20 font-mono text-xs font-semibold text-sky-200">
                E
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-white whitespace-nowrap">
                  {telemetry.nearbyBillboard.promptText}
                </span>
                <span className="text-xs text-slate-300 whitespace-nowrap">
                  {telemetry.nearbyBillboard.title}
                </span>
              </span>
              <MonitorPlay className="ml-1 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            </button>
          </div>
        )}

      {/* RPG-Style NPC Dialogue Box */}
      {activeNpcBuildingId && (
        <NpcDialogueBox
          buildingId={activeNpcBuildingId}
          config={roomConfigs[activeNpcBuildingId]}
          onClose={onCloseNpcDialogue}
        />
      )}

      {/* Unified Collapsible Bottom Control Dock (hidden cleanly during NPC dialogue or character preview) */}
      {!hideExploreOverlays && (
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-20 flex w-[min(940px,94vw)] -translate-x-1/2 flex-col items-center">
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/88 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-md transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          aria-expanded={!dockCollapsed}
          aria-label={dockCollapsed ? 'Show Controls' : 'Hide Controls'}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Panel */}
        <section
          aria-label="Plaza controls"
          className={`pointer-events-auto w-full rounded-2xl border border-white/12 bg-slate-900/90 px-4 py-3 text-slate-100 shadow-2xl transition-all duration-200 ease-out ${
            dockCollapsed
              ? 'pointer-events-none translate-y-6 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
          style={{ willChange: 'transform, opacity' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Camera View Presets */}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
                <Camera className="h-3.5 w-3.5" />
                View
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-950/60 p-1">
                {CAMERA_OPTIONS.map((opt) => {
                  const active = cameraPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onCameraPresetChange(opt.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        active
                          ? 'bg-sky-500 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atmosphere / Time of Day Presets */}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
                <Sun className="h-3.5 w-3.5" />
                Light
              </span>
              <div
                className={`flex items-center gap-1 rounded-lg bg-slate-950/60 p-1 transition-opacity ${
                  isIndoors ? 'opacity-45' : 'opacity-100'
                }`}
                title={isIndoors ? 'Lighting presets apply outdoors in Caed Plaza' : undefined}
              >
                {ATMOSPHERE_OPTIONS.map((opt) => {
                  const active = atmosphere === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isIndoors}
                      onClick={() => onAtmosphereChange(opt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        active
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      } ${isIndoors ? 'cursor-not-allowed' : ''}`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-sm border border-black/15"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Utility Actions: Auto-Follow, Audio, Reset */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAutoFollow}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  autoFollow
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-slate-950/50 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title="Automatically steer camera behind character while walking"
              >
                <Compass className="h-3.5 w-3.5" />
                Follow Cam
              </button>

              <button
                type="button"
                onClick={onToggleAudio}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  audioEnabled
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-slate-950/50 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                aria-label={audioEnabled ? 'Mute sound' : 'Enable sound'}
              >
                {audioEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                Sound
              </button>

              <button
                type="button"
                onClick={onResetCharacter}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/50 px-2.5 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
                title={isIndoors ? 'Return outside to Caed Plaza (R)' : 'Reset character position (R)'}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isIndoors ? 'To Plaza' : 'Reset'}
              </button>
            </div>
          </div>

          {/* Concise Control Legend */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-[11px] text-slate-400">
            <span>WASD / Arrows to move</span>
            <span aria-hidden="true">·</span>
            <span>Click floor, doors, or NPCs</span>
            <span aria-hidden="true">·</span>
            <span>E interact</span>
            <span aria-hidden="true">·</span>
            <span>Shift sprint</span>
            <span aria-hidden="true">·</span>
            <span>Space jump</span>
            <span aria-hidden="true">·</span>
            <span>Drag orbit · Scroll zoom</span>
            <span aria-hidden="true">·</span>
            <span>H hide controls</span>
          </div>
        </section>
      </div>
      )}
    </div>
  );
}
