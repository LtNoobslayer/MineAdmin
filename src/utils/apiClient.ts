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

export const sandboxState = localSandboxState;
