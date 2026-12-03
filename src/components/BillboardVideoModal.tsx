import { MonitorPlay, Play, Square, Tv, X } from 'lucide-react';
import { useState } from 'react';
import {
  getYouTubeThumbnailUrl,
  type BillboardConfig,
  type BillboardVideoItem,
} from '../config/billboardConfig';

interface BillboardVideoModalProps {
  config: BillboardConfig;
  activeVideo: BillboardVideoItem | null;
  onSelectVideo: (video: BillboardVideoItem) => void;
  onStopVideo: () => void;
  onClose: () => void;
}

function VideoThumbnail({
  youtubeId,
  title,
}: {
  youtubeId: string;
  title: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 text-sky-300">
        <Tv className="h-8 w-8 opacity-85" aria-hidden="true" />
        <span className="mt-1.5 font-mono text-[11px] text-slate-400">{youtubeId}</span>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-slate-950">
      <img
        src={getYouTubeThumbnailUrl(youtubeId)}
        alt={title}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
      <div className="pointer-events-none absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/95 text-slate-950 shadow-md">
        <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
      </div>
    </div>
  );
}

export function BillboardVideoModal({
  config,
  activeVideo,
  onSelectVideo,
  onStopVideo,
  onClose,
}: BillboardVideoModalProps) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Plaza Jumbotron Video Selector"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MonitorPlay className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-white">Plaza Jumbotron</h2>
            </div>
            <p className="mt-1 text-xs text-slate-300">{config.welcomeMessage}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video selector"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Active Playback Bar */}
        {activeVideo && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/20 bg-sky-950/45 px-5 py-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-300">
                Currently Playing on 3D Screen
              </div>
              <div className="truncate text-sm font-medium text-white">
                {activeVideo.title}
              </div>
            </div>
            <button
              type="button"
              onClick={onStopVideo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 whitespace-nowrap shrink-0 transition-colors hover:bg-rose-500/35"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Stop / Back to Welcome Screen
            </button>
          </div>
        )}

        {/* Video List */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {config.videos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center">
              <p className="text-sm font-medium text-slate-200">
                No videos are listed on the Plaza Jumbotron right now.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                An admin can add YouTube links from the Admin Panel &rarr; Plaza Billboard tab.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {config.videos.map((video) => {
                const isPlaying = activeVideo?.id === video.id;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => onSelectVideo(video)}
                    className={`group flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                      isPlaying
                        ? 'border-sky-400 bg-sky-500/15 shadow-md'
                        : 'border-white/10 bg-slate-950/60 hover:border-sky-400/50 hover:bg-slate-800/75'
                    }`}
                  >
                    <VideoThumbnail youtubeId={video.youtubeId} title={video.title} />
                    <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2">
                      <div>
                        <h3 className="line-clamp-2 text-sm font-semibold text-white">
                          {video.title}
                        </h3>
                        {video.description && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                            {video.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between border-t border-white/8 pt-2 text-xs font-medium">
                        <span className={isPlaying ? 'text-sky-300' : 'text-sky-400'}>
                          {isPlaying ? 'Playing on Jumbotron' : 'Watch on 3D Screen'}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {video.youtubeId}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/60 px-5 py-3">
          {activeVideo ? (
            <button
              type="button"
              onClick={onStopVideo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Stop / Back to Welcome Screen
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              Select any video above to stream inside the 3D billboard.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
