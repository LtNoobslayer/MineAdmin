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
import { ConnectedPlayer, NetworkRoute } from '../types/minecraft';
import { localSandboxState } from './mockData';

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
    includeTime?: boolean;
    includePlayers?: boolean;
    includeTps?: boolean;
    includeWhitelist?: boolean;
    includeGamerule?: boolean;
    activeWorld?: string;
    is26Plus?: boolean;
  }): Promise<any>;
  inspectPlayer(options: {
    host: string;
    port: number;
    password: string;
    username: string;
  }): Promise<any>;
  clearLogs(options: { serverId: string }): Promise<{ success: boolean }>;
  exportConfigFile(options: {
    filename: string;
    content: string;
  }): Promise<{ saved: boolean; cancelled?: boolean; error?: string }>;
  checkBiometricAvailability(): Promise<{
    available: boolean;
    status: string;
    label: string;
  }>;
  authenticateBiometric(options?: {
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<{
    authenticated: boolean;
    cancelled?: boolean;
    unavailable?: boolean;
    errorCode?: number;
    error?: string;
  }>;
}

const MinecraftRcon = registerPlugin<MinecraftRconPluginInterface>('MinecraftRcon');

export async function exportConfigNative(
  filename: string,
  content: string
): Promise<{ saved: boolean; cancelled?: boolean; error?: string }> {
  return MinecraftRcon.exportConfigFile({ filename, content });
}

export async function getBiometricAvailability(): Promise<{
  available: boolean;
  status: string;
  label: string;
}> {
  if (!isNativeAndroid()) {
    return {
      available: false,
      status: 'native_only',
      label: 'Available in Android APK',
    };
  }
  try {
    return await MinecraftRcon.checkBiometricAvailability();
  } catch (err: any) {
    return {
      available: false,
      status: 'unavailable',
      label: err?.message || 'Biometric unlock unavailable',
    };
  }
}

export async function promptBiometricUnlock(options?: {
  title?: string;
  subtitle?: string;
  negativeButtonText?: string;
}): Promise<{
  authenticated: boolean;
  cancelled?: boolean;
  unavailable?: boolean;
  errorCode?: number;
  error?: string;
}> {
  if (!isNativeAndroid()) {
    return {
      authenticated: false,
      unavailable: true,
      error: 'Biometric unlock requires the native Android app.',
    };
  }
  try {
    return await MinecraftRcon.authenticateBiometric(options || {});
  } catch (err: any) {
    return {
      authenticated: false,
      error: err?.message || 'Biometric authentication failed.',
    };
  }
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

export const sandboxState = localSandboxState;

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
      // Handle bare `/time` (all dimensions), `/time <world>`, `/time <action> [val] [world]`, and `/time of <clock> <action> [val]`
      if (parts.length === 1) {
        output = [
          `world: ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})`,
          `world_nether: ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})`,
          `world_the_end: ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})`,
        ].join('\n');
        break;
      }

      const subArg = parts[1]?.toLowerCase();
      const timeActions = new Set(['set', 'add', 'query', 'pause', 'resume', 'rate', 'of']);
      if (parts.length === 2 && !timeActions.has(subArg)) {
        output = `The current time in ${parts[1]} is ${localSandboxState.timeTicks} ticks (${localSandboxState.timeOfDay})`;
        break;
      }

      const hasOf = subArg === 'of';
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
      const validWeather = new Set(['clear', 'rain', 'thunder']);
      const arg1 = parts[1]?.toLowerCase() || '';
      const arg2 = parts[2]?.toLowerCase() || '';
      const w = validWeather.has(arg1) ? arg1 : validWeather.has(arg2) ? arg2 : '';
      const worldNote = !validWeather.has(arg1) && parts[1] ? ` in ${parts[1]}` : '';
      if (w) {
        localSandboxState.weather = w as any;
        output = `Set the weather to ${w}${worldNote}`;
      } else {
        output = 'Usage: /weather [world] <clear|rain|thunder>';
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

    if (endpoint.includes('/inspect-player')) {
      const targetName = String(payload.username || '').toLowerCase();
      const found = localSandboxState.players.find(
        (p) => p.username.toLowerCase() === targetName
      );
      return {
        success: true,
        supported: Boolean(found),
        player: found ? { ...found } : {},
      } as unknown as T;
    }

    if (endpoint.includes('/rcon')) {
      return processClientSandboxCommand(payload.command || '') as unknown as T;
    }

    if (endpoint.includes('/live-sync')) {
      return {
        ...(payload.includePlayers ? { players: [...localSandboxState.players] } : {}),
        ...(payload.includeWhitelist
          ? {
              whitelist: [...localSandboxState.whitelist],
              whitelistEnabled: localSandboxState.whitelistEnabled,
            }
          : {}),
        ...(payload.includeGamerule
          ? {
              daylightCycle: localSandboxState.daylightCycle,
              daylightRule: 'doDaylightCycle',
            }
          : {}),
        logs: [...localSandboxState.logs],
        worldSpawn: localSandboxState.worldSpawn,
        ...(payload.includeTps ? { tps: localSandboxState.tps } : {}),
        ...(payload.includeTime
          ? {
              timeTicks: localSandboxState.timeTicks,
              timeOfDay: localSandboxState.timeOfDay,
            }
          : {}),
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

    if (endpoint.includes('/inspect-player')) {
      const rconPort = Number(payload.port) || 25575;
      const gamePort = Number(payload.gamePort) || 25565;
      const primary = await resolveSessionCandidate(serverId, publicHost, privateHost, gamePort);
      if (!primary) {
        return { success: false, error: 'No server host or LAN IP configured.' } as unknown as T;
      }

      const res = await MinecraftRcon.inspectPlayer({
        host: primary.host,
        port: rconPort,
        password: String(payload.password || ''),
        username: String(payload.username || ''),
      });

      if (res?.success) {
        return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
      }

      if (!res?.authFailed && candidates.length > 1) {
        const alternate = candidates.find((c) => c.host !== primary.host);
        if (alternate) {
          const altRes = await MinecraftRcon.inspectPlayer({
            host: alternate.host,
            port: rconPort,
            password: String(payload.password || ''),
            username: String(payload.username || ''),
          });
          if (altRes?.success) {
            if (serverId) sessionHostMap.set(serverId, alternate);
            return { ...altRes, resolvedHost: alternate.host, activeRoute: alternate.route } as T;
          }
        }
      }

      return { ...res, resolvedHost: primary.host, activeRoute: primary.route } as T;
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
        includeTime: Boolean(payload.includeTime),
        includePlayers: Boolean(payload.includePlayers),
        includeTps: Boolean(payload.includeTps),
        includeWhitelist: Boolean(payload.includeWhitelist),
        includeGamerule: Boolean(payload.includeGamerule),
        activeWorld: payload.activeWorld ? String(payload.activeWorld) : undefined,
        is26Plus: Boolean(payload.is26Plus),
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
            includeTime: Boolean(payload.includeTime),
            includePlayers: Boolean(payload.includePlayers),
            includeTps: Boolean(payload.includeTps),
            includeWhitelist: Boolean(payload.includeWhitelist),
            includeGamerule: Boolean(payload.includeGamerule),
            activeWorld: payload.activeWorld ? String(payload.activeWorld) : undefined,
            is26Plus: Boolean(payload.is26Plus),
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
