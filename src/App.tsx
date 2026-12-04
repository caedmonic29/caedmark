import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanelModal, type BillboardSyncStatus } from './components/AdminPanelModal';
import { AdminPinModal } from './components/AdminPinModal';
import { BillboardVideoModal } from './components/BillboardVideoModal';
import { CharacterPickerModal } from './components/CharacterPickerModal';
import { PlazaHUD } from './components/PlazaHUD';
import { VisitorsModal } from './components/VisitorsModal';
import {
  DEFAULT_BILLBOARD_CONFIG,
  loadBillboardConfigCache,
  saveBillboardConfigCache,
  type BillboardConfig,
  type BillboardVideoItem,
} from './config/billboardConfig';
import {
  loadCharacterAppearance,
  saveCharacterAppearance,
  type CharacterAppearance,
} from './config/characterPresets';
import { loadRoomConfigs, saveRoomConfigs, type RoomNpcConfig } from './config/roomApps';
import {
  saveBillboardConfigToFirestore,
  signInAdminWithGoogle,
  signOutAdminGoogle,
  subscribeToAdminAuth,
  subscribeToBillboardConfig,
  type AdminAuthState,
} from './services/billboardService';
import {
  getTodayDateKey,
  recordVisitorCheckIn,
  subscribeToVisitors,
  type VisitorDashboardState,
} from './services/visitorService';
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
  isSeated: false,
  nearbyDoor: null,
  nearbyNpc: null,
  nearbySeat: null,
  nearbyBillboard: null,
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
  const [characterAppearance, setCharacterAppearance] = useState<CharacterAppearance>(() =>
    loadCharacterAppearance(),
  );
  const [characterPickerOpen, setCharacterPickerOpen] = useState(false);
  const [visitorsModalOpen, setVisitorsModalOpen] = useState(false);
  const [visitorDashboard, setVisitorDashboard] = useState<VisitorDashboardState>(() => ({
    todayDateKey: getTodayDateKey(),
    todayCount: 0,
    totalVisits: 0,
    dailyCounts: [],
    visitors: [],
    loading: true,
    error: null,
  }));
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [billboardConfig, setBillboardConfig] = useState<BillboardConfig>(
    () => loadBillboardConfigCache() ?? DEFAULT_BILLBOARD_CONFIG,
  );
  const [activeBillboardVideo, setActiveBillboardVideo] = useState<BillboardVideoItem | null>(
    null,
  );
  const [billboardModalOpen, setBillboardModalOpen] = useState(false);
  const [adminAuth, setAdminAuth] = useState<AdminAuthState>({
    uid: null,
    email: null,
    emailVerified: false,
    isVerifiedAdmin: false,
  });
  const [billboardSaving, setBillboardSaving] = useState(false);
  const [billboardSyncError, setBillboardSyncError] = useState<string | null>(null);
  const [billboardLastSavedAt, setBillboardLastSavedAt] = useState<number | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const billboardDirtyRef = useRef(false);

  // Mount WebGL + CSS3D scene once inside dedicated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = mountPlazaEngine({
      container,
      initialAppearance: characterAppearance,
      onTelemetry: (next) => {
        setTelemetry(next);
        if (next.location === 'plaza') {
          setActiveNpcBuildingId(null);
        }
      },
      onContextLost: (lost) => setContextLost(lost),
      onTransitionFade: (fading) => setTransitionFading(fading),
      onNpcTalk: (buildingId) => {
        setCharacterPickerOpen(false);
        setVisitorsModalOpen(false);
        setBillboardModalOpen(false);
        setActiveNpcBuildingId(buildingId);
      },
      onBillboardInteract: () => {
        setCharacterPickerOpen(false);
        setVisitorsModalOpen(false);
        setActiveNpcBuildingId(null);
        setBillboardModalOpen(true);
      },
    });
    engineRef.current = engine;
    engine.syncRoomConfigs(roomConfigs);
    engine.setBillboardConfig(billboardConfig);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to real-time Firestore visitor list & daily counts
  useEffect(() => {
    const unsubscribe = subscribeToVisitors((nextState) => {
      setVisitorDashboard(nextState);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to Firebase Auth & real-time Firestore Plaza Billboard config
  useEffect(() => {
    const unsubAuth = subscribeToAdminAuth((state) => {
      setAdminAuth(state);
    });
    const unsubBillboard = subscribeToBillboardConfig((nextConfig) => {
      setBillboardConfig(nextConfig);
      engineRef.current?.setBillboardConfig(nextConfig);
    });
    return () => {
      unsubAuth();
      unsubBillboard();
    };
  }, []);

  // Sync billboard config to 3D screen & save automatically to Firestore when edited by verified Admin
  useEffect(() => {
    saveBillboardConfigCache(billboardConfig);
    engineRef.current?.setBillboardConfig(billboardConfig);

    if (!billboardDirtyRef.current || !adminAuth.isVerifiedAdmin) {
      return;
    }

    const timer = window.setTimeout(() => {
      setBillboardSaving(true);
      setBillboardSyncError(null);
      saveBillboardConfigToFirestore(billboardConfig)
        .then(() => {
          billboardDirtyRef.current = false;
          setBillboardLastSavedAt(Date.now());
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : '';
          if (msg === 'ADMIN_GOOGLE_AUTH_REQUIRED') {
            setBillboardSyncError('Sign in with your admin Google account to publish.');
          } else {
            setBillboardSyncError('Could not save billboard config to Firestore.');
          }
        })
        .finally(() => {
          setBillboardSaving(false);
        });
    }, 550);

    return () => window.clearTimeout(timer);
  }, [billboardConfig, adminAuth.isVerifiedAdmin]);

  // Keep active playing video synchronized with engine (or stop if admin removes it)
  useEffect(() => {
    if (
      activeBillboardVideo &&
      !billboardConfig.videos.some((v) => v.id === activeBillboardVideo.id)
    ) {
      setActiveBillboardVideo(null);
      engineRef.current?.setActiveBillboardVideo(null);
    } else {
      engineRef.current?.setActiveBillboardVideo(activeBillboardVideo);
    }
  }, [activeBillboardVideo, billboardConfig.videos]);

  // Debounced visitor check-in to Firestore when arriving or updating guest name / character look
  useEffect(() => {
    const timer = window.setTimeout(() => {
      recordVisitorCheckIn(characterAppearance).catch(() => {
        // Structured error already logged by handleFirestoreError
      });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [characterAppearance]);

  // Persist edits automatically to localStorage & update 3D NPC name plates immediately
  useEffect(() => {
    saveRoomConfigs(roomConfigs);
    engineRef.current?.syncRoomConfigs(roomConfigs);
  }, [roomConfigs]);

  // Persist guest character choice automatically & apply immediately to 3D avatar
  useEffect(() => {
    saveCharacterAppearance(characterAppearance);
    engineRef.current?.setCharacterAppearance(characterAppearance);
  }, [characterAppearance]);

  // Smoothly frame 3/4 front view of player character when customizing look
  useEffect(() => {
    engineRef.current?.setCharacterPreview(characterPickerOpen);
  }, [characterPickerOpen]);

  // Pause 3D walking/click-to-move whenever dialogue, video selector, PIN prompt, Admin Panel, or Visitors modal is open
  const isUiModalBlocking =
    activeNpcBuildingId !== null ||
    billboardModalOpen ||
    pinModalOpen ||
    adminPanelOpen ||
    visitorsModalOpen;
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
        if (billboardModalOpen) {
          setBillboardModalOpen(false);
          return;
        }
        if (visitorsModalOpen) {
          setVisitorsModalOpen(false);
          return;
        }
        if (characterPickerOpen) {
          setCharacterPickerOpen(false);
          return;
        }
        if (activeNpcBuildingId !== null) {
          handleCloseNpcDialogue();
          return;
        }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH' && !isUiModalBlocking && !characterPickerOpen) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeNpcBuildingId,
    adminPanelOpen,
    billboardModalOpen,
    characterPickerOpen,
    handleCloseNpcDialogue,
    isUiModalBlocking,
    pinModalOpen,
    visitorsModalOpen,
  ]);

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

  const handleTriggerSeat = useCallback(() => {
    engineRef.current?.triggerSeat();
  }, []);

  const handleTriggerBillboard = useCallback(() => {
    setCharacterPickerOpen(false);
    setVisitorsModalOpen(false);
    setActiveNpcBuildingId(null);
    setBillboardModalOpen(true);
  }, []);

  const handleSelectBillboardVideo = useCallback((video: BillboardVideoItem) => {
    setActiveBillboardVideo(video);
    setBillboardModalOpen(false);
  }, []);

  const handleStopBillboardVideo = useCallback(() => {
    setActiveBillboardVideo(null);
    setBillboardModalOpen(false);
  }, []);

  const handleChangeBillboardConfig = useCallback((next: BillboardConfig) => {
    billboardDirtyRef.current = true;
    setBillboardConfig(next);
  }, []);

  const handleSignInAdminGoogle = useCallback(() => {
    setBillboardSyncError(null);
    signInAdminWithGoogle()
      .then((state) => {
        setAdminAuth(state);
        if (state.isVerifiedAdmin) {
          billboardDirtyRef.current = true;
        }
      })
      .catch(() => {
        setBillboardSyncError('Google sign-in was cancelled or blocked.');
      });
  }, []);

  const handleSignOutAdminGoogle = useCallback(() => {
    void signOutAdminGoogle();
  }, []);

  const handleToggleMode = useCallback(() => {
    if (isAdminMode) {
      setIsAdminMode(false);
      setAdminPanelOpen(false);
    } else {
      setCharacterPickerOpen(false);
      setVisitorsModalOpen(false);
      setBillboardModalOpen(false);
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
      setCharacterPickerOpen(false);
      setVisitorsModalOpen(false);
      setBillboardModalOpen(false);
      setAdminPanelOpen(true);
    }
  }, [isAdminMode]);

  const handleToggleCharacterPicker = useCallback(() => {
    setActiveNpcBuildingId(null);
    setAdminPanelOpen(false);
    setPinModalOpen(false);
    setVisitorsModalOpen(false);
    setBillboardModalOpen(false);
    setCharacterPickerOpen((prev) => !prev);
  }, []);

  const handleToggleVisitorsModal = useCallback(() => {
    setActiveNpcBuildingId(null);
    setAdminPanelOpen(false);
    setPinModalOpen(false);
    setCharacterPickerOpen(false);
    setBillboardModalOpen(false);
    setVisitorsModalOpen((prev) => !prev);
  }, []);

  const handleChangeGuestName = useCallback((guestName: string) => {
    setCharacterAppearance((prev) => ({ ...prev, guestName }));
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const billboardSyncStatus: BillboardSyncStatus = {
    auth: adminAuth,
    saving: billboardSaving,
    error: billboardSyncError,
    lastSavedAt: billboardLastSavedAt,
  };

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
        characterAppearance={characterAppearance}
        characterPickerOpen={characterPickerOpen}
        todayVisitorCount={visitorDashboard.todayCount}
        visitorsModalOpen={visitorsModalOpen}
        activeBillboardVideo={activeBillboardVideo}
        onCameraPresetChange={handleCameraPresetChange}
        onAtmosphereChange={handleAtmosphereChange}
        onToggleAutoFollow={handleToggleAutoFollow}
        onToggleAudio={handleToggleAudio}
        onResetCharacter={handleResetCharacter}
        onTriggerDoor={handleTriggerDoor}
        onTriggerNpcTalk={handleTriggerNpcTalk}
        onTriggerSeat={handleTriggerSeat}
        onTriggerBillboard={handleTriggerBillboard}
        onStopBillboardVideo={handleStopBillboardVideo}
        onCloseNpcDialogue={handleCloseNpcDialogue}
        onToggleMode={handleToggleMode}
        onOpenAdminPanel={handleOpenAdminPanel}
        onToggleCharacterPicker={handleToggleCharacterPicker}
        onChangeGuestName={handleChangeGuestName}
        onToggleVisitorsModal={handleToggleVisitorsModal}
        onToggleDock={handleToggleDock}
      />

      {/* Interactive Plaza Jumbotron Video Selector */}
      {billboardModalOpen && (
        <BillboardVideoModal
          config={billboardConfig}
          activeVideo={activeBillboardVideo}
          onSelectVideo={handleSelectBillboardVideo}
          onStopVideo={handleStopBillboardVideo}
          onClose={() => setBillboardModalOpen(false)}
        />
      )}

      {/* Guest Character & Variation Picker */}
      {characterPickerOpen && (
        <CharacterPickerModal
          appearance={characterAppearance}
          onChangeAppearance={setCharacterAppearance}
          onClose={() => setCharacterPickerOpen(false)}
        />
      )}

      {/* Visitor List & Daily Visitor Counts */}
      {visitorsModalOpen && (
        <VisitorsModal
          dashboard={visitorDashboard}
          onClose={() => setVisitorsModalOpen(false)}
        />
      )}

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
          billboardConfig={billboardConfig}
          billboardSync={billboardSyncStatus}
          onChangeConfigs={setRoomConfigs}
          onChangeBillboardConfig={handleChangeBillboardConfig}
          onSignInAdminGoogle={handleSignInAdminGoogle}
          onSignOutAdminGoogle={handleSignOutAdminGoogle}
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
