import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal,
  Users,
  Activity,
  Zap,
  Shield,
  Wifi,
  Send,
  RefreshCw,
  Sun,
  CloudRain,
  CloudLightning,
  Clock,
  Cpu,
  HardDrive,
  ChevronUp,
  ChevronDown,
  Trash2,
  Copy,
  Check,
  Megaphone,
  UserPlus,
  Play,
  RotateCcw,
  Server as ServerIcon,
  MapPin,
  Edit2,
  Lock,
  User,
  Compass,
  Plus,
  X,
} from 'lucide-react';
import {
  MinecraftServer,
  ConnectedPlayer,
  ConsoleLogEntry,
  AdminMacro,
  AutocompleteSuggestion,
} from '../types/minecraft';
import { MinecraftFormattedText } from '../utils/minecraftColors';
import {
  getCommandSuggestions,
  applyWorldContextToCommand,
  translateConsoleCommand,
  commandNeedsWorldContext,
  getNormalizedWorlds,
  parseMinecraftVersion,
  versionAtLeast,
  DEFAULT_WORLD_NAMES,
} from '../utils/commandAutocomplete';
import { checkDestructiveCommand } from '../utils/destructiveGuard';
import { decryptSecret, isEncryptedSecret } from '../utils/cryptoVault';
import { safePostApi } from '../utils/apiClient';

interface ServerDetailViewProps {
  server: MinecraftServer;
  defaultTab?: string;
  onTabChange?: (tab: string) => void;
  onExecuteCommand: (command: string) => Promise<string | void>;
  onTriggerDestructiveCommand: (command: string) => void;
  onSelectPlayer: (player: ConnectedPlayer) => void;
  onOpenBroadcast: () => void;
  onRefresh: () => void;
  onUpdateServer?: (updatedServer: MinecraftServer) => void;
  onUpdateServerMetadata?: (updatedServer: MinecraftServer) => void;
  onRouteResolved?: (serverId: string, resolvedHost: string, activeRoute?: 'private' | 'public') => void;
  destructiveGuardEnabled?: boolean;
  lastExecutedCommand?: { serverId: string; command: string; ts: number } | null;
  lastInspectedPlayer?: {
    serverId: string;
    player: Partial<ConnectedPlayer> & { username: string };
    ts: number;
  } | null;
  isRefreshing?: boolean;
}

