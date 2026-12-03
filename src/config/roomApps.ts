import type { BuildingId } from '../three/types';

/**
 * ============================================================================
 * ADMIN MODE PIN / PASSWORD
 * Change the PIN ('0129') below to customize Admin Mode access.
 * ============================================================================
 */
export const ADMIN_DEFAULT_PIN = '0129';

export const ROOM_CONFIGS_STORAGE_KEY = 'caed-plaza-room-configs-v1';

export interface RoomAppItem {
  title: string;
  description: string;
  url: string;
}

export interface RoomNpcConfig {
  id: string;
  npcName: string;
  npcRole: string;
  roomTitle: string;
  accentHex: string;
  greeting: string;
  apps: RoomAppItem[];
}

/**
 * ============================================================================
 * CENTRALIZED ROOM APPS & NPC DIALOGUE CONFIGURATION
 * Edit the placeholder titles, descriptions, and URLs below to link your
 * real School, Math Center, and Game Center web applications.
 * ============================================================================
 */
export const ROOM_APPS_CONFIG: Record<BuildingId, RoomNpcConfig> = {
  "school": {
    "id": "npc-school",
    "npcName": "Sir Caed",
    "npcRole": "Faculty Teacher",
    "roomTitle": "Guisguis National High School",
    "accentHex": "#f59e0b",
    "greeting": "Welcome to Guisguis National High School! Feel free to explore our classroom learning tools and student portals below.",
    "apps": [
      {
        "title": "Lesson Planner ILAW framework",
        "description": "Create a lesson plan in just few clicks.",
        "url": "https://lightbycaed.vercel.app/"
      }
    ]
  },
  "clm2": {
    "id": "npc-clm2",
    "npcName": "Engr. Caed",
    "npcRole": "Math Mentor",
    "roomTitle": "(CLM)² Math Learning Center",
    "accentHex": "#38bdf8",
    "greeting": "Hello and welcome to the (CLM)² Caed Lilanie Monique Math Learning Center! Pick a math app below to start practicing.",
    "apps": [
      {
        "title": "Vedic Math Learning",
        "description": "Master fast mental calculation tricks and Vedic mathematics techniques step by step.",
        "url": "https://vedicmathlearning.vercel.app/"
      },
      {
        "title": "Speed Math Challenge",
        "description": "Test your speed by solving the questions in the question bank.",
        "url": "https://questionbank-sage.vercel.app/"
      }
    ]
  },
  "gameCenter": {
    "id": "npc-gameCenter",
    "npcName": "Kai",
    "npcRole": "Arcade Host",
    "roomTitle": "Caed Plaza Game Center",
    "accentHex": "#f472b6",
    "greeting": "Hey challenger! Welcome to the Caed Plaza Game Center. Grab a cabinet or launch one of our featured arcade web games below!",
    "apps": [
      {
        "title": "Shinobi Math Saga",
        "description": "Ninja-themed math adventure game combining fast problem-solving with action battles.",
        "url": "https://shinobimathsaga.vercel.app/"
      },
      {
        "title": "iCount by Caed",
        "description": "Interactive counting and number-fluency challenge built by Caed.",
        "url": "https://icountbycaed.lovable.app/"
      }
    ]
  }
};

export function cloneDefaultRoomConfigs(): Record<BuildingId, RoomNpcConfig> {
  return {
    school: {
      ...ROOM_APPS_CONFIG.school,
      apps: ROOM_APPS_CONFIG.school.apps.map((a) => ({ ...a })),
    },
    clm2: {
      ...ROOM_APPS_CONFIG.clm2,
      apps: ROOM_APPS_CONFIG.clm2.apps.map((a) => ({ ...a })),
    },
    gameCenter: {
      ...ROOM_APPS_CONFIG.gameCenter,
      apps: ROOM_APPS_CONFIG.gameCenter.apps.map((a) => ({ ...a })),
    },
  };
}

export function loadRoomConfigs(): Record<BuildingId, RoomNpcConfig> {
  const defaults = cloneDefaultRoomConfigs();
  try {
    const raw = window.localStorage.getItem(ROOM_CONFIGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<BuildingId, Partial<RoomNpcConfig>>>;
    (['school', 'clm2', 'gameCenter'] as BuildingId[]).forEach((bid) => {
      const saved = parsed[bid];
      if (!saved) return;
      defaults[bid] = {
        ...defaults[bid],
        npcName: typeof saved.npcName === 'string' && saved.npcName.trim() ? saved.npcName : defaults[bid].npcName,
        greeting: typeof saved.greeting === 'string' ? saved.greeting : defaults[bid].greeting,
        apps: Array.isArray(saved.apps)
          ? saved.apps
              .filter(
                (a): a is RoomAppItem =>
                  Boolean(a) &&
                  typeof a.title === 'string' &&
                  typeof a.description === 'string' &&
                  typeof a.url === 'string',
              )
              .map((a) => ({ title: a.title, description: a.description, url: a.url }))
          : defaults[bid].apps,
      };
    });
    return defaults;
  } catch {
    return defaults;
  }
}

export function saveRoomConfigs(configs: Record<BuildingId, RoomNpcConfig>): void {
  try {
    window.localStorage.setItem(ROOM_CONFIGS_STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function formatRoomConfigsExport(configs: Record<BuildingId, RoomNpcConfig>): string {
  return `export const ROOM_APPS_CONFIG: Record<BuildingId, RoomNpcConfig> = ${JSON.stringify(configs, null, 2)};`;
}
