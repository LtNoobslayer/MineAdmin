/**
 * Client API Gateway & Safe Transport
 * 
 * Routes requests safely whether running on Web (relative /api)
 * or inside the Android APK (via configured Bridge Gateway URL).
 * Also handles Sandbox mode 100% on-device with zero network latency.
 */

import { MinecraftServer, ServerStatus, ConnectedPlayer, ConsoleLogEntry } from '../types/minecraft';

const GATEWAY_STORAGE_KEY = 'mineadmin_gateway_url_v1';
// Default live deployment URL when running inside native Android APK
export const DEFAULT_ANDROID_GATEWAY = 'https://ais-dev-233b7vv3h5ghwki755u6sp-645391475976.us-east1.run.app';

/**
 * Returns true if running inside Android APK (Capacitor or standalone localhost)
 */
export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const isCapacitor = typeof (window as any).Capacitor !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.();
  const isLocalScheme = window.location.protocol === 'capacitor:' || 
    (window.location.protocol === 'https:' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));
  return Boolean(isCapacitor || isLocalScheme);
}

/**
 * Returns the effective API gateway URL base (empty for web, full URL for APK)
 */
export function getGatewayUrl(): string {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem(GATEWAY_STORAGE_KEY);
  if (stored) return stored.trim().replace(/\/+$/, '');

  if (isNativeAndroid()) {
    return DEFAULT_ANDROID_GATEWAY;
  }
  return '';
}

export function setGatewayUrl(url: string): void {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) {
      localStorage.removeItem(GATEWAY_STORAGE_KEY);
    } else {
      localStorage.setItem(GATEWAY_STORAGE_KEY, clean);
    }
  } catch (_) {}
}

// ==========================================
// ON-DEVICE CLIENT-SIDE SANDBOX SIMULATOR
// (Allows 100% offline sandbox usage on Android APK)
// ==========================================

interface SandboxState {
  online: boolean;
  motd: string;
  pingMs: number;
  playersOnline: number;
  playersMax: number;
  version: string;
  tps: number;
  memoryUsedMb: number;
  memoryMaxMb: number;
  cpuPercent: number;
  uptime: string;
  weather: 'clear' | 'rain' | 'thunder';
  timeOfDay: 'day' | 'noon' | 'sunset' | 'night' | 'midnight';
  timeTicks: number;
  whitelistEnabled: boolean;
  worldSpawn: { x: number; y: number; z: number };
  whitelist: string[];
  players: ConnectedPlayer[];
  logs: ConsoleLogEntry[];
}

const localSandboxState: SandboxState = {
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
  whitelistEnabled: true,
  worldSpawn: { x: 140, y: 68, z: -200 },
  whitelist: ['Steve', 'Alex', 'EnderGamer99', 'DiamondMiner', 'RedstoneCrafter', 'NetherWalker', 'PixelMaster'],
  players: [
    { uuid: 'p1', username: 'Steve', ping: 22, gamemode: 'survival', isOp: false, dimension: 'overworld', coordinates: { x: 142, y: 68, z: -210 }, health: 20, food: 18, joinedAt: '35m ago' },
    { uuid: 'p2', username: 'Alex', ping: 34, gamemode: 'survival', isOp: true, dimension: 'overworld', coordinates: { x: 156, y: 64, z: -198 }, health: 18, food: 20, joinedAt: '1h ago' },
    { uuid: 'p3', username: 'EnderGamer99', ping: 68, gamemode: 'survival', isOp: false, dimension: 'the_nether', coordinates: { x: 12, y: 55, z: 89 }, health: 14, food: 15, joinedAt: '48m ago' },
    { uuid: 'p4', username: 'DiamondMiner', ping: 41, gamemode: 'survival', isOp: false, dimension: 'overworld', coordinates: { x: -340, y: 12, z: 512 }, health: 20, food: 19, joinedAt: '2h ago' },
    { uuid: 'p5', username: 'RedstoneCrafter', ping: 18, gamemode: 'creative', isOp: true, dimension: 'overworld', coordinates: { x: 0, y: 70, z: 0 }, health: 20, food: 20, joinedAt: '15m ago' },
    { uuid: 'p6', username: 'NetherWalker', ping: 85, gamemode: 'survival', isOp: false, dimension: 'the_nether', coordinates: { x: 110, y: 72, z: -45 }, health: 16, food: 14, joinedAt: '22m ago' },
    { uuid: 'p7', username: 'PixelMaster', ping: 49, gamemode: 'adventure', isOp: false, dimension: 'the_end', coordinates: { x: 100, y: 49, z: 0 }, health: 20, food: 17, joinedAt: '5m ago' },
  ],
  logs: [
    { id: 'sb_1', timestamp: '17:15:02', level: 'INFO', text: '[Server] Paper 1.21.1 sandbox engine active', source: 'server' },
    { id: 'sb_2', timestamp: '17:15:06', level: 'INFO', text: 'Steve joined the game', source: 'server' },
    { id: 'sb_3', timestamp: '17:18:22', level: 'CHAT', text: '<Alex> On-device sandbox ready for admin testing!', source: 'player' },
  ],
};

