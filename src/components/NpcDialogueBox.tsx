import { Calculator, ExternalLink, Gamepad2, GraduationCap, X } from 'lucide-react';
import type { RoomNpcConfig } from '../config/roomApps';
import type { BuildingId } from '../three/types';

interface NpcDialogueBoxProps {
  buildingId: BuildingId;
  config: RoomNpcConfig;
  onClose: () => void;
}

export function NpcDialogueBox({ buildingId, config: cfg, onClose }: NpcDialogueBoxProps) {
  const Icon =
    buildingId === 'school'
      ? GraduationCap
      : buildingId === 'clm2'
        ? Calculator
        : Gamepad2;

  const handleOpenApp = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section
      role="dialog"
      aria-label={`${cfg.npcName} dialogue`}
      className="pointer-events-auto fixed bottom-5 left-1/2 z-30 w-[min(920px,94vw)] -translate-x-1/2 rounded-2xl border border-white/15 bg-slate-950/96 p-4 text-slate-100 shadow-2xl sm:p-5"
    >
      {/* RPG Speaker Header & Close / Goodbye */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900"
            style={{ borderColor: `${cfg.accentHex}66`, color: cfg.accentHex }}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-semibold text-white">{cfg.npcName}</h2>
              <span className="text-xs font-medium text-slate-300">{cfg.npcRole}</span>
            </div>
            <p className="text-xs text-slate-400">{cfg.roomTitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Close / Goodbye
        </button>
      </div>

      {/* Room-Specific Welcome Dialogue */}
      <p className="mt-3 text-sm leading-relaxed text-slate-200">{cfg.greeting}</p>

      {/* Clickable App Grid */}
      {cfg.apps.length === 0 ? (
        <p className="mt-3.5 rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-3 text-xs text-slate-400">
          No apps are listed in this room yet.
        </p>
      ) : (
        <div
          className={`mt-3.5 grid grid-cols-1 gap-3 ${
            cfg.apps.length === 1
              ? 'max-w-md'
              : cfg.apps.length === 2
                ? 'sm:grid-cols-2'
                : 'sm:grid-cols-3'
          }`}
        >
          {cfg.apps.map((app, index) => (
            <button
              key={`${app.url}-${index}`}
              type="button"
              onClick={() => handleOpenApp(app.url)}
              className="group flex flex-col justify-between rounded-xl border border-white/12 bg-slate-900/90 p-3.5 text-left transition-colors hover:border-sky-300/45 hover:bg-slate-800/95 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-white group-hover:text-sky-200">
                    {app.title}
                  </span>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-sky-300"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {app.description}
                </p>
              </div>
              <span className="mt-3 block truncate font-mono text-[11px] text-slate-400 group-hover:text-sky-300/90">
                {app.url}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
