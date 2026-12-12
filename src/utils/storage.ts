import { MinecraftServer, AdminMacro } from '../types/minecraft';
import { AppThemePreference, normalizeThemePreference } from './theme';

const SERVERS_STORAGE_KEY = 'mineadmin_servers_v1';
const HISTORY_STORAGE_KEY = 'mineadmin_command_history_v1';
const MACROS_STORAGE_KEY = 'mineadmin_macros_v1';
const HIDE_SANDBOX_STORAGE_KEY = 'mineadmin_hide_sandbox_v1';
const DESTRUCTIVE_GUARD_STORAGE_KEY = 'mineadmin_destructive_guard_v1';
const THEME_STORAGE_KEY = 'mineadmin_theme_v1';

/**
 * Generic LocalStorage Helpers
 */
function getStorageItem<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.error(`Failed to parse storage key: ${key}`, e);
    return null;
  }
}

function setStorageItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to save storage key: ${key}`, e);
  }
}

export const DEFAULT_SERVERS: MinecraftServer[] = [
  {
    id: 'sandbox-smp',
    name: 'Survival SMP (Paper 1.21)',
    host: 'smp.sandbox.internal',
    port: 25565,
    rconPort: 25575,
    isSandbox: true,
    notes: 'Simulated high-activity survival community with active online players and real-time world events.',
    worldSpawn: { x: 140, y: 68, z: -200 },
    worldNames: ['world', 'world_nether', 'world_the_end'],
    activeWorld: 'world',
    autoApplyWorldContext: true,
    cachedStatus: {
      online: true,
      motd: '§a⛏ §lMineAdmin Survival SMP §r§7[1.21.1]\n§e§lNEW §6Nether Hub & Trading Outpost!',
      pingMs: 14,
      playersOnline: 7,
      playersMax: 50,
      version: 'Paper 1.21.1',
      tps: 19.98,
      memoryUsedMb: 3420,
      memoryMaxMb: 8192,
      cpuPercent: 14,
      uptime: '4d 18h 32m',
      weather: 'clear',
      timeOfDay: 'noon',
      timeTicks: 6000,
      worldSpawn: { x: 140, y: 68, z: -200 },
    },
  },
];

export const DEFAULT_MACROS: AdminMacro[] = [
  {
    id: 'm1',
    label: 'World Save',
    command: '/save-all',
    category: 'management',
    icon: 'HardDriveDownload',
    description: 'Forces all chunks and player data to flush to disk',
    isDestructive: false,
  },
  {
    id: 'm2',
    label: 'Restart in 5m',
    command: '/say [NOTICE] Scheduled server restart in 5 minutes! Please wrap up trades and find shelter.',
    category: 'broadcast',
    icon: 'Megaphone',
    description: 'Broadcasts a standard 5-minute restart announcement',
    isDestructive: false,
  },
  {
    id: 'm3',
    label: 'Clear Skies',
    command: '/weather clear',
    category: 'world',
    icon: 'Sun',
    description: 'Sets world weather to sunny and clear',
    isDestructive: false,
  },
  {
    id: 'm4',
    label: 'Set Daytime',
    command: '/time set day',
    category: 'world',
    icon: 'Sunrise',
    description: 'Advances the world clock to morning sunrise',
    isDestructive: false,
  },
  {
    id: 'm5',
    label: 'Keep Inventory ON',
    command: '/gamerule keepInventory true',
    category: 'world',
    icon: 'ShieldCheck',
    description: 'Ensures players retain items upon death',
    isDestructive: false,
  },
  {
    id: 'm6',
    label: 'Check Server TPS',
    command: '/tps',
    category: 'management',
    icon: 'Activity',
    description: 'Displays ticks per second performance rates',
    isDestructive: false,
  },
  {
    id: 'm7',
    label: 'Stop Server',
    command: '/stop',
    category: 'management',
    icon: 'PowerOff',
    description: 'Safely halts the Minecraft server process',
    isDestructive: true,
  },
  {
    id: 'm8',
    label: 'Reload Configs',
    command: '/reload confirm',
    category: 'management',
    icon: 'RefreshCw',
    description: 'Reloads plugins and configuration files',
    isDestructive: true,
  },
];

export function loadServers(): MinecraftServer[] {
  const saved = getStorageItem<MinecraftServer[]>(SERVERS_STORAGE_KEY);
  if (!saved) {
    setStorageItem(SERVERS_STORAGE_KEY, DEFAULT_SERVERS);
    return DEFAULT_SERVERS;
  }

  // Trim out any legacy second sandbox server
  let didMigrate = false;
  const trimmed = saved
    .filter((s: MinecraftServer) => s.id !== 'sandbox-creative')
    .map((s: MinecraftServer) => {
      const hasLegacyDefaultWorlds =
        Array.isArray(s.worldNames) &&
        s.worldNames.length === 3 &&
        s.worldNames[0] === 'minecraft:overworld' &&
        s.worldNames[1] === 'minecraft:the_nether' &&
        s.worldNames[2] === 'minecraft:the_end';
      if (hasLegacyDefaultWorlds && (!s.activeWorld || s.activeWorld === 'minecraft:overworld')) {
        didMigrate = true;
        return {
          ...s,
          worldNames: ['world', 'world_nether', 'world_the_end'],
          activeWorld: 'world',
        };
      }
      return s;
    });
  if (trimmed.length !== saved.length || didMigrate) {
    setStorageItem(SERVERS_STORAGE_KEY, trimmed);
  }

  return trimmed.length > 0 ? trimmed : DEFAULT_SERVERS;
}

export function loadHideSandbox(): boolean {
  const saved = getStorageItem<string | boolean>(HIDE_SANDBOX_STORAGE_KEY);
  return saved === true || saved === 'true';
}

export function saveHideSandbox(hide: boolean): void {
  setStorageItem(HIDE_SANDBOX_STORAGE_KEY, hide);
}

export function loadDestructiveGuardEnabled(): boolean {
  const saved = getStorageItem<boolean | string>(DESTRUCTIVE_GUARD_STORAGE_KEY);
  if (saved === null) return true;
  if (typeof saved === 'boolean') return saved;
  return saved !== 'false';
}

export function saveDestructiveGuardEnabled(enabled: boolean): void {
  setStorageItem(DESTRUCTIVE_GUARD_STORAGE_KEY, enabled);
}

export function loadThemePreference(): AppThemePreference {
  const saved = getStorageItem<string>(THEME_STORAGE_KEY);
  return normalizeThemePreference(saved);
}

export function saveThemePreference(theme: AppThemePreference): void {
  setStorageItem(THEME_STORAGE_KEY, theme);
}

export function saveServers(servers: MinecraftServer[]): void {
  setStorageItem(SERVERS_STORAGE_KEY, servers);
}

const DEFAULT_COMMAND_HISTORY = [
  '/list',
  '/tps',
  '/weather clear',
  '/time set day',
  '/gamemode creative Alex',
];

export function loadCommandHistory(): string[] {
  const saved = getStorageItem<string[]>(HISTORY_STORAGE_KEY);
  if (!saved) {
    setStorageItem(HISTORY_STORAGE_KEY, DEFAULT_COMMAND_HISTORY);
    return DEFAULT_COMMAND_HISTORY;
  }
  return saved;
}

export function saveCommandHistory(history: string[]): void {
  const truncated = history.slice(-40);
  setStorageItem(HISTORY_STORAGE_KEY, truncated);
}

export function loadMacros(): AdminMacro[] {
  const saved = getStorageItem<AdminMacro[]>(MACROS_STORAGE_KEY);
  if (!saved) {
    setStorageItem(MACROS_STORAGE_KEY, DEFAULT_MACROS);
    return DEFAULT_MACROS;
  }
  return saved;
}

export function saveMacros(macros: AdminMacro[]): void {
  setStorageItem(MACROS_STORAGE_KEY, macros);
}
