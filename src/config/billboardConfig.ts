export interface BillboardVideoItem {
  id: string;
  title: string;
  description: string;
  youtubeId: string;
}

export interface BillboardConfig {
  welcomeMessage: string;
  videos: BillboardVideoItem[];
}

const BILLBOARD_STORAGE_KEY = 'caed-plaza-billboard-config-v1';

export const DEFAULT_BILLBOARD_CONFIG: BillboardConfig = {
  welcomeMessage: 'Welcome to Caed Plaza! Click this screen to select a video to watch.',
  videos: [
    {
      id: 'vid-calculus-essence',
      title: 'Essence of Calculus — Visual Intro',
      description:
        'Explore the big geometric ideas behind calculus with clear, step-by-step animations.',
      youtubeId: 'WUvTyaaNkzM',
    },
    {
      id: 'vid-neural-networks',
      title: 'But What Is a Neural Network?',
      description:
        'A visual introduction to how layered mathematical functions recognize patterns.',
      youtubeId: 'aircAruvnKk',
    },
    {
      id: 'vid-collatz-math',
      title: 'The Simplest Math Problem No One Can Solve',
      description:
        'Discover the Collatz conjecture and the surprising structure hidden inside simple numbers.',
      youtubeId: '094y1Z2wpJg',
    },
  ],
};

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{6,20}$/;

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed) && !trimmed.includes('.')) {
    return trimmed;
  }

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
        return vParam;
      }

      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        return YOUTUBE_ID_REGEX.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function getYouTubeThumbnailUrl(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(youtubeId: string): string {
  return `https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0&playsinline=1`;
}

export function sanitizeBillboardConfig(
  raw: Partial<BillboardConfig> | null | undefined,
): BillboardConfig {
  const welcomeRaw =
    typeof raw?.welcomeMessage === 'string'
      ? raw.welcomeMessage.trim()
      : DEFAULT_BILLBOARD_CONFIG.welcomeMessage;
  const welcomeMessage = (
    welcomeRaw || DEFAULT_BILLBOARD_CONFIG.welcomeMessage
  ).slice(0, 240);

  const rawVideos = Array.isArray(raw?.videos)
    ? raw.videos
    : DEFAULT_BILLBOARD_CONFIG.videos;

  const videos: BillboardVideoItem[] = [];
  for (let i = 0; i < rawVideos.length && videos.length < 20; i++) {
    const item = rawVideos[i];
    if (!item || typeof item !== 'object') continue;
    const ytId =
      typeof item.youtubeId === 'string' ? extractYouTubeVideoId(item.youtubeId) : null;
    if (!ytId) continue;

    const cleanId =
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim().slice(0, 64)
        : `vid-${i + 1}-${ytId}`.slice(0, 64);
    const cleanTitle =
      typeof item.title === 'string' && item.title.trim().length > 0
        ? item.title.trim().slice(0, 100)
        : `Plaza Video ${videos.length + 1}`;
    const cleanDesc =
      typeof item.description === 'string' ? item.description.trim().slice(0, 240) : '';

    videos.push({
      id: cleanId,
      title: cleanTitle,
      description: cleanDesc,
      youtubeId: ytId,
    });
  }

  return {
    welcomeMessage,
    videos,
  };
}

export function loadBillboardConfigCache(): BillboardConfig {
  try {
    const raw = window.localStorage.getItem(BILLBOARD_STORAGE_KEY);
    if (!raw) return DEFAULT_BILLBOARD_CONFIG;
    return sanitizeBillboardConfig(JSON.parse(raw) as Partial<BillboardConfig>);
  } catch {
    return DEFAULT_BILLBOARD_CONFIG;
  }
}

export function saveBillboardConfigCache(config: BillboardConfig): void {
  try {
    window.localStorage.setItem(
      BILLBOARD_STORAGE_KEY,
      JSON.stringify(sanitizeBillboardConfig(config)),
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}
