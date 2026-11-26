/**
 * Local Sandbox Simulator Seed State
 *
 * Extracted from apiClient.ts so the offline sandbox demo state stays cleanly
 * separated from native Android Capacitor TCP/RCON transport logic.
 */

import { ConnectedPlayer, ConsoleLogEntry } from '../types/minecraft';

export interface SandboxState {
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

export const localSandboxState: SandboxState = {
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