function processClientSandboxCommand(command: string) {
  const cleanCmd = command.startsWith('/') ? command.slice(1).trim() : command.trim();
  const parts = cleanCmd.split(/\s+/);
  const root = parts[0]?.toLowerCase();
  const timeStr = new Date().toTimeString().split(' ')[0];

  localSandboxState.logs.push({
    id: 'cmd_' + Date.now(),
    timestamp: timeStr,
    level: 'COMMAND',
    text: `/${cleanCmd}`,
    source: 'admin',
  });

  let output = '';
  switch (root) {
    case 'help':
      output = 'Available: /tps, /list, /weather, /time, /gamemode, /op, /kick, /ban, /save-all, /stop';
      break;
    case 'tps':
      output = `§6TPS from last 1m, 5m, 15m: §a${localSandboxState.tps.toFixed(2)}, §a19.99, §a20.00\n§7Memory: §e3420MB/8192MB §7(42%)`;
      break;
    case 'list':
      output = `There are ${localSandboxState.players.length} of a max of 50 players online: ${localSandboxState.players.map(p => p.username).join(', ')}`;
      break;
    case 'time':
      if (parts[1] === 'set') {
        const val = parts[2]?.toLowerCase() || 'day';
        if (val === 'day') { localSandboxState.timeOfDay = 'day'; localSandboxState.timeTicks = 1000; }
        else if (val === 'night') { localSandboxState.timeOfDay = 'night'; localSandboxState.timeTicks = 13000; }
        output = `Set the time to ${val}`;
      } else {
        output = `The time is ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})`;
      }
      break;
    case 'weather':
      const w = parts[1]?.toLowerCase() || 'clear';
      if (['clear', 'rain', 'thunder'].includes(w)) {
        localSandboxState.weather = w as any;
        output = `Set the weather to ${w}`;
      } else {
        output = 'Usage: /weather <clear|rain|thunder>';
      }
      break;
    case 'say':
      const msg = parts.slice(1).join(' ');
      output = `[Server] ${msg}`;
      localSandboxState.logs.push({
        id: 'say_' + Date.now(),
        timestamp: timeStr,
        level: 'CHAT',
        text: `[Server] ${msg}`,
        source: 'server',
      });
      break;
    default:
      output = `Executed: /${cleanCmd}`;
      break;
  }

  localSandboxState.logs.push({
    id: 'res_' + Date.now(),
    timestamp: timeStr,
    level: 'INFO',
    text: output,
    source: 'server',
  });

  return { success: true, response: output, logs: localSandboxState.logs };
}

// ==========================================
// SAFE TRANSPORT WRAPPER
// ==========================================

export async function safePostApi<T>(endpoint: string, payload: any): Promise<T> {
  // If Sandbox Mode, handle 100% on-device with zero network latency
  if (payload?.isSandbox) {
    if (endpoint.includes('/ping')) {
      return {
        online: localSandboxState.online,
        motd: localSandboxState.motd,
        pingMs: Math.floor(12 + Math.random() * 8),
        playersOnline: localSandboxState.players.length,
        playersMax: localSandboxState.playersMax,
        version: localSandboxState.version,
        samplePlayers: localSandboxState.players.map(p => ({ name: p.username, id: p.uuid })),
        tps: localSandboxState.tps,
        memoryUsedMb: localSandboxState.memoryUsedMb,
        memoryMaxMb: localSandboxState.memoryMaxMb,
        cpuPercent: localSandboxState.cpuPercent,
        uptime: localSandboxState.uptime,
        weather: localSandboxState.weather,
        timeOfDay: localSandboxState.timeOfDay,
        timeTicks: localSandboxState.timeTicks,
      } as unknown as T;
    }

    if (endpoint.includes('/rcon')) {
      const res = processClientSandboxCommand(payload.command || '');
      return res as unknown as T;
    }

    if (endpoint.includes('/live-sync')) {
      return {
        players: localSandboxState.players,
        whitelist: localSandboxState.whitelist,
        whitelistEnabled: localSandboxState.whitelistEnabled,
        logs: localSandboxState.logs,
        worldSpawn: localSandboxState.worldSpawn,
        tps: localSandboxState.tps,
        timeTicks: localSandboxState.timeTicks,
        timeOfDay: localSandboxState.timeOfDay,
      } as unknown as T;
    }
  }

  // Live Server Network Call
  const gateway = getGatewayUrl();
  const url = `${gateway}${endpoint}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    if (!text || text.trim().startsWith('<')) {
      // Returned HTML instead of JSON (e.g. 404 or local capacitor asset fallback)
      return {
        online: false,
        success: false,
        error: `Gateway returned unexpected response (status ${res.status}). Verify Gateway URL (${gateway || 'local'}).`,
      } as unknown as T;
    }

    return JSON.parse(text) as T;
  } catch (err: any) {
    console.error('API call failed for ' + endpoint, err);
    return {
      online: false,
      success: false,
      error: `Network error: ${err.message || 'Could not reach bridge gateway'}. Check internet connection or Gateway URL.`,
    } as unknown as T;
  }
}
