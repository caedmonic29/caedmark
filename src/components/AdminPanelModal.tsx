import {
  Calculator,
  Check,
  Copy,
  Gamepad2,
  GraduationCap,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  formatRoomConfigsExport,
  type RoomAppItem,
  type RoomNpcConfig,
} from '../config/roomApps';
import type { BuildingId } from '../three/types';

interface AdminPanelModalProps {
  configs: Record<BuildingId, RoomNpcConfig>;
  initialBuildingId: BuildingId;
  onChangeConfigs: (next: Record<BuildingId, RoomNpcConfig>) => void;
  onClose: () => void;
}

const BUILDING_TABS: { id: BuildingId; label: string }[] = [
  { id: 'school', label: 'School' },
  { id: 'clm2', label: '(CLM)² Math Center' },
  { id: 'gameCenter', label: 'Game Center' },
];

export function AdminPanelModal({
  configs,
  initialBuildingId,
  onChangeConfigs,
  onClose,
}: AdminPanelModalProps) {
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingId>(initialBuildingId);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [addError, setAddError] = useState('');
  const [copied, setCopied] = useState(false);

  const activeCfg = configs[selectedBuilding];

  const updateCurrentBuilding = (updater: (prev: RoomNpcConfig) => RoomNpcConfig) => {
    onChangeConfigs({
      ...configs,
      [selectedBuilding]: updater(activeCfg),
    });
  };

  const handleUpdateApp = (index: number, patch: Partial<RoomAppItem>) => {
    updateCurrentBuilding((prev) => ({
      ...prev,
      apps: prev.apps.map((app, i) => (i === index ? { ...app, ...patch } : app)),
    }));
  };

  const handleDeleteApp = (index: number) => {
    updateCurrentBuilding((prev) => ({
      ...prev,
      apps: prev.apps.filter((_, i) => i !== index),
    }));
  };

  const handleAddApp = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const description = newDesc.trim();
    const rawUrl = newUrl.trim();

    if (!title || !rawUrl) {
      setAddError('Please provide at least an app title and URL.');
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    updateCurrentBuilding((prev) => ({
      ...prev,
      apps: [
        ...prev.apps,
        {
          title,
          description: description || 'Custom web application linked from Caed Plaza.',
          url: normalizedUrl,
        },
      ],
    }));

    setNewTitle('');
    setNewDesc('');
    setNewUrl('');
    setAddError('');
  };

  const handleExportCode = async () => {
    const code = formatRoomConfigsExport(configs);
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Panel"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Caed Plaza Admin Panel</h2>
            <p className="text-xs text-slate-400">
              Edits save automatically to your browser and update 3D NPCs immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Panel"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Building Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 bg-slate-950/50 px-5 py-3">
          {BUILDING_TABS.map((tab) => {
            const active = selectedBuilding === tab.id;
            const TabIcon =
              tab.id === 'school'
                ? GraduationCap
                : tab.id === 'clm2'
                  ? Calculator
                  : Gamepad2;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedBuilding(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <TabIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Form Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* NPC Name & Welcome Message */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-slate-950/45 p-4">
            <h3 className="text-sm font-semibold text-white">NPC Identity & Greeting</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">NPC Name (3D Floating Label)</span>
                <input
                  type="text"
                  value={activeCfg.npcName}
                  onChange={(e) =>
                    updateCurrentBuilding((prev) => ({ ...prev, npcName: e.target.value }))
                  }
                  placeholder="NPC Name"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>

              <div className="block">
                <span className="text-xs font-medium text-slate-300">Building</span>
                <div className="mt-1.5 rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-300">
                  {activeCfg.roomTitle}
                </div>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Welcome Message</span>
              <textarea
                rows={2}
                value={activeCfg.greeting}
                onChange={(e) =>
                  updateCurrentBuilding((prev) => ({ ...prev, greeting: e.target.value }))
                }
                placeholder="Enter NPC welcome greeting..."
                className="mt-1.5 w-full resize-none rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </label>
          </section>

          {/* Existing Apps Editor */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Apps ({activeCfg.apps.length})
              </h3>
              <span className="text-xs text-slate-400">
                Edit inline or delete any app
              </span>
            </div>

            {activeCfg.apps.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">
                No apps configured for this building yet. Add one below.
              </p>
            ) : (
              <div className="space-y-3">
                {activeCfg.apps.map((app, index) => (
                  <div
                    key={`${selectedBuilding}-${index}`}
                    className="rounded-xl border border-white/10 bg-slate-950/55 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label className="block">
                          <span className="text-[11px] font-medium text-slate-400">Title</span>
                          <input
                            type="text"
                            value={app.title}
                            onChange={(e) => handleUpdateApp(index, { title: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-white/12 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-medium text-slate-400">URL</span>
                          <input
                            type="url"
                            value={app.url}
                            onChange={(e) => handleUpdateApp(index, { url: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-white/12 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-sky-200 focus:border-sky-400 focus:outline-none"
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="text-[11px] font-medium text-slate-400">
                            Short Description
                          </span>
                          <input
                            type="text"
                            value={app.description}
                            onChange={(e) =>
                              handleUpdateApp(index, { description: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-white/12 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteApp(index)}
                        aria-label={`Delete ${app.title}`}
                        title="Delete app"
                        className="mt-5 rounded-lg border border-rose-400/25 bg-rose-500/10 p-2 text-rose-300 transition-colors hover:bg-rose-500/25 hover:text-rose-200"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Add New App Form */}
          <form
            onSubmit={handleAddApp}
            className="space-y-3 rounded-xl border border-sky-400/25 bg-slate-950/60 p-4"
          >
            <h3 className="text-sm font-semibold text-white">Add New App</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-300">App Title</span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    if (addError) setAddError('');
                  }}
                  placeholder="e.g. Fraction Quest"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-slate-300">URL</span>
                <input
                  type="text"
                  value={newUrl}
                  onChange={(e) => {
                    setNewUrl(e.target.value);
                    if (addError) setAddError('');
                  }}
                  placeholder="https://your-app.vercel.app/"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 font-mono text-xs text-sky-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[11px] font-medium text-slate-300">Short Description</span>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Brief one-sentence description shown in the dialogue card"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </label>
            </div>
            {addError && <p className="text-xs font-medium text-rose-400">{addError}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add App
              </button>
            </div>
          </form>
        </div>

        {/* Footer with Export Config Code */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/60 px-5 py-3.5">
          <button
            type="button"
            onClick={handleExportCode}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              copied
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Config Code!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Export Config Code
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
