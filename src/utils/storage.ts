import { MinecraftServer, AdminMacro } from '../types/minecraft';

const SERVERS_STORAGE_KEY = 'mineadmin_servers_v1';
const HISTORY_STORAGE_KEY = 'mineadmin_command_history_v1';
const MACROS_STORAGE_KEY = 'mineadmin_macros_v1';

const HIDE_SANDBOX_STORAGE_KEY = 'mineadmin_hide_sandbox_v1';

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
    cachedStatus: {
      online: true,
      motd: '§a⛏ §lMineAdmin Survival SMP §r§7[1.21.1]\n§e§lNEW §6Nether Hub & Trading Outpost!',
      pingMs: 18,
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
  try {
    const raw = localStorage.getItem(SERVERS_STORAGE_KEY);
    if (!raw) {
      saveServers(DEFAULT_SERVERS);
      return DEFAULT_SERVERS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Trim out any legacy second sandbox server
      const trimmed = parsed.filter((s: MinecraftServer) => s.id !== 'sandbox-creative');
      if (trimmed.length !== parsed.length) {
        saveServers(trimmed);
      }
      return trimmed.length > 0 ? trimmed : DEFAULT_SERVERS;
    }
    return DEFAULT_SERVERS;
  } catch (e) {
    console.error('Failed to parse saved servers, loading defaults', e);
    return DEFAULT_SERVERS;
  }
}

export function loadHideSandbox(): boolean {
  try {
    return localStorage.getItem(HIDE_SANDBOX_STORAGE_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

export function saveHideSandbox(hide: boolean): void {
  try {
    localStorage.setItem(HIDE_SANDBOX_STORAGE_KEY, hide ? 'true' : 'false');
  } catch (e) {
    console.error('Failed to save hide sandbox setting', e);
  }
}

export function saveServers(servers: MinecraftServer[]): void {
  try {
    localStorage.setItem(SERVERS_STORAGE_KEY, JSON.stringify(servers));
  } catch (e) {
    console.error('Failed to save servers to localStorage', e);
  }
}

export async function syncServersToBackend(servers: MinecraftServer[]): Promise<void> {
  // If running in native Android or without a bridge server, persist 100% locally
  if (typeof window !== 'undefined' && window.location.protocol === 'capacitor:') {
    return;
  }
  try {
    const res = await fetch('/api/minecraft/servers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ servers }),
    });
    if (!res.ok) {
      // ignore
    }
  } catch {
    // offline or client-only
  }
}

export async function fetchServersFromBackend(): Promise<MinecraftServer[] | null> {
  if (typeof window !== 'undefined' && (window.location.protocol === 'capacitor:' || window.location.hostname === 'localhost')) {
    return null;
  }
  try {
    const res = await fetch('/api/minecraft/servers');
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data.servers) && data.servers.length > 0) {
        return data.servers;
      }
    }
  } catch {
    // fallback to local storage
  }
  return null;
}

export function loadCommandHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [
      '/list',
      '/tps',
      '/weather clear',
      '/time set day',
      '/gamemode creative Alex',
    ];
  } catch (e) {
    return [];
  }
}

export function saveCommandHistory(history: string[]): void {
  try {
    // Retain up to 40 entries
    const truncated = history.slice(-40);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(truncated));
  } catch (e) {
    console.error('Failed to save command history', e);
  }
}

export function loadMacros(): AdminMacro[] {
  try {
    const raw = localStorage.getItem(MACROS_STORAGE_KEY);
    if (!raw) {
      saveMacros(DEFAULT_MACROS);
      return DEFAULT_MACROS;
    }
    return JSON.parse(raw);
  } catch (e) {
    return DEFAULT_MACROS;
  }
}

export function saveMacros(macros: AdminMacro[]): void {
  try {
    localStorage.setItem(MACROS_STORAGE_KEY, JSON.stringify(macros));
  } catch (e) {
    console.error('Failed to save macros', e);
  }
}
