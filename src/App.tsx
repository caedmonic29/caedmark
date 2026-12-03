import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AdminPinModal } from './components/AdminPinModal';
import { PlazaHUD } from './components/PlazaHUD';
import { loadRoomConfigs, saveRoomConfigs, type RoomNpcConfig } from './config/roomApps';
import { mountPlazaEngine } from './three/plazaEngine';
import type {
  AtmospherePreset,
  BuildingId,
  CameraPreset,
  PlazaControllerHandle,
  PlazaTelemetry,
} from './three/types';

const INITIAL_TELEMETRY: PlazaTelemetry = {
  x: 0,
  z: 15.5,
  speed: 0,
  movementState: 'idle',
  navMode: 'keyboard',
  nearLandmark: null,
  location: 'plaza',
  nearbyDoor: null,
  nearbyNpc: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<(PlazaControllerHandle & { dispose: () => void }) | null>(null);

  const [telemetry, setTelemetry] = useState<PlazaTelemetry>(INITIAL_TELEMETRY);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('thirdPerson');
  const [atmosphere, setAtmosphere] = useState<AtmospherePreset>('morning');
  const [autoFollow, setAutoFollow] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [transitionFading, setTransitionFading] = useState(false);
  const [activeNpcBuildingId, setActiveNpcBuildingId] = useState<BuildingId | null>(null);
  const [roomConfigs, setRoomConfigs] = useState<Record<BuildingId, RoomNpcConfig>>(() =>
    loadRoomConfigs(),
  );
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Mount WebGL scene once inside dedicated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = mountPlazaEngine({
      container,
      onTelemetry: (next) => {
        setTelemetry(next);
        if (next.location === 'plaza') {
          setActiveNpcBuildingId(null);
        }
      },
      onContextLost: (lost) => setContextLost(lost),
      onTransitionFade: (fading) => setTransitionFading(fading),
      onNpcTalk: (buildingId) => {
        setActiveNpcBuildingId(buildingId);
      },
    });
    engineRef.current = engine;
    engine.syncRoomConfigs(roomConfigs);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist edits automatically to localStorage & update 3D NPC name plates immediately
  useEffect(() => {
    saveRoomConfigs(roomConfigs);
    engineRef.current?.syncRoomConfigs(roomConfigs);
  }, [roomConfigs]);

  // Pause 3D walking/click-to-move whenever dialogue, PIN prompt, or Admin Panel is open
  const isUiModalBlocking = activeNpcBuildingId !== null || pinModalOpen || adminPanelOpen;
  useEffect(() => {
    engineRef.current?.setDialogueOpen(isUiModalBlocking);
  }, [isUiModalBlocking]);

  const handleCloseNpcDialogue = useCallback(() => {
    setActiveNpcBuildingId(null);
  }, []);

  // Keyboard shortcuts: H to toggle bottom dock, Escape to close open dialogue/modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (pinModalOpen) {
          setPinModalOpen(false);
          return;
        }
        if (adminPanelOpen) {
          setAdminPanelOpen(false);
          return;
        }
        if (activeNpcBuildingId !== null) {
          handleCloseNpcDialogue();
          return;
        }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH' && !isUiModalBlocking) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeNpcBuildingId, adminPanelOpen, handleCloseNpcDialogue, isUiModalBlocking, pinModalOpen]);

  const handleCameraPresetChange = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleAtmosphereChange = useCallback((preset: AtmospherePreset) => {
    setAtmosphere(preset);
    engineRef.current?.setAtmosphere(preset);
  }, []);

  const handleToggleAutoFollow = useCallback(() => {
    setAutoFollow((prev) => {
      const next = !prev;
      engineRef.current?.setAutoFollow(next);
      return next;
    });
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setAudioEnabled(next);
      return next;
    });
  }, []);

  const handleResetCharacter = useCallback(() => {
    engineRef.current?.resetCharacter();
  }, []);

  const handleTriggerDoor = useCallback(() => {
    engineRef.current?.triggerDoor();
  }, []);

  const handleTriggerNpcTalk = useCallback(() => {
    engineRef.current?.triggerNpcTalk();
  }, []);

  const handleToggleMode = useCallback(() => {
    if (isAdminMode) {
      setIsAdminMode(false);
      setAdminPanelOpen(false);
    } else {
      setPinModalOpen(true);
    }
  }, [isAdminMode]);

  const handleUnlockAdmin = useCallback(() => {
    setPinModalOpen(false);
    setIsAdminMode(true);
    setAdminPanelOpen(true);
  }, []);

  const handleOpenAdminPanel = useCallback(() => {
    if (isAdminMode) {
      setAdminPanelOpen(true);
    }
  }, [isAdminMode]);

  const handleToggleDock = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const defaultAdminBuilding: BuildingId =
    telemetry.location !== 'plaza' ? telemetry.location : 'school';

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#dbe8f4]">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 h-full w-full"
        aria-label="Interactive 3D Caed Plaza viewport"
      />

      {/* Sibling DOM HUD Overlay */}
      <PlazaHUD
        telemetry={telemetry}
        cameraPreset={cameraPreset}
        atmosphere={atmosphere}
        autoFollow={autoFollow}
        audioEnabled={audioEnabled}
        dockCollapsed={dockCollapsed}
        activeNpcBuildingId={activeNpcBuildingId}
        roomConfigs={roomConfigs}
        isAdminMode={isAdminMode}
        onCameraPresetChange={handleCameraPresetChange}
        onAtmosphereChange={handleAtmosphereChange}
        onToggleAutoFollow={handleToggleAutoFollow}
        onToggleAudio={handleToggleAudio}
        onResetCharacter={handleResetCharacter}
        onTriggerDoor={handleTriggerDoor}
        onTriggerNpcTalk={handleTriggerNpcTalk}
        onCloseNpcDialogue={handleCloseNpcDialogue}
        onToggleMode={handleToggleMode}
        onOpenAdminPanel={handleOpenAdminPanel}
        onToggleDock={handleToggleDock}
      />

      {/* PIN Prompt Modal for Admin Unlock */}
      {pinModalOpen && (
        <AdminPinModal
          onUnlock={handleUnlockAdmin}
          onClose={() => setPinModalOpen(false)}
        />
      )}

      {/* Visual Admin Panel Editor */}
      {isAdminMode && adminPanelOpen && (
        <AdminPanelModal
          configs={roomConfigs}
          initialBuildingId={defaultAdminBuilding}
          onChangeConfigs={setRoomConfigs}
          onClose={() => setAdminPanelOpen(false)}
        />
      )}

      {/* Smooth Room Entry / Exit Fade Curtain */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[25] bg-slate-950 transition-opacity duration-200 ease-in-out ${
          transitionFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* WebGL Context Lost Recovery Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-lg font-semibold">Graphics Context Interrupted</h2>
            <p className="mt-2 text-sm text-slate-300">
              Your browser paused the 3D viewport. Reload the page to restore the plaza.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400"
            >
              Reload Plaza
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