export const ServerDetailView: React.FC<ServerDetailViewProps> = ({
  server,
  defaultTab = 'overview',
  onTabChange,
  onExecuteCommand,
  onTriggerDestructiveCommand,
  onSelectPlayer,
  onOpenBroadcast,
  onRefresh,
  onUpdateServer,
  onUpdateServerMetadata,
  onRouteResolved,
  destructiveGuardEnabled = true,
  lastExecutedCommand,
  lastInspectedPlayer,
  isRefreshing,
}) => {
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const handleTabSelect = (tab: string) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };
  const [commandInput, setCommandInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [localHistory, setLocalHistory] = useState<string[]>([
    '/list',
    '/tps',
    '/weather clear',
    '/time set day',
  ]);

  // Terminal log filter & state
  const [logFilter, setLogFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR' | 'CHAT'>('ALL');
  const [isAutoScroll, setIsAutoScroll] = useState(true);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const consoleBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Live state for connected players, console logs, whitelist, world spawn, TPS, and time
  const [sandboxData, setSandboxData] = useState<{
    players: ConnectedPlayer[];
    logs: ConsoleLogEntry[];
    whitelist: string[];
    whitelistEnabled: boolean;
    daylightCycle: boolean | null;
    daylightRule: 'doDaylightCycle' | 'advance_time' | null;
    worldSpawn?: { x: number; y: number; z: number } | null;
    tps?: number | null;
    timeTicks?: number | null;
    timeOfDay?: string | null;
  }>({
    players: [],
    logs: [],
    whitelist: [],
    whitelistEnabled: true,
    daylightCycle: null,
    daylightRule: null,
    worldSpawn: server.worldSpawn || server.cachedStatus?.worldSpawn || null,
    tps: server.cachedStatus?.tps || null,
    timeTicks: server.cachedStatus?.timeTicks || null,
    timeOfDay: server.cachedStatus?.timeOfDay || null,
  });

  const [copiedLogId, setCopiedLogId] = useState<string | null>(null);
  const [newWhitelistPlayer, setNewWhitelistPlayer] = useState('');

  // Editable World Spawn State
  const [isEditingSpawn, setIsEditingSpawn] = useState(false);
  const [spawnX, setSpawnX] = useState('');
  const [spawnY, setSpawnY] = useState('');
  const [spawnZ, setSpawnZ] = useState('');
  const [alsoSendSetWorldSpawn, setAlsoSendSetWorldSpawn] = useState(false);
  const [spawnSavedNotice, setSpawnSavedNotice] = useState(false);

  // Console World / Dimension Designation State
  const [isAddingWorld, setIsAddingWorld] = useState(false);
  const [quickWorldInput, setQuickWorldInput] = useState('');

  const status = server.cachedStatus;
  const designatedWorlds = getNormalizedWorlds(server.worldNames, server.activeWorld);
  const activeWorld =
    server.activeWorld && designatedWorlds.includes(server.activeWorld)
      ? server.activeWorld
      : designatedWorlds[0] || DEFAULT_WORLD_NAMES[0];
  const autoApplyWorld = server.autoApplyWorldContext ?? true;

  const persistServerMeta = (updated: MinecraftServer) => {
    if (onUpdateServerMetadata) {
      onUpdateServerMetadata(updated);
    } else if (onUpdateServer) {
      onUpdateServer(updated);
    }
  };

  const handleSelectActiveWorld = (world: string) => {
    persistServerMeta({
      ...server,
      worldNames: designatedWorlds,
      activeWorld: world,
      autoApplyWorldContext: autoApplyWorld,
    });
  };

  const handleToggleAutoWorld = () => {
    persistServerMeta({
      ...server,
      worldNames: designatedWorlds,
      activeWorld,
      autoApplyWorldContext: !autoApplyWorld,
    });
  };

  const handleAddDesignatedWorld = (candidate?: string) => {
    const val = (candidate ?? quickWorldInput).trim();
    if (!val) return;
    const nextList = designatedWorlds.some((w) => w.toLowerCase() === val.toLowerCase())
      ? designatedWorlds
      : [...designatedWorlds, val];
    persistServerMeta({
      ...server,
      worldNames: nextList,
      activeWorld: val,
      autoApplyWorldContext: autoApplyWorld,
    });
    if (candidate === undefined) {
      setQuickWorldInput('');
      setIsAddingWorld(false);
    }
  };

  const handleRemoveDesignatedWorld = (target: string) => {
    if (designatedWorlds.length <= 1) return;
    const nextList = designatedWorlds.filter((w) => w !== target);
    const nextActive = activeWorld === target ? nextList[0] : activeWorld;
    persistServerMeta({
      ...server,
      worldNames: nextList,
      activeWorld: nextActive,
      autoApplyWorldContext: autoApplyWorld,
    });
  };

  const prepareWorldAwareCommand = (cmd: string) =>
    applyWorldContextToCommand(cmd, {
      activeWorld,
      autoApply: autoApplyWorld,
      version: status?.version,
      protocol: status?.protocol,
      manualVersion: server.minecraftVersion,
      worlds: designatedWorlds,
    });

  // Fetch live state for BOTH sandbox and live servers (strictly event-driven, zero continuous polling)
  const fetchServerDetails = async (options?: {
    includeTime?: boolean;
    includePlayers?: boolean;
    includeTps?: boolean;
    includeWhitelist?: boolean;
    includeGamerule?: boolean;
  }) => {
    try {
      setIsSyncingLive(true);
      let effectivePassword = server.rconPassword || '';
      if (isEncryptedSecret(effectivePassword)) {
        effectivePassword = await decryptSecret(effectivePassword);
      }

      const currentVersion = parseMinecraftVersion(
        status?.version,
        status?.protocol,
        server.minecraftVersion
      );

      const data = await safePostApi<any>('/api/minecraft/live-sync', {
        serverId: server.id,
        host: server.host,
        privateHost: server.privateHost,
        port: server.port,
        rconPort: server.rconPort,
        rconPassword: effectivePassword,
        isSandbox: server.isSandbox,
        includeTime: Boolean(options?.includeTime),
        includePlayers: Boolean(options?.includePlayers),
        includeTps: Boolean(options?.includeTps),
        includeWhitelist: Boolean(options?.includeWhitelist),
        includeGamerule: Boolean(options?.includeGamerule),
        activeWorld,
        is26Plus: versionAtLeast(currentVersion, '26.1'),
      });

      if (data && data.resolvedHost && (data.resolvedHost !== server.activeHost || data.activeRoute !== server.activeRoute)) {
        onRouteResolved?.(server.id, data.resolvedHost, data.activeRoute);
      }

      if (data && !data.error) {
        setSandboxData((prev) => {
          const prevPlayersByName = new Map(
            prev.players.map((p) => [p.username.toLowerCase(), p])
          );
          const nextPlayers = Array.isArray(data.players)
            ? (data.players as ConnectedPlayer[]).map((incoming) => {
                const existing = prevPlayersByName.get(incoming.username.toLowerCase());
                if (!existing) return incoming;
                return {
                  ...existing,
                  ...incoming,
                  gamemode: incoming.gamemode ?? existing.gamemode,
                  dimension: incoming.dimension ?? existing.dimension,
                  coordinates: incoming.coordinates ?? existing.coordinates,
                  health: incoming.health ?? existing.health,
                  food: incoming.food ?? existing.food,
                  isOp: incoming.isOp ?? existing.isOp,
                  ping: incoming.ping ?? existing.ping,
                };
              })
            : prev.players;

          return {
            players: nextPlayers,
            whitelist: Array.isArray(data.whitelist) ? data.whitelist : prev.whitelist,
            whitelistEnabled: data.whitelistEnabled !== undefined ? data.whitelistEnabled : prev.whitelistEnabled,
            daylightCycle: data.daylightCycle !== undefined ? data.daylightCycle : prev.daylightCycle,
            daylightRule: data.daylightRule === 'advance_time' || data.daylightRule === 'doDaylightCycle'
              ? data.daylightRule
              : prev.daylightRule,
            logs: Array.isArray(data.logs) && data.logs.length > 0 ? data.logs : prev.logs,
            worldSpawn: data.worldSpawn !== undefined ? data.worldSpawn : prev.worldSpawn,
            tps: data.tps !== undefined ? data.tps : prev.tps,
            timeTicks: data.timeTicks !== undefined ? data.timeTicks : prev.timeTicks,
            timeOfDay: data.timeOfDay !== undefined ? data.timeOfDay : prev.timeOfDay,
          };
        });
      }
    } catch (err) {
      console.error('Failed to sync live server details', err);
    } finally {
      setIsSyncingLive(false);
    }
  };

  const prevTabRef = useRef<string>(activeTab);
  const activeTabRef = useRef<string>(activeTab);
  const isFirstSyncRef = useRef<boolean>(true);
  activeTabRef.current = activeTab;

  useEffect(() => {
    isFirstSyncRef.current = true;
    prevTabRef.current = activeTab;
    setSandboxData((prev) => ({ ...prev, daylightRule: null }));
    fetchServerDetails({
      includeTime: activeTab === 'overview',
      includePlayers: true,
      includeTps: true,
      includeWhitelist: activeTab === 'whitelist',
      includeGamerule: activeTab === 'macros',
    });

    const handleFocusSync = () => {
      if (document.visibilityState === 'visible') {
        const tab = activeTabRef.current;
        fetchServerDetails({
          includeTime: tab === 'overview',
          includePlayers: true,
          includeTps: true,
          includeWhitelist: tab === 'whitelist',
          includeGamerule: tab === 'macros',
        });
      }
    };
    document.addEventListener('visibilitychange', handleFocusSync);

    return () => {
      document.removeEventListener('visibilitychange', handleFocusSync);
    };
  }, [server.id, server.isSandbox, server.host, server.privateHost, server.rconPort]);

  useEffect(() => {
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      prevTabRef.current = activeTab;
      return;
    }
    const prev = prevTabRef.current;
    prevTabRef.current = activeTab;
    if (activeTab === prev) return;

    fetchServerDetails({
      includeTime: activeTab === 'overview',
      includeTps: activeTab === 'overview',
      includePlayers: activeTab === 'players',
      includeGamerule: activeTab === 'macros',
      includeWhitelist: activeTab === 'whitelist',
    });
  }, [activeTab]);

  useEffect(() => {
    if (!lastExecutedCommand || lastExecutedCommand.serverId !== server.id) return;
    const cleanCmd = lastExecutedCommand.command.trim();
    const isTimeCommand = /^\/?(?:execute\b.*\brun\s+)?time\b/i.test(cleanCmd);
    const isPlayerCommand = /^\/?(?:execute\b.*\brun\s+)?(?:list|kick|ban|ban-ip|pardon|op|deop|gamemode|effect|kill)\b/i.test(cleanCmd);
    const isWhitelistCommand = /^\/?(?:execute\b.*\brun\s+)?whitelist\b/i.test(cleanCmd);
    const isGameruleCommand = /^\/?(?:execute\b.*\brun\s+)?gamerule\b/i.test(cleanCmd);
    const isTpsCommand = /^\/?(?:tps|forge\s+tps|neoforge\s+tps|tick\s+query)\b/i.test(cleanCmd);

    const timer = window.setTimeout(() => {
      fetchServerDetails({
        includeTime: isTimeCommand,
        includePlayers: isPlayerCommand,
        includeWhitelist: isWhitelistCommand,
        includeGamerule: isGameruleCommand,
        includeTps: isTpsCommand,
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [lastExecutedCommand, server.id]);

  useEffect(() => {
    if (!lastInspectedPlayer || lastInspectedPlayer.serverId !== server.id) return;
    const targetName = lastInspectedPlayer.player.username.toLowerCase();
    setSandboxData((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.username.toLowerCase() === targetName
          ? { ...p, ...lastInspectedPlayer.player }
          : p
      ),
    }));
  }, [lastInspectedPlayer, server.id]);

  // Execute command and immediately append command & response to the active console logs
  const executeAndLog = async (cmd: string) => {
    const cleanCmd = cmd.trim();
    if (!cleanCmd) return;
    const now = new Date().toTimeString().split(' ')[0];

    // Optimistically show sent command in terminal
    setSandboxData((prev) => ({
      ...prev,
      logs: [
        ...prev.logs,
        {
          id: 'local_cmd_' + Date.now(),
          timestamp: now,
          level: 'COMMAND',
          text: cleanCmd.startsWith('/') || cleanCmd.startsWith('?') ? cleanCmd : `/${cleanCmd}`,
          source: 'admin',
        },
      ],
    }));

    const response = await onExecuteCommand(cleanCmd);
    if (response) {
      const lines = String(response).split('\n');
      setSandboxData((prev) => ({
        ...prev,
        logs: [
          ...prev.logs,
          ...lines.filter(Boolean).map((line) => ({
            id: 'local_resp_' + Math.random().toString(36).substring(2, 9),
            timestamp: new Date().toTimeString().split(' ')[0],
            level: 'INFO' as const,
            text: line,
            source: 'server' as const,
          })),
        ],
      }));
    }
  };

  // Auto-scroll terminal
  useEffect(() => {
    if (isAutoScroll && activeTab === 'console') {
      consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [sandboxData.logs, activeTab, isAutoScroll]);

  // Autocomplete calculation (version-aware + designated world names)
  const onlinePlayerNames = sandboxData.players.map((p) => p.username);
  const { suggestions, resolvedVersion } = getCommandSuggestions(commandInput, {
    onlinePlayers: onlinePlayerNames,
    version: status?.version,
    protocol: status?.protocol,
    manualVersion: server.minecraftVersion,
    worlds: designatedWorlds,
    activeWorld,
  });

  const consoleTranslation = translateConsoleCommand(commandInput);
  const liveWorldPreview = prepareWorldAwareCommand(consoleTranslation.command);
  const needsWorldHint =
    commandInput.trim().length > 1 && commandNeedsWorldContext(commandInput, designatedWorlds);

  // Command submission
  const handleSendCommand = (cmdToSend?: string) => {
    const raw = cmdToSend !== undefined ? cmdToSend : commandInput;
    const trimmedCmd = raw.trim();
    if (!trimmedCmd) return;

    const translated = translateConsoleCommand(trimmedCmd);
    const prepared = prepareWorldAwareCommand(translated.command);
    const finalCmd = prepared.command;

    // Check if it's destructive first when safety guard is enabled
    const check = checkDestructiveCommand(finalCmd);
    if (destructiveGuardEnabled && check.isDestructive) {
      onTriggerDestructiveCommand(finalCmd);
    } else {
      executeAndLog(finalCmd);
    }

    // Update command history with the executed command
    setLocalHistory((prev) => [...prev.filter((c) => c !== trimmedCmd), trimmedCmd]);
    setHistoryIndex(null);
    setCommandInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendCommand();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (suggestions.length > 0) {
        applySuggestion(suggestions[0]);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (localHistory.length === 0) return;
      const nextIdx = historyIndex === null ? localHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setCommandInput(localHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === null) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= localHistory.length) {
        setHistoryIndex(null);
        setCommandInput('');
      } else {
        setHistoryIndex(nextIdx);
        setCommandInput(localHistory[nextIdx]);
      }
    }
  };

  const applySuggestion = (s: AutocompleteSuggestion) => {
    const parts = commandInput.split(/\s+/);
    if (parts.length <= 1) {
      setCommandInput(s.text + ' ');
    } else {
      parts[parts.length - 1] = s.text;
      setCommandInput(parts.join(' ') + ' ');
    }
    inputRef.current?.focus();
  };

  const copyLogText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLogId(id);
    setTimeout(() => setCopiedLogId(null), 2000);
  };

  const isOnline = status?.online ?? false;
  const effectiveWorldSpawn = sandboxData.worldSpawn ?? server.worldSpawn ?? status?.worldSpawn ?? null;
  const effectiveTps = sandboxData.tps ?? status?.tps ?? null;
  const effectiveTimeTicks = sandboxData.timeTicks ?? status?.timeTicks ?? null;
  const effectiveTimeOfDay = sandboxData.timeOfDay ?? status?.timeOfDay ?? null;
  const effectiveDaylightRule: 'doDaylightCycle' | 'advance_time' =
    sandboxData.daylightRule ?? (versionAtLeast(resolvedVersion, '1.21.11') ? 'advance_time' : 'doDaylightCycle');

  const startEditSpawn = () => {
    if (effectiveWorldSpawn) {
      setSpawnX(String(effectiveWorldSpawn.x));
      setSpawnY(String(effectiveWorldSpawn.y));
      setSpawnZ(String(effectiveWorldSpawn.z));
    } else {
      setSpawnX('');
      setSpawnY('');
      setSpawnZ('');
    }
    setIsEditingSpawn(true);
  };

  const saveSpawnPoint = () => {
    let newSpawn: { x: number; y: number; z: number } | null = null;
    if (
      spawnX.trim() !== '' &&
      spawnY.trim() !== '' &&
      spawnZ.trim() !== '' &&
      !isNaN(Number(spawnX)) &&
      !isNaN(Number(spawnY)) &&
      !isNaN(Number(spawnZ))
    ) {
      newSpawn = {
        x: Math.round(Number(spawnX)),
        y: Math.round(Number(spawnY)),
        z: Math.round(Number(spawnZ)),
      };
    }

    setSandboxData((prev) => ({ ...prev, worldSpawn: newSpawn }));
    if (onUpdateServer) {
      onUpdateServer({
        ...server,
        worldSpawn: newSpawn,
        cachedStatus: {
          ...server.cachedStatus,
          worldSpawn: newSpawn,
        } as any,
      });
    }

    if (alsoSendSetWorldSpawn && newSpawn) {
      const preparedSpawn = prepareWorldAwareCommand(
        `/setworldspawn ${newSpawn.x} ${newSpawn.y} ${newSpawn.z}`
      );
      executeAndLog(preparedSpawn.command);
    }

    setIsEditingSpawn(false);
    setSpawnSavedNotice(true);
    setTimeout(() => setSpawnSavedNotice(false), 3000);
  };

  const clearSpawnPoint = () => {
    setSandboxData((prev) => ({ ...prev, worldSpawn: null }));
    if (onUpdateServer) {
      onUpdateServer({
        ...server,
        worldSpawn: null,
      });
    }
    setIsEditingSpawn(false);
    setSpawnSavedNotice(true);
    setTimeout(() => setSpawnSavedNotice(false), 3000);
  };

  // Filter logs
  const filteredLogs = sandboxData.logs.filter((log) => {
    if (logFilter === 'ALL') return true;
    return log.level === logFilter;
  });

  return (
    <div className="w-full flex flex-col pb-8">
      {/* Server Header Banner */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                isOnline ? 'bg-emerald-400 shadow-md shadow-emerald-400/50' : 'bg-red-500 shadow-md shadow-red-500/50'
              }`}
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{server.name}</h1>
                {server.isSandbox && (
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded">
                    Sandbox Demo
                  </span>
                )}
                {Boolean(server.rconPassword || server.isVaultProtected) && (
                  <span
                    className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded"
                    title="Credentials encrypted with on-device AES-256-GCM vault"
                  >
                    <Lock className="w-3 h-3 text-emerald-400" />
                    <span>AES-256 Vault</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>
                  {server.activeHost || server.host || server.privateHost}:{server.port} · RCON: {server.rconPort}
                </span>
                {!server.isSandbox && server.host && server.privateHost && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded border ${
                      (server.activeRoute || server.cachedStatus?.activeRoute) === 'private'
                        ? 'text-cyan-300 bg-cyan-950/60 border-cyan-800/60'
                        : 'text-emerald-300 bg-emerald-950/60 border-emerald-800/60'
                    }`}
                  >
                    {(server.activeRoute || server.cachedStatus?.activeRoute) === 'private' ? 'LAN Route' : 'Public Route'}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar & Refresh (no horizontal scroll) */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="flex-1 sm:flex-initial grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-4 text-xs font-mono bg-slate-950/60 border border-slate-800 px-3 sm:px-3.5 py-2 rounded-xl">
              <div>
                <span className="text-slate-500 block text-[10px]">PLAYERS</span>
                <span className="text-slate-200 font-bold tabular-nums">
                  {isOnline ? `${sandboxData.players.length || status?.playersOnline || 0} / ${status?.playersMax ?? 0}` : '0 / 0'}
                </span>
              </div>
              <div className="hidden sm:block w-px h-6 bg-slate-800 shrink-0" />
              <div>
                <span className="text-slate-500 block text-[10px]">TPS</span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {effectiveTps !== null && effectiveTps !== undefined ? effectiveTps.toFixed(2) : '--'}
                </span>
              </div>
              <div className="hidden sm:block w-px h-6 bg-slate-800 shrink-0" />
              <div>
                <span className="text-slate-500 block text-[10px]">VERSION</span>
                <span className="text-slate-200 font-bold truncate max-w-[120px] block">
                  {status?.version || '--'}
                </span>
              </div>
              <div className="hidden sm:block w-px h-6 bg-slate-800 shrink-0" />
              <div>
                <span className="text-slate-500 block text-[10px]">LATENCY</span>
                <span className="text-cyan-400 font-bold tabular-nums">
                  {status?.pingMs !== undefined ? `${status.pingMs}ms` : '--'}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onRefresh();
                fetchServerDetails({
                  includeTime: true,
                  includePlayers: true,
                  includeTps: true,
                  includeWhitelist: true,
                  includeGamerule: true,
                });
              }}
              disabled={isRefreshing}
              className={`p-2.5 shrink-0 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700 ${
                isRefreshing ? 'animate-spin text-emerald-400' : ''
              }`}
              title="Refresh telemetry"
              aria-label="Refresh telemetry"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Stacked Navigation List (unified single top-to-bottom view, zero horizontal scroll) */}
      <div className="bg-slate-950/95 border-b border-slate-800/80 px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-col md:grid md:grid-cols-5 gap-1.5 md:gap-2">
          {[
            { id: 'overview', label: 'Status & Metrics', icon: Activity },
            { id: 'console', label: 'RCON Console', icon: Terminal, count: sandboxData.logs.length },
            { id: 'players', label: 'Connected Players', icon: Users, count: sandboxData.players.length },
            { id: 'macros', label: 'Admin Macros', icon: Zap },
            { id: 'whitelist', label: 'Whitelist', icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabSelect(tab.id)}
                className={`w-full flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-all border ${
                  isActive
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                    : 'bg-slate-900/70 border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[11px] font-mono tabular-nums shrink-0 ${
                      isActive ? 'text-emerald-100' : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 pt-4 sm:pt-5">
        {/* ========================================== */}
        {/* TAB 1: OVERVIEW & STATUS TELEMETRY         */}
        {/* ========================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-5 animate-fade-in">
            {/* MOTD Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
              <span className="text-xs text-slate-400 font-semibold block mb-2">Message of the Day (MOTD)</span>
              <div className="p-3.5 bg-slate-950 border border-slate-800/90 rounded-xl font-mono text-sm leading-relaxed">
                <MinecraftFormattedText text={status?.motd || 'A Minecraft Server'} />
              </div>
            </div>

            {/* Performance KPI Grid - Consistent Across All Server Types */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {/* Card 1: Server Software & Version (Always Shown) */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Server Software</span>
                  <ServerIcon className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-lg sm:text-xl font-bold font-mono text-white truncate">
                  {status?.version || '--'}
                </div>
                <span className="text-[11px] text-slate-500">
                  {status?.protocol ? `Protocol ${status.protocol}` : 'Standard TCP Handshake'}
                </span>
              </div>

              {/* Card 2: Ticks Per Second (Always Shown) */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Ticks Per Second</span>
                  <Activity className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                  {effectiveTps !== null && effectiveTps !== undefined ? effectiveTps.toFixed(2) : '--'}
                </div>
                <span className="text-[11px] text-slate-500">
                  {effectiveTps !== null && effectiveTps !== undefined ? 'Target: 20.00 TPS' : 'Awaiting RCON /tick poll'}
                </span>
              </div>

              {/* Card 3: Network Latency */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Network Latency</span>
                  <Wifi className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-cyan-400 tabular-nums">
                  {status?.pingMs !== undefined ? `${status.pingMs}ms` : '--'}
                </div>
                <span className="text-[11px] text-slate-500">Measured TCP handshake ping</span>
              </div>

              {/* Card 4: Connected Players */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Online Player Load</span>
                  <Users className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-slate-200 tabular-nums">
                  {sandboxData.players.length || status?.playersOnline || 0}
                  <span className="text-sm text-slate-500 ml-1">/ {status?.playersMax ?? 0}</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div
                    className="bg-purple-500 h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round(((sandboxData.players.length || status?.playersOnline || 0) / (status?.playersMax || 1)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Optional live telemetry - only rendered if actually reported */}
              {status?.memoryUsedMb !== undefined && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-xs font-medium">Memory Allocation</span>
                    <HardDrive className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-200 tabular-nums">
                    {Math.round(status.memoryUsedMb / 1024)}GB <span className="text-sm text-slate-400">/ {Math.round((status.memoryMaxMb || 8192) / 1024)}GB</span>
                  </div>
                  <div className="w-full bg-slate-950 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-cyan-500 h-full rounded-full transition-all"
                      style={{ width: `${Math.round((status.memoryUsedMb / (status.memoryMaxMb || 8192)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {status?.cpuPercent !== undefined && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-xs font-medium">CPU Utilization</span>
                    <Cpu className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-200 tabular-nums">
                    {status.cpuPercent}%
                  </div>
                  <span className="text-[11px] text-slate-500">Reported thread load</span>
                </div>
              )}

              {status?.uptime !== undefined && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-xs font-medium">Uptime</span>
                    <Clock className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-200 truncate">
                    {status.uptime}
                  </div>
                  <span className="text-[11px] text-slate-500">Continuous runtime</span>
                </div>
              )}
            </div>

            {/* World Conditions & Quick Control Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>World State & Atmosphere</span>
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-cyan-400" />
                    <select
                      value={activeWorld}
                      onChange={(e) => handleSelectActiveWorld(e.target.value)}
                      aria-label="Target world for quick actions"
                      className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono text-cyan-300 focus:outline-none focus:border-cyan-500 max-w-[170px]"
                    >
                      {designatedWorlds.map((world) => (
                        <option key={world} value={world}>
                          {world}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-3">
                  {/* Weather Controls (Java Edition has no /weather query RCON command) */}
                  <div className="flex items-center justify-between gap-2 p-3 bg-slate-950 rounded-xl text-xs">
                    <div>
                      <span className="text-slate-400 block mb-0.5">Weather Controls</span>
                      {server.isSandbox && status?.weather ? (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {status.weather === 'thunder' ? (
                            <span className="text-purple-400 font-semibold flex items-center gap-1">
                              <CloudLightning className="w-3.5 h-3.5" /> Thunderstorm
                            </span>
                          ) : status.weather === 'rain' ? (
                            <span className="text-cyan-400 font-semibold flex items-center gap-1">
                              <CloudRain className="w-3.5 h-3.5" /> Raining
                            </span>
                          ) : (
                            <span className="text-amber-400 font-semibold flex items-center gap-1">
                              <Sun className="w-3.5 h-3.5" /> Clear Skies
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Set server weather via RCON</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => executeAndLog(`/weather ${activeWorld} clear`)}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                        title="Set clear weather"
                      >
                        Clear
                      </button>
                      <button
                        onClick={() => executeAndLog(`/weather ${activeWorld} rain`)}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                        title="Set rain"
                      >
                        Rain
                      </button>
                      <button
                        onClick={() => executeAndLog(`/weather ${activeWorld} thunder`)}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                        title="Set thunderstorm"
                      >
                        Thunder
                      </button>
                    </div>
                  </div>

                  {/* World Time - Real daytime ticks (fetched once on metrics entry or manual refresh) */}
                  <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl text-xs">
                    <div>
                      <span className="text-slate-400 block mb-0.5">World Time</span>
                      {effectiveTimeTicks !== null && effectiveTimeTicks !== undefined ? (
                        <span className="text-slate-200 font-mono font-semibold capitalize block mt-0.5">
                          {effectiveTimeOfDay || 'Daytime'} ({effectiveTimeTicks} ticks)
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Tap refresh to sync · Quick Actions Available</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => executeAndLog(`/time set day ${activeWorld}`)}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                      >
                        Set Day
                      </button>
                      <button
                        onClick={() => executeAndLog(`/time set night ${activeWorld}`)}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                      >
                        Set Night
                      </button>
                    </div>
                  </div>

                  {/* World Spawn Point - Fully Editable In-Place */}
                  <div className="p-3 bg-slate-950 rounded-xl text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                        <div>
                          <span className="text-slate-300 font-semibold block">World Spawn Point</span>
                          <span className="text-[10px] text-slate-500">Destination for spawn warps & player respawns</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isEditingSpawn && (
                          <>
                            {effectiveWorldSpawn && (
                              <button
                                onClick={() =>
                                  executeAndLog(
                                    prepareWorldAwareCommand(
                                      `/tp @a ${effectiveWorldSpawn.x} ${effectiveWorldSpawn.y} ${effectiveWorldSpawn.z}`
                                    ).command
                                  )
                                }
                                className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors border border-slate-700"
                                title="Teleport all players to world spawn coordinates"
                              >
                                TP All
                              </button>
                            )}
                            <button
                              onClick={startEditSpawn}
                              className="text-[11px] px-2.5 py-1 bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-800/60 text-cyan-300 rounded-lg transition-colors flex items-center gap-1"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{effectiveWorldSpawn ? 'Edit Spawn' : 'Configure Spawn'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {!isEditingSpawn ? (
                      <div className="flex items-center justify-between pt-1 border-t border-slate-900">
                        {effectiveWorldSpawn ? (
                          <div className="flex items-center gap-3 font-mono">
                            <span className="text-cyan-300 font-semibold">
                              X: {effectiveWorldSpawn.x} · Y: {effectiveWorldSpawn.y} · Z: {effectiveWorldSpawn.z}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">
                            Not configured. Tap "Configure Spawn" to set coordinates.
                          </span>
                        )}
                        {spawnSavedNotice && (
                          <span className="text-emerald-400 font-medium text-[11px] flex items-center gap-1 animate-fade-in">
                            <Check className="w-3 h-3" /> Spawn updated!
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-slate-900 space-y-2.5 animate-fade-in">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">X Coordinate</label>
                            <input
                              type="number"
                              value={spawnX}
                              onChange={(e) => setSpawnX(e.target.value)}
                              placeholder="e.g. 100"
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                              autoFocus
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Y Coordinate</label>
                            <input
                              type="number"
                              value={spawnY}
                              onChange={(e) => setSpawnY(e.target.value)}
                              placeholder="e.g. 64"
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 block mb-0.5">Z Coordinate</label>
                            <input
                              type="number"
                              value={spawnZ}
                              onChange={(e) => setSpawnZ(e.target.value)}
                              placeholder="e.g. -200"
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id="alsoSetWorldSpawn"
                            checked={alsoSendSetWorldSpawn}
                            onChange={(e) => setAlsoSendSetWorldSpawn(e.target.checked)}
                            className="w-3.5 h-3.5 accent-cyan-500 rounded cursor-pointer"
                          />
                          <label htmlFor="alsoSetWorldSpawn" className="text-[11px] text-slate-400 cursor-pointer">
                            Also execute <code className="text-cyan-300">/setworldspawn</code> over RCON
                          </label>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          {effectiveWorldSpawn && (
                            <button
                              type="button"
                              onClick={clearSpawnPoint}
                              className="text-[11px] px-2.5 py-1 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition-colors mr-auto"
                            >
                              Clear
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsEditingSpawn(false)}
                            className="text-[11px] px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={saveSpawnPoint}
                            className="text-[11px] px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-lg transition-colors flex items-center gap-1 shadow-sm active:scale-[0.98]"
                          >
                            <Check className="w-3 h-3" />
                            <span>Save Spawn</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Fast Emergency Admin Actions */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    <span>Quick Emergency Actions</span>
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Instantly broadcast or trigger critical maintenance operations with automatic safety interception.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={onOpenBroadcast}
                    className="py-2.5 px-3 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <Megaphone className="w-4 h-4 text-emerald-400" />
                    <span>Broadcast Alert</span>
                  </button>

                  <button
                    onClick={() => executeAndLog('/save-all')}
                    className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <span>Force World Save</span>
                  </button>

                  <button
                    onClick={() =>
                      destructiveGuardEnabled
                        ? onTriggerDestructiveCommand('/reload confirm')
                        : executeAndLog('/reload confirm')
                    }
                    className="py-2.5 px-3 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/50 text-amber-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reload Plugins</span>
                  </button>

                  <button
                    onClick={() =>
                      destructiveGuardEnabled
                        ? onTriggerDestructiveCommand('/stop')
                        : executeAndLog('/stop')
                    }
                    className="py-2.5 px-3 bg-red-950/50 hover:bg-red-900/70 border border-red-800/60 text-red-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <span>Stop Server</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================== */}
        {/* TAB 2: LIVE RCON CONSOLE & AUTOCOMPLETE    */}
        {/* ========================================== */}
        {activeTab === 'console' && (
          <div className="space-y-2.5 animate-fade-in">
            {/* Console Toolbar: Filters & Sync */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 p-2 sm:p-2.5 rounded-xl">
              {/* Level Filter Buttons */}
              <div className="flex flex-wrap items-center gap-1">
                {(['ALL', 'INFO', 'WARN', 'ERROR', 'CHAT'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setLogFilter(lvl)}
                    className={`py-1 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors ${
                      logFilter === lvl
                        ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    executeAndLog('/list');
                    fetchServerDetails();
                  }}
                  className="text-[11px] sm:text-xs px-2 py-1 rounded-lg border bg-slate-800 border-slate-700 text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
                  title="Query /list via RCON to test connection and log active players"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingLive ? 'animate-spin text-emerald-400' : ''}`} />
                  <span className="hidden sm:inline">Sync</span> /list
                </button>
                <button
                  type="button"
                  onClick={() => setIsAutoScroll(!isAutoScroll)}
                  className={`text-[11px] sm:text-xs px-2 py-1 rounded-lg border transition-colors ${
                    isAutoScroll
                      ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                  title="Toggle auto-scroll to latest log"
                >
                  Scroll
                </button>
              </div>
            </div>

            {/* Console World / Dimension Context Bar */}
            <div className="bg-slate-900/90 border border-slate-800 px-2.5 py-2 rounded-xl shrink-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">World:</span>
                  <select
                    value={activeWorld}
                    onChange={(e) => handleSelectActiveWorld(e.target.value)}
                    aria-label="Active console world or dimension"
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono text-cyan-300 focus:outline-none focus:border-cyan-500 min-w-0 max-w-[185px] sm:max-w-[240px]"
                  >
                    {designatedWorlds.map((world) => (
                      <option key={world} value={world}>
                        {world}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setIsAddingWorld((prev) => !prev)}
                    className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
                    title="Designate a new world or dimension name"
                    aria-label="Add world name"
                  >
                    {isAddingWorld ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-950 border border-slate-800 px-2 py-1 rounded-lg">
                    v{resolvedVersion.label}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleAutoWorld}
                    className={`text-[11px] px-2 py-1 rounded-lg border font-medium transition-colors ${
                      autoApplyWorld
                        ? 'bg-cyan-950/50 border-cyan-700/60 text-cyan-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                    title="Automatically populate selected world on console commands like /time, /weather, and /locate"
                  >
                    Auto-World: {autoApplyWorld ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {isAddingWorld && (
                <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/80 animate-fade-in">
                  <input
                    type="text"
                    value={quickWorldInput}
                    onChange={(e) => setQuickWorldInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDesignatedWorld();
                      }
                    }}
                    placeholder="World / dimension key (e.g. world_nether, mod:dim)"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleAddDesignatedWorld()}
                    className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>

            {/* Terminal Output Window (flows cleanly within single top-to-bottom view) */}
            <div className="min-h-[220px] bg-slate-950 border border-slate-800/90 rounded-2xl p-3 sm:p-4 font-mono text-xs space-y-1.5 shadow-inner">
              {filteredLogs.length === 0 ? (
                <div className="py-12 flex items-center justify-center text-slate-500 italic">
                  No log entries matching filter "{logFilter}"
                </div>
              ) : (
                filteredLogs.map((log) => {
                  let badgeColor = 'text-slate-400';
                  if (log.level === 'WARN') badgeColor = 'text-amber-400';
                  if (log.level === 'ERROR') badgeColor = 'text-red-400';
                  if (log.level === 'CHAT') badgeColor = 'text-cyan-400';
                  if (log.level === 'COMMAND') badgeColor = 'text-purple-400';

                  return (
                    <div
                      key={log.id}
                      className="group flex items-start justify-between gap-2 py-0.5 hover:bg-slate-900/60 rounded px-1 -mx-1"
                    >
                      <div className="break-all leading-relaxed">
                        <span className="text-slate-500 mr-2 select-none">[{log.timestamp}]</span>
                        <span className={`font-semibold mr-2 select-none ${badgeColor}`}>
                          [{log.level}]
                        </span>
                        <span className={log.level === 'COMMAND' ? 'text-emerald-300 font-semibold' : 'text-slate-200'}>
                          <MinecraftFormattedText text={log.text} />
                        </span>
                      </div>
                      <button
                        onClick={() => copyLogText(log.id, `[${log.timestamp}] [${log.level}] ${log.text}`)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-white rounded transition-opacity shrink-0"
                        title="Copy log entry"
                      >
                        {copiedLogId === log.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  );
                })
              )}
              <div ref={consoleBottomRef} />
            </div>

            {/* Dynamic Slash / Console Help Autocomplete Suggestions Bar */}
            {suggestions.length > 0 && (commandInput.startsWith('/') || commandInput.startsWith('?')) && (
              <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-2 shadow-xl animate-fade-in">
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 mb-1 font-mono">
                  <span>Autocomplete (MC {resolvedVersion.label} · Tap to insert)</span>
                  <span>{suggestions.length} matches</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.slice(0, 16).map((sug, idx) => (
                    <button
                      key={`${sug.text}_${idx}`}
                      type="button"
                      onClick={() => applySuggestion(sug)}
                      className="py-1 px-2.5 rounded-lg bg-slate-950 hover:bg-emerald-950/60 border border-slate-800 hover:border-emerald-600/60 text-xs font-mono text-left transition-colors flex items-center gap-1.5"
                    >
                      <span
                        className={`font-bold ${
                          sug.category === 'world'
                            ? 'text-cyan-300'
                            : sug.category === 'player'
                            ? 'text-purple-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {sug.displayText}
                      </span>
                      {sug.requiresWorldContext && (
                        <span className="text-[9px] px-1 py-0.2 rounded bg-cyan-950/60 border border-cyan-800/60 text-cyan-300">
                          world
                        </span>
                      )}
                      {sug.description && (
                        <span className="text-[10px] text-slate-500 hidden sm:inline">· {sug.description}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Console Translation Preview (`/help` -> `?`) */}
            {consoleTranslation.wasTranslated && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/30 border border-emerald-800/50 text-[11px] font-mono shrink-0 animate-fade-in">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-400 shrink-0">Sends as:</span>
                  <span className="text-emerald-300 font-semibold truncate">{consoleTranslation.command}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">Console uses ? instead of /help</span>
              </div>
            )}

            {/* World Context Transformation Preview / Manual Populate Hint */}
            {needsWorldHint && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-cyan-950/30 border border-cyan-800/50 text-[11px] font-mono shrink-0 animate-fade-in">
                {autoApplyWorld && liveWorldPreview.wasModified ? (
                  <>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="text-slate-400 shrink-0">Sends as:</span>
                      <span className="text-cyan-300 truncate">{liveWorldPreview.command}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAutoWorld}
                      className="text-[10px] text-slate-400 hover:text-white underline shrink-0"
                    >
                      Send Raw
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-slate-400 truncate">
                      Console command may require world context ({activeWorld})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const wrapped = applyWorldContextToCommand(commandInput, {
                          activeWorld,
                          autoApply: true,
                          version: status?.version,
                          protocol: status?.protocol,
                          manualVersion: server.minecraftVersion,
                          worlds: designatedWorlds,
                        });
                        setCommandInput(wrapped.command + ' ');
                        inputRef.current?.focus();
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 shrink-0"
                    >
                      Populate {activeWorld}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Interactive Terminal Input Bar */}
            <div className="relative shrink-0">
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-1.5 pl-3">
                <span className="font-mono text-emerald-400 text-sm font-bold select-none">&gt;</span>
                <input
                  ref={inputRef}
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Type /command or ? (${resolvedVersion.label})...`}
                  className="flex-1 bg-transparent text-sm font-mono text-white placeholder-slate-500 focus:outline-none"
                />

                {/* Mobile History Up/Down Quick Controls */}
                <div className="flex items-center gap-1 pr-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (localHistory.length === 0) return;
                      const nextIdx = historyIndex === null ? localHistory.length - 1 : Math.max(0, historyIndex - 1);
                      setHistoryIndex(nextIdx);
                      setCommandInput(localHistory[nextIdx]);
                    }}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                    title="Previous command in history"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (historyIndex === null) return;
                      const nextIdx = historyIndex + 1;
                      if (nextIdx >= localHistory.length) {
                        setHistoryIndex(null);
                        setCommandInput('');
                      } else {
                        setHistoryIndex(nextIdx);
                        setCommandInput(localHistory[nextIdx]);
                      }
                    }}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                    title="Next command in history"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSendCommand()}
                  disabled={!commandInput.trim()}
                  className="py-2 px-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.98]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================== */}
        {/* TAB 3: CONNECTED PLAYERS & MODERATION      */}
        {/* ========================================== */}
        {activeTab === 'players' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Online Players</h3>
                <p className="text-xs text-slate-400">
                  Tap any player to inspect coordinates, change gamemode, or moderate with safety prompts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchServerDetails({ includePlayers: true })}
                  className="py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors border border-slate-700"
                  title="Query /list over RCON to refresh connected player list"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin text-emerald-400' : ''}`} />
                  <span>Sync /list</span>
                </button>
                <span className="text-xs font-mono font-semibold px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-xl text-emerald-400 tabular-nums">
                  {sandboxData.players.length} online
                </span>
              </div>
            </div>

            {sandboxData.players.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 space-y-3">
                <Users className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                <p className="text-sm font-semibold text-slate-300">No players currently listed.</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  If this is a live server, click below to query <code className="text-emerald-400">/list</code> via RCON or ensure RCON password is provided.
                </p>
                <button
                  type="button"
                  onClick={() => fetchServerDetails({ includePlayers: true })}
                  className="py-2 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-2 transition-colors active:scale-[0.98]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Player List (/list)</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sandboxData.players.map((player) => (
                  <div
                    key={player.uuid}
                    onClick={() => onSelectPlayer(player)}
                    className="group bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 cursor-pointer transition-all active:scale-[0.99] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {/* Avatar Head */}
                      <div className="relative w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                        <User className="w-5 h-5 text-slate-500" />
                        <img
                          src={`https://minotar.net/helm/${player.username}/64.png`}
                          alt={player.username}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-contain absolute inset-1"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white text-sm group-hover:text-emerald-400 transition-colors">
                            {player.username}
                          </span>
                          {player.isOp && (
                            <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 border border-amber-800/60 px-1 rounded">
                              OP
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                          {player.gamemode && (
                            <>
                              <span className="capitalize">{player.gamemode}</span>
                              <span>·</span>
                            </>
                          )}
                          {player.ping !== undefined ? (
                            <span className="text-emerald-400 font-mono">{player.ping}ms</span>
                          ) : (
                            <span className="text-emerald-400 font-medium">Online</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      {player.coordinates ? (
                        <span className="text-[11px] font-mono text-slate-200 block">
                          {player.coordinates.x}, {player.coordinates.y}, {player.coordinates.z}
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-emerald-400/90 block">
                          Active Session
                        </span>
                      )}
                      <span className="text-[10px] text-slate-500 capitalize block mt-0.5">
                        {player.dimension
                          ? player.dimension.replace(/^minecraft:/, '').replace(/_/g, ' ')
                          : player.coordinates
                          ? 'Overworld'
                          : 'Tap to inspect'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* TAB 4: ADMIN MACROS & AUTOMATIONS          */}
        {/* ========================================== */}
        {activeTab === 'macros' && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <h3 className="text-base font-bold text-white">One-Tap Administrative Macros</h3>
              <p className="text-xs text-slate-400">
                Trigger essential maintenance, world control, and safety-guarded actions without typing.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  label: 'Flush World Save',
                  cmd: '/save-all',
                  desc: 'Save all chunk data immediately to disk',
                  destructive: false,
                },
                {
                  label: 'Clear Skies (Sun)',
                  cmd: `/weather ${activeWorld} clear`,
                  desc: 'Set weather to sunny without rain',
                  destructive: false,
                },
                {
                  label: 'Morning Sunrise',
                  cmd: `/time set day ${activeWorld}`,
                  desc: 'Fast forward clock to daybreak (1000 ticks)',
                  destructive: false,
                },
                {
                  label: 'Broadcast Restart Notice',
                  cmd: '/say [NOTICE] Server will restart in 5 minutes for scheduled maintenance.',
                  desc: 'Send a polite restart warning to all players',
                  destructive: false,
                },
              ].map((macro, idx) => {
                const effectiveCmd = macro.cmd;
                return (
                  <div
                    key={idx}
                    className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-bold text-white">{macro.label}</span>
                      </div>
                      <p className="text-xs text-slate-400 mb-3">{macro.desc}</p>
                      <div className="p-2 bg-slate-950 rounded-lg font-mono text-[11px] text-emerald-400 truncate mb-3">
                        {effectiveCmd}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => executeAndLog(effectiveCmd)}
                      className="w-full py-2 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      Execute Macro
                    </button>
                  </div>
                );
              })}

              {/* Daylight Cycle Toggle Macro Card (non-destructive, placed above destructive actions) */}
              <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-white">Daylight Cycle</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sandboxData.daylightCycle ?? true}
                      aria-label="Toggle Daylight Cycle"
                      onClick={() => {
                        const nextState = !(sandboxData.daylightCycle ?? true);
                        setSandboxData((prev) => ({ ...prev, daylightCycle: nextState }));
                        executeAndLog(`/gamerule ${effectiveDaylightRule} ${nextState}`);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                        sandboxData.daylightCycle === false
                          ? 'bg-slate-800 border-slate-700'
                          : 'bg-emerald-600 border-emerald-500'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          sandboxData.daylightCycle === false ? 'translate-x-1' : 'translate-x-6'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mb-3">
                    Control whether sun/moon time progresses naturally (
                    <span className="text-slate-200 font-medium">
                      {sandboxData.daylightCycle === null
                        ? 'Tap to set'
                        : sandboxData.daylightCycle
                        ? 'Enabled'
                        : 'Disabled'}
                    </span>
                    )
                  </p>
                  <div className="p-2 bg-slate-950 rounded-lg font-mono text-[11px] text-emerald-400 truncate mb-3">
                    /gamerule {effectiveDaylightRule} {sandboxData.daylightCycle === false ? 'false' : 'true'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxData((prev) => ({ ...prev, daylightCycle: true }));
                      executeAndLog(`/gamerule ${effectiveDaylightRule} true`);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] border ${
                      sandboxData.daylightCycle === true
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    Enable (true)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxData((prev) => ({ ...prev, daylightCycle: false }));
                      executeAndLog(`/gamerule ${effectiveDaylightRule} false`);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] border ${
                      sandboxData.daylightCycle === false
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    Disable (false)
                  </button>
                </div>
              </div>

              {/* Destructive Macros (always at bottom of list) */}
              {[
                {
                  label: 'Reload Plugins',
                  cmd: '/reload confirm',
                  desc: 'Reload config files (Protected by Safety Guard)',
                },
                {
                  label: 'Stop Minecraft Server',
                  cmd: '/stop',
                  desc: 'Halt the server process (Protected by Safety Guard)',
                },
              ].map((macro, idx) => (
                <div
                  key={`destructive_${idx}`}
                  className="bg-slate-900 border border-red-900/40 hover:border-red-700/60 rounded-2xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-bold text-white">{macro.label}</span>
                      <span className="text-[10px] font-bold text-red-400 bg-red-950/60 border border-red-800/60 px-1.5 py-0.2 rounded">
                        Destructive
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mb-3">{macro.desc}</p>
                    <div className="p-2 bg-slate-950 rounded-lg font-mono text-[11px] text-emerald-400 truncate mb-3">
                      {macro.cmd}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      destructiveGuardEnabled
                        ? onTriggerDestructiveCommand(macro.cmd)
                        : executeAndLog(macro.cmd)
                    }
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-800/50"
                  >
                    Execute Macro
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================== */}
        {/* TAB 5: WHITELIST & CONFIG                  */}
        {/* ========================================== */}
        {activeTab === 'whitelist' && (
          <div className="space-y-5 animate-fade-in max-w-2xl">
            {/* Whitelist Header with Sync Action */}
            <div className="flex items-center justify-between pb-2">
              <div>
                <h3 className="text-base font-bold text-white">Whitelist & Access Control</h3>
                <p className="text-xs text-slate-400">
                  Manage authorized player access or query live server whitelist.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchServerDetails({ includeWhitelist: true })}
                className="py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors border border-slate-700"
                title="Query /whitelist list over RCON"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin text-emerald-400' : ''}`} />
                <span>Sync Whitelist</span>
              </button>
            </div>

            {/* Whitelist Toggle */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Whitelist Protection</h3>
                <p className="text-xs text-slate-400">
                  Only explicitly approved players can connect to this server.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const targetState = !sandboxData.whitelistEnabled;
                  const cmd = targetState ? '/whitelist on' : '/whitelist off';
                  if (!targetState && destructiveGuardEnabled) {
                    onTriggerDestructiveCommand(cmd);
                  } else {
                    executeAndLog(cmd);
                  }
                }}
                className={`py-2 px-4 rounded-xl text-xs font-semibold transition-colors ${
                  sandboxData.whitelistEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                }`}
              >
                {sandboxData.whitelistEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {/* Add Player to Whitelist */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-2">Add Player to Whitelist</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newWhitelistPlayer.trim()) return;
                  executeAndLog(`/whitelist add ${newWhitelistPlayer.trim()}`);
                  setNewWhitelistPlayer('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newWhitelistPlayer}
                  onChange={(e) => setNewWhitelistPlayer(e.target.value)}
                  placeholder="Minecraft username (e.g. MineAdmin)..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              {/* List of Whitelisted Accounts */}
              <div className="mt-4 pt-4 border-t border-slate-800">
                <span className="text-xs text-slate-400 font-semibold block mb-2">
                  Whitelisted Accounts ({sandboxData.whitelist.length})
                </span>
                {sandboxData.whitelist.length === 0 ? (
                  <div className="p-4 bg-slate-950/60 rounded-xl text-xs text-slate-500 text-center space-y-2">
                    <p>No whitelisted accounts recorded yet.</p>
                    <button
                      type="button"
                      onClick={() => fetchServerDetails({ includeWhitelist: true })}
                      className="py-1 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Query /whitelist list over RCON</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {sandboxData.whitelist.map((player, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 bg-slate-950 border border-slate-800 py-1.5 px-3 rounded-xl text-xs font-mono text-slate-200"
                      >
                        <span>{player}</span>
                        <button
                          type="button"
                          onClick={() => executeAndLog(`/whitelist remove ${player}`)}
                          className="text-slate-500 hover:text-red-400 transition-colors"
                          title="Remove from whitelist"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
