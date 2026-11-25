/**
 * Native On-Device Transport Bridge
 *
 * Routes live Minecraft Server List Ping (SLP) and Source RCON requests directly
 * to the native Android Capacitor plugin (`MinecraftRconPlugin.java`) over raw
 * on-device TCP sockets — zero cloud servers, zero external HTTP gateways.
 * Supports dual Public + Private (LAN) IP addresses with automatic session
 * resolution and mid-session failover when switching networks.
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { ConnectedPlayer, ConsoleLogEntry, NetworkRoute } from '../types/minecraft';

export interface MinecraftRconPluginInterface {
  pingServer(options: { host: string; port: number }): Promise<any>;
  executeRcon(options: {
    host: string;
    port: number;
    password: string;
    command: string;
    serverId?: string;
  }): Promise<any>;
  liveSync(options: {
    serverId?: string;
    host: string;
    port: number;
    rconPort: number;
    rconPassword?: string;
  }): Promise<any>;
  clearLogs(options: { serverId: string }): Promise<{ success: boolean }>;
  exportConfigFile(options: {
    filename: string;
    content: string;
  }): Promise<{ saved: boolean; cancelled?: boolean; error?: string }>;
}

const MinecraftRcon = registerPlugin<MinecraftRconPluginInterface>('MinecraftRcon');

export async function exportConfigNative(
  filename: string,
  content: string
): Promise<{ saved: boolean; cancelled?: boolean; error?: string }> {
  return MinecraftRcon.exportConfigFile({ filename, content });
}

export interface HostCandidate {
  host: string;
  route: NetworkRoute;
}

// Per-app-session resolved host cache keyed by serverId
const sessionHostMap = new Map<string, HostCandidate>();

export function clearSessionHost(serverId?: string): void {
  if (!serverId) return;
  sessionHostMap.delete(serverId);
}

export function getSessionHost(serverId?: string): HostCandidate | undefined {
  if (!serverId) return undefined;
  return sessionHostMap.get(serverId);
}

export function buildHostCandidates(host?: string, privateHost?: string): HostCandidate[] {
  const candidates: HostCandidate[] = [];
  const priv = (privateHost || '').trim();
  const pub = (host || '').trim();

  if (priv) {
    candidates.push({ host: priv, route: 'private' });
  }
  if (pub && pub.toLowerCase() !== priv.toLowerCase()) {
    candidates.push({ host: pub, route: 'public' });
  }
  return candidates;
}

async function raceFirstOnlinePing(
  candidates: HostCandidate[],
  port: number
): Promise<{ winner: HostCandidate | null; pingResult: any }> {
  if (candidates.length === 0) {
    return {
      winner: null,
      pingResult: { online: false, error: 'No server host or LAN IP configured.' },
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    let remaining = candidates.length;
    const errors: string[] = [];

    candidates.forEach((candidate) => {
      MinecraftRcon.pingServer({ host: candidate.host, port })
        .then((res) => {
          if (settled) return;
          if (res && res.online) {
            settled = true;
            resolve({
              winner: candidate,
              pingResult: {
                ...res,
                resolvedHost: candidate.host,
                activeRoute: candidate.route,
              },
            });
            return;
          }
          const label = candidate.route === 'private' ? 'LAN' : 'Public';
          errors.push(`${label} (${candidate.host}): ${res?.error || 'Unreachable'}`);
        })
        .catch((err: any) => {
          if (settled) return;
          const label = candidate.route === 'private' ? 'LAN' : 'Public';
          errors.push(`${label} (${candidate.host}): ${err?.message || 'Ping error'}`);
        })
        .finally(() => {
          remaining -= 1;
          if (!settled && remaining <= 0) {
            settled = true;
            resolve({
              winner: null,
              pingResult: {
                online: false,
                error: errors.join(' · ') || 'Server is offline or unreachable.',
              },
            });
          }
        });
    });
  });
}

async function resolveSessionCandidate(
  serverId: string | undefined,
  host: string | undefined,
  privateHost: string | undefined,
  gamePort: number
): Promise<HostCandidate | null> {
  const candidates = buildHostCandidates(host, privateHost);
  if (candidates.length === 0) return null;

  if (serverId) {
    const cached = sessionHostMap.get(serverId);
    if (cached && candidates.some((c) => c.host === cached.host && c.route === cached.route)) {
      return cached;
    }
  }

  if (candidates.length === 1) {
    if (serverId) sessionHostMap.set(serverId, candidates[0]);
    return candidates[0];
  }

  const { winner } = await raceFirstOnlinePing(candidates, gamePort);
  if (winner) {
    if (serverId) sessionHostMap.set(serverId, winner);
    return winner;
  }

  // Fallback to first configured candidate if neither responded to ping yet
  return candidates[0];
}

export async function testDualServerPing(
  host: string,
  privateHost: string,
  port: number,
  isSandbox: boolean
): Promise<{
  online: boolean;
  message: string;
  resolvedHost?: string;
  activeRoute?: NetworkRoute;
}> {
  if (isSandbox) {
    const res = await safePostApi<any>('/api/minecraft/ping', { host, privateHost, port, isSandbox: true });
    return {
      online: Boolean(res?.online),
      message: `Sandbox Online! Latency: ${res?.pingMs}ms, Players: ${res?.playersOnline}/${res?.playersMax}`,
    };
  }

  if (!isNativeAndroid()) {
    return {
      online: false,
      message: 'Direct TCP/RCON requires the native Android APK runtime. Use Sandbox mode in browser preview.',
    };
  }

  const candidates = buildHostCandidates(host, privateHost);
  if (candidates.length === 0) {
    return { online: false, message: 'Enter at least a Public Host or a Private LAN IP first.' };
  }

  const results = await Promise.all(
    candidates.map(async (c) => {
      try {
        const res = await MinecraftRcon.pingServer({ host: c.host, port: Number(port) || 25565 });
        return { candidate: c, res };
      } catch (err: any) {
        return { candidate: c, res: { online: false, error: err?.message || 'Unreachable' } };
      }
    })
  );

  const onlineEntries = results.filter((r) => r.res?.online);
  if (onlineEntries.length > 0) {
    const primary = onlineEntries[0];
    const parts = results.map((r) => {
      const tag = r.candidate.route === 'private' ? 'Private LAN' : 'Public';
      if (r.res?.online) {
        return `${tag} (${r.candidate.host}): Online · ${r.res.pingMs}ms (${r.res.playersOnline}/${r.res.playersMax})`;
      }
      return `${tag} (${r.candidate.host}): Unreachable`;
    });
    return {
      online: true,
      resolvedHost: primary.candidate.host,
      activeRoute: primary.candidate.route,
      message: parts.join(' | '),
    };
  }

  const failParts = results.map((r) => {
    const tag = r.candidate.route === 'private' ? 'Private LAN' : 'Public';
    return `${tag} (${r.candidate.host}): ${r.res?.error || 'Offline'}`;
  });
  return {
    online: false,
    message: failParts.join(' | '),
  };
}

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(Capacitor.isNativePlatform());
}

// ==========================================
// ON-DEVICE CLIENT-SIDE SANDBOX SIMULATOR
// (100% offline sandbox testing on Android)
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
  daylightCycle: boolean;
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
  daylightCycle: true,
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
  const timeStr = new Date().toTimeString().split(' ')[0];

  localSandboxState.logs.push({
    id: 'cmd_' + Date.now(),
    timestamp: timeStr,
    level: 'COMMAND',
    text: cleanCmd.startsWith('?') ? cleanCmd : `/${cleanCmd}`,
    source: 'admin',
  });

  // Unwrap /execute ... run <inner> for sandbox simulation
  let effectiveCmd = cleanCmd;
  let targetDimension: string | null = null;
  if (/^execute\b/i.test(effectiveCmd)) {
    const inMatch = effectiveCmd.match(/\bin\s+(\S+)/i);
    if (inMatch) targetDimension = inMatch[1];
    const runMatch = effectiveCmd.match(/\brun\s+(.+)$/i);
    if (runMatch) effectiveCmd = runMatch[1].trim();
  }

  const parts = effectiveCmd.split(/\s+/);
  const root = parts[0]?.toLowerCase();

  let output = '';
  switch (root) {
    case '?':
    case 'help':
      output = 'Available: ?, /tps, /list, /weather, /time, /execute, /gamemode, /op, /deop, /kick, /ban, /whitelist, /gamerule, /save-all, /stop';
      break;
    case 'tps':
      output = `§6TPS from last 1m, 5m, 15m: §a${localSandboxState.tps.toFixed(2)}, §a19.99, §a20.00\n§7Memory: §e3420MB/8192MB §7(42%)`;
      break;
    case 'list':
      output = `There are ${localSandboxState.players.length} of a max of ${localSandboxState.playersMax} players online: ${localSandboxState.players.map((p) => p.username).join(', ')}`;
      break;
    case 'time': {
      // Handle `/time <action> [val] [world]` as well as `/time of <clock> <action> [val]`
      const hasOf = parts[1]?.toLowerCase() === 'of';
      const action = (hasOf ? parts[3] : parts[1])?.toLowerCase();
      const hasTrailingVal = action === 'set' || action === 'add' || action === 'query' || action === 'rate';
      const val = (hasOf ? parts[4] : hasTrailingVal ? parts[2] : undefined)?.toLowerCase() || 'day';
      const clockName = hasOf
        ? parts[2]
        : hasTrailingVal
        ? parts[3] || targetDimension
        : parts[2] || targetDimension;
      const scopeNote = clockName ? ` (${clockName})` : '';

      if (action === 'set') {
        if (val === 'day') { localSandboxState.timeOfDay = 'day'; localSandboxState.timeTicks = 1000; }
        else if (val === 'noon') { localSandboxState.timeOfDay = 'noon'; localSandboxState.timeTicks = 6000; }
        else if (val === 'night') { localSandboxState.timeOfDay = 'night'; localSandboxState.timeTicks = 13000; }
        else if (val === 'midnight') { localSandboxState.timeOfDay = 'midnight'; localSandboxState.timeTicks = 18000; }
        output = `Set the time to ${val}${scopeNote}`;
      } else if (action === 'pause' || action === 'resume') {
        output = `Time clock ${action === 'pause' ? 'paused' : 'resumed'}${scopeNote}`;
      } else {
        output = `The time is ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})${scopeNote}`;
      }
      break;
    }
    case 'weather': {
      const w = parts[1]?.toLowerCase() || 'clear';
      if (['clear', 'rain', 'thunder'].includes(w)) {
        localSandboxState.weather = w as any;
        output = `Set the weather to ${w}`;
      } else {
        output = 'Usage: /weather <clear|rain|thunder>';
      }
      break;
    }
    case 'whitelist': {
      const sub = parts[1]?.toLowerCase();
      const target = parts[2];
      if (sub === 'on') {
        localSandboxState.whitelistEnabled = true;
        output = 'Whitelist is now turned on';
      } else if (sub === 'off') {
        localSandboxState.whitelistEnabled = false;
        output = 'Whitelist is now turned off';
      } else if (sub === 'add' && target) {
        if (!localSandboxState.whitelist.includes(target)) {
          localSandboxState.whitelist.push(target);
        }
        output = `Added ${target} to the whitelist`;
      } else if (sub === 'remove' && target) {
        localSandboxState.whitelist = localSandboxState.whitelist.filter((u) => u.toLowerCase() !== target.toLowerCase());
        output = `Removed ${target} from the whitelist`;
      } else if (sub === 'list') {
        output = `There are ${localSandboxState.whitelist.length} whitelisted player(s): ${localSandboxState.whitelist.join(', ')}`;
      } else {
        output = 'Usage: /whitelist <on|off|list|add|remove>';
      }
      break;
    }
    case 'gamemode': {
      const mode = parts[1]?.toLowerCase() as ConnectedPlayer['gamemode'];
      const target = parts[2];
      if (mode && target) {
        const found = localSandboxState.players.find((p) => p.username.toLowerCase() === target.toLowerCase());
        if (found) found.gamemode = mode;
        output = `Set ${target}'s game mode to ${mode} Mode`;
      } else {
        output = `Updated game mode to ${mode || 'survival'}`;
      }
      break;
    }
    case 'op': {
      const target = parts[1];
      const found = localSandboxState.players.find((p) => p.username.toLowerCase() === (target || '').toLowerCase());
      if (found) found.isOp = true;
      output = `Made ${target || 'player'} a server operator`;
      break;
    }
    case 'deop': {
      const target = parts[1];
      const found = localSandboxState.players.find((p) => p.username.toLowerCase() === (target || '').toLowerCase());
      if (found) found.isOp = false;
      output = `Made ${target || 'player'} no longer a server operator`;
      break;
    }
    case 'kick':
    case 'ban': {
      const target = parts[1];
      localSandboxState.players = localSandboxState.players.filter(
        (p) => p.username.toLowerCase() !== (target || '').toLowerCase()
      );
      localSandboxState.playersOnline = localSandboxState.players.length;
      output = `${root === 'ban' ? 'Banned' : 'Kicked'} ${target || 'player'}`;
      break;
    }
    case 'gamerule': {
      const rule = parts[1];
      const val = parts[2]?.toLowerCase();
      if (rule === 'doDaylightCycle' || rule === 'advance_time' || rule === 'minecraft:advance_time') {
        if (val === 'true' || val === 'false') {
          localSandboxState.daylightCycle = val === 'true';
          output = `Gamerule ${rule} is now set to: ${localSandboxState.daylightCycle}`;
        } else {
          output = `Gamerule ${rule} is currently set to: ${localSandboxState.daylightCycle}`;
        }
      } else {
        output = val ? `Gamerule ${rule} is now set to: ${val}` : `Queried gamerule ${rule || ''}`;
      }
      break;
    }
    case 'effect': {
      const sub = parts[1]?.toLowerCase();
      const target = parts[2];
      const effectName = parts[3]?.toLowerCase() || '';
      if (sub === 'give' && target) {
        const found = localSandboxState.players.find((p) => p.username.toLowerCase() === target.toLowerCase());
        if (found) {
          if (effectName.includes('instant_health')) found.health = 20;
          if (effectName.includes('saturation')) found.food = 20;
        }
        output = `Applied effect ${effectName || 'status'} to ${target}`;
      } else {
        output = `Executed: /${cleanCmd}`;
      }
      break;
    }
    case 'save-all':
      output = 'Saved the game';
      break;
    case 'say': {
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
    }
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

  if (localSandboxState.logs.length > 150) {
    localSandboxState.logs = localSandboxState.logs.slice(-150);
  }

  return { success: true, response: output, logs: [...localSandboxState.logs] };
}

// ==========================================
// NATIVE ANDROID / SANDBOX TRANSPORT WRAPPER
// ==========================================

export async function safePostApi<T>(endpoint: string, payload: any): Promise<T> {
  // 1. Sandbox Mode runs 100% in-memory on device
  if (payload?.isSandbox) {
    if (endpoint.includes('/ping')) {
      return {
        online: localSandboxState.online,
        motd: localSandboxState.motd,
        pingMs: Math.floor(12 + Math.random() * 8),
        playersOnline: localSandboxState.players.length,
        playersMax: localSandboxState.playersMax,
        version: localSandboxState.version,
        samplePlayers: localSandboxState.players.map((p) => ({ name: p.username, id: p.uuid })),
        tps: localSandboxState.tps,
        memoryUsedMb: localSandboxState.memoryUsedMb,
        memoryMaxMb: localSandboxState.memoryMaxMb,
        cpuPercent: localSandboxState.cpuPercent,
        uptime: localSandboxState.uptime,
        weather: localSandboxState.weather,
        timeOfDay: localSandboxState.timeOfDay,
        timeTicks: localSandboxState.timeTicks,
        worldSpawn: localSandboxState.worldSpawn,
        resolvedHost: payload.host || payload.privateHost || 'smp.sandbox.internal',
        activeRoute: 'public',
      } as unknown as T;
    }

    if (endpoint.includes('/rcon')) {
      return processClientSandboxCommand(payload.command || '') as unknown as T;
    }

    if (endpoint.includes('/live-sync')) {
      return {
        players: [...localSandboxState.players],
        whitelist: [...localSandboxState.whitelist],
        whitelistEnabled: localSandboxState.whitelistEnabled,
        daylightCycle: localSandboxState.daylightCycle,
        daylightRule: 'doDaylightCycle',
        logs: [...localSandboxState.logs],
        worldSpawn: localSandboxState.worldSpawn,
        tps: localSandboxState.tps,
        timeTicks: localSandboxState.timeTicks,
        timeOfDay: localSandboxState.timeOfDay,
      } as unknown as T;
    }
  }

  // 2. Live Server -> Direct Native Android TCP via Capacitor Plugin
  if (!isNativeAndroid()) {
    return {
      online: false,
      success: false,
      error: 'Direct TCP/RCON requires the native Android APK runtime. Use Sandbox mode in browser preview.',
    } as unknown as T;
  }

  const serverId = payload.serverId ? String(payload.serverId) : undefined;
  const publicHost = String(payload.host || '').trim();
  const privateHost = String(payload.privateHost || '').trim();
  const candidates = buildHostCandidates(publicHost, privateHost);

  try {
    if (endpoint.includes('/ping')) {
      const port = Number(payload.port) || 25565;
      const { winner, pingResult } = await raceFirstOnlinePing(candidates, port);
      if (winner && serverId) {
        sessionHostMap.set(serverId, winner);
      } else if (!winner && serverId) {
        sessionHostMap.delete(serverId);
      }
      return pingResult as T;
    }

    if (endpoint.includes('/rcon')) {
      const rconPort = Number(payload.port) || 25575;
      const gamePort = Number(payload.gamePort) || 25565;
      const primary = await resolveSessionCandidate(serverId, publicHost, privateHost, gamePort);
      if (!primary) {
        return { success: false, error: 'No server host or LAN IP configured.' } as unknown as T;
      }

      const res = await MinecraftRcon.executeRcon({
        host: primary.host,
        port: rconPort,
        password: String(payload.password || ''),
        command: String(payload.command || ''),
        serverId,
      });

      if (res?.success) {
        return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
      }

      // If network failed (not an auth error), fail over to alternate configured host
      if (!res?.authFailed && candidates.length > 1) {
        const alternate = candidates.find((c) => c.host !== primary.host);
        if (alternate) {
          const altRes = await MinecraftRcon.executeRcon({
            host: alternate.host,
            port: rconPort,
            password: String(payload.password || ''),
            command: String(payload.command || ''),
            serverId,
          });
          if (altRes?.success) {
            if (serverId) sessionHostMap.set(serverId, alternate);
            return { ...altRes, resolvedHost: alternate.host, activeRoute: alternate.route } as T;
          }
        }
      }

      return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
    }

    if (endpoint.includes('/live-sync')) {
      const gamePort = Number(payload.port) || 25565;
      const rconPort = Number(payload.rconPort) || 25575;
      const primary = await resolveSessionCandidate(serverId, publicHost, privateHost, gamePort);
      if (!primary) {
        return { error: 'No server host or LAN IP configured.' } as unknown as T;
      }

      const res = await MinecraftRcon.liveSync({
        serverId,
        host: primary.host,
        port: gamePort,
        rconPort,
        rconPassword: payload.rconPassword ? String(payload.rconPassword) : '',
      });

      if (res?.rconConnected) {
        return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
      }

      // Fail over to alternate host if phone switched networks mid-session
      if (!res?.authFailed && candidates.length > 1) {
        const alternate = candidates.find((c) => c.host !== primary.host);
        if (alternate) {
          const altRes = await MinecraftRcon.liveSync({
            serverId,
            host: alternate.host,
            port: gamePort,
            rconPort,
            rconPassword: payload.rconPassword ? String(payload.rconPassword) : '',
          });
          if (altRes?.rconConnected || (Array.isArray(altRes?.players) && altRes.players.length > 0)) {
            if (serverId) sessionHostMap.set(serverId, alternate);
            return { ...altRes, resolvedHost: alternate.host, activeRoute: alternate.route } as T;
          }
        }
      }

      return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
    }

    return {
      online: false,
      success: false,
      error: `Unsupported native transport action: ${endpoint}`,
    } as unknown as T;
  } catch (err: any) {
    console.error('Native MinecraftRcon plugin call failed:', err);
    return {
      online: false,
      success: false,
      error: err?.message || 'Native Android TCP transport error.',
    } as unknown as T;
  }
}
