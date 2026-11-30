/**
 * Minecraft Server Management Types
 */

export type NetworkRoute = 'private' | 'public';

export interface MinecraftServer {
  id: string;
  name: string;
  host: string;
  privateHost?: string;
  activeHost?: string;
  activeRoute?: NetworkRoute;
  port: number;
  rconPort: number;
  rconPassword?: string;
  isVaultProtected?: boolean;
  isSandbox: boolean;
  notes?: string;
  worldSpawn?: { x: number; y: number; z: number } | null;
  worldNames?: string[];
  activeWorld?: string;
  autoApplyWorldContext?: boolean;
  minecraftVersion?: string;
  cachedStatus?: ServerStatus;
  lastChecked?: string;
}

export interface ServerStatus {
  online: boolean;
  motd: string;
  rawMotd?: any;
  pingMs: number;
  playersOnline: number;
  playersMax: number;
  version: string;
  protocol?: number;
  favicon?: string;
  resolvedHost?: string;
  activeRoute?: NetworkRoute;
  samplePlayers?: Array<{ name: string; id: string }>;
  worldSpawn?: { x: number; y: number; z: number } | null;
  error?: string;
  tps?: number;
  memoryUsedMb?: number;
  memoryMaxMb?: number;
  cpuPercent?: number;
  uptime?: string;
  weather?: 'clear' | 'rain' | 'thunder';
  timeOfDay?: 'day' | 'noon' | 'sunset' | 'night' | 'midnight';
  timeTicks?: number;
}

export interface ConnectedPlayer {
  uuid: string;
  username: string;
  ping?: number;
  gamemode?: 'survival' | 'creative' | 'adventure' | 'spectator';
  isOp?: boolean;
  dimension?: 'overworld' | 'the_nether' | 'the_end' | (string & {});
  coordinates?: { x: number; y: number; z: number };
  health?: number; // 0 to 20
  food?: number;   // 0 to 20
  joinedAt: string;
  isMuted?: boolean;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'CHAT' | 'COMMAND';
  text: string;
  source: 'server' | 'admin' | 'player';
}

export interface AdminMacro {
  id: string;
  label: string;
  command: string;
  category: 'management' | 'world' | 'broadcast' | 'moderation';
  icon: string;
  description: string;
  isDestructive?: boolean;
}

export interface DestructiveCommandCheck {
  isDestructive: boolean;
  title: string;
  warning: string;
  impactLevel: 'CRITICAL' | 'HIGH';
  targetEntity?: string;
  requireDoubleConfirm?: boolean;
  targetLabel?: string;
  secondConfirmTitle?: string;
  secondConfirmWarning?: string;
  secondConfirmButtonLabel?: string;
}

export interface AutocompleteSuggestion {
  text: string;
  displayText: string;
  description: string;
  syntax?: string;
  category?: 'command' | 'subcommand' | 'player' | 'argument' | 'world';
  requiresWorldContext?: boolean;
}
