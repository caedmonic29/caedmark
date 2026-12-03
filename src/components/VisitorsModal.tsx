import { CalendarDays, Search, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { VisitorDashboardState } from '../services/visitorService';

interface VisitorsModalProps {
  dashboard: VisitorDashboardState;
  onClose: () => void;
}

const OUTFIT_LABELS: Record<string, string> = {
  jacket: 'Field Jacket',
  hoodie: 'Hoodie',
  blazer: 'Smart Blazer',
  skirt: 'Pleated Skirt',
  cardigan: 'Cardigan',
  varsity: 'Varsity Skirt',
};

function formatVisitTime(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function VisitorsModal({ dashboard, onClose }: VisitorsModalProps) {
  const [selectedDateKey, setSelectedDateKey] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const maxDailyCount = useMemo(() => {
    return dashboard.dailyCounts.reduce((max, item) => Math.max(max, item.count), 1);
  }, [dashboard.dailyCounts]);

  const filteredVisitors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dashboard.visitors.filter((v) => {
      if (selectedDateKey !== 'all' && v.dateKey !== selectedDateKey) return false;
      if (q && !v.visitorName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [dashboard.visitors, searchQuery, selectedDateKey]);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Plaza Visitors and Daily Counts"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Plaza Visitors</h2>
              <p className="text-xs text-slate-400">
                Daily visitor counts and guest check-in directory
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close visitors window"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-3 gap-3 border-b border-white/10 bg-slate-950/50 px-5 py-4">
          <div className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-3">
            <span className="text-xs text-slate-400">Visitors Today</span>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-white">
              {dashboard.todayCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-3">
            <span className="text-xs text-slate-400">Total Visits</span>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-sky-300">
              {dashboard.totalVisits}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-3">
            <span className="text-xs text-slate-400">Days Tracked</span>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-200">
              {dashboard.dailyCounts.length}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto px-5 py-5 md:grid-cols-12">
          {/* Left Column: Visitors Per Day */}
          <section className="space-y-3 md:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <CalendarDays className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                Visitors Per Day
              </h3>
              {selectedDateKey !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey('all')}
                  className="text-xs font-medium text-sky-300 hover:text-sky-200"
                >
                  Show all
                </button>
              )}
            </div>

            {dashboard.loading ? (
              <p className="rounded-xl border border-white/10 bg-slate-950/40 px-3.5 py-4 text-xs text-slate-400">
                Loading daily counts...
              </p>
            ) : dashboard.dailyCounts.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-slate-950/40 px-3.5 py-4 text-xs text-slate-400">
                No daily visits recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {dashboard.dailyCounts.map((day) => {
                  const isSelected = selectedDateKey === day.dateKey;
                  const pct = Math.max(8, Math.round((day.count / maxDailyCount) * 100));
                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() =>
                        setSelectedDateKey((prev) => (prev === day.dateKey ? 'all' : day.dateKey))
                      }
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-white/10 bg-slate-950/55 hover:border-white/25 hover:bg-slate-800/75'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{day.label}</span>
                        <span className="font-mono-tabular text-xs font-semibold text-sky-300">
                          {day.count} {day.count === 1 ? 'visitor' : 'visitors'}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-sky-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="mt-1.5 block font-mono-tabular text-[11px] text-slate-400">
                        {day.dateKey}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Visitor List */}
          <section className="flex flex-col space-y-3 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200">
                Visitor List ({filteredVisitors.length})
              </h3>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name..."
                  aria-label="Search visitors by name"
                  className="w-40 rounded-lg border border-white/15 bg-slate-950 py-1.5 pr-2.5 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {dashboard.error && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200">
                {dashboard.error}
              </p>
            )}

            {dashboard.loading ? (
              <p className="rounded-xl border border-white/10 bg-slate-950/40 px-3.5 py-6 text-center text-xs text-slate-400">
                Loading visitor list...
              </p>
            ) : filteredVisitors.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/15 px-3.5 py-6 text-center text-xs text-slate-400">
                {searchQuery.trim()
                  ? 'No visitors match your search.'
                  : 'No visitors recorded for this selection yet.'}
              </p>
            ) : (
              <ul className="divide-y divide-white/8 overflow-hidden rounded-xl border border-white/10 bg-slate-950/55">
                {filteredVisitors.map((visitor) => (
                  <li
                    key={visitor.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {visitor.visitorName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        <span>{visitor.gender === 'female' ? 'Female' : 'Male'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{OUTFIT_LABELS[visitor.outfit] ?? visitor.outfit}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono-tabular text-xs font-medium text-slate-200">
                        {formatShortDate(visitor.dateKey, dashboard.todayDateKey)}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-400">
                        {formatVisitTime(visitor.visitedAtMs)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-slate-950/60 px-5 py-3">
          <span className="text-xs text-slate-400">
            Enter your name in the top bar to appear on the visitor list.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
