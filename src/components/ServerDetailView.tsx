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
} from 'lucide-react';
import {
  MinecraftServer,
  ConnectedPlayer,
  ConsoleLogEntry,
  AdminMacro,
  AutocompleteSuggestion,
} from '../types/minecraft';
import { MinecraftFormattedText } from '../utils/minecraftColors';
import { getCommandSuggestions } from '../utils/commandAutocomplete';

interface ServerDetailViewProps {
  server: MinecraftServer;
  defaultTab?: string;
  onExecuteCommand: (command: string) => Promise<string | void>;
  onTriggerDestructiveCommand: (command: string) => void;
  onSelectPlayer: (player: ConnectedPlayer) => void;
  onOpenBroadcast: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const ServerDetailView: React.FC<ServerDetailViewProps> = ({
  server,
  defaultTab = 'overview',
  onExecuteCommand,
  onTriggerDestructiveCommand,
  onSelectPlayer,
  onOpenBroadcast,
  onRefresh,
  isRefreshing,
}) => {
  const [activeTab, setActiveTab] = useState(defaultTab);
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
  const consoleBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Live state from Sandbox or ping
  const [sandboxData, setSandboxData] = useState<{
    players: ConnectedPlayer[];
    logs: ConsoleLogEntry[];
    whitelist: string[];
    whitelistEnabled: boolean;
  }>({
    players: [],
    logs: [],
    whitelist: [],
    whitelistEnabled: true,
  });

  const [copiedLogId, setCopiedLogId] = useState<string | null>(null);
  const [newWhitelistPlayer, setNewWhitelistPlayer] = useState('');

  // Fetch live state if sandbox or periodically
  const fetchServerDetails = async () => {
    if (server.isSandbox) {
      try {
        const res = await fetch(`/api/minecraft/sandbox/state?serverId=${server.id}`);
        if (res.ok) {
          const data = await res.json();
          setSandboxData({
            players: data.players || [],
            logs: data.logs || [],
            whitelist: data.whitelist || [],
            whitelistEnabled: data.whitelistEnabled ?? true,
          });
        }
      } catch (err) {
        console.error('Failed to poll sandbox', err);
      }
    }
  };

  useEffect(() => {
    fetchServerDetails();
    const interval = setInterval(fetchServerDetails, 3500);
    return () => clearInterval(interval);
  }, [server.id, server.isSandbox]);

  // Auto-scroll terminal
  useEffect(() => {
    if (isAutoScroll && activeTab === 'console') {
      consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [sandboxData.logs, activeTab, isAutoScroll]);

  // Autocomplete calculation
  const onlinePlayerNames = sandboxData.players.map((p) => p.username);
  const { suggestions } = getCommandSuggestions(commandInput, onlinePlayerNames);

  // Command submission
  const handleSendCommand = (cmdToSend?: string) => {
    const raw = cmdToSend !== undefined ? cmdToSend : commandInput;
    const finalCmd = raw.trim();
    if (!finalCmd) return;

    // Check if it's destructive first
    onTriggerDestructiveCommand(finalCmd);

    // Update command history
    setLocalHistory((prev) => [...prev.filter((c) => c !== finalCmd), finalCmd]);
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

  const status = server.cachedStatus;
  const isOnline = status?.online ?? false;

  // Filter logs
  const filteredLogs = sandboxData.logs.filter((log) => {
    if (logFilter === 'ALL') return true;
    return log.level === logFilter;
  });

  return (
    <div className="w-full flex flex-col pb-20">
      {/* Server Header Banner */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                isOnline ? 'bg-emerald-400 shadow-md shadow-emerald-400/50' : 'bg-red-500 shadow-md shadow-red-500/50'
              }`}
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{server.name}</h1>
                {server.isSandbox && (
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2 py-0.5 rounded">
                    Sandbox Demo
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                {server.host}:{server.port} · RCON: {server.rconPort}
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar & Refresh */}
          <div className="flex items-center gap-3 self-end sm:self-center">
            <div className="flex items-center gap-4 text-xs font-mono bg-slate-950/60 border border-slate-800 px-3.5 py-2 rounded-xl">
              <div>
                <span className="text-slate-500 block text-[10px]">PLAYERS</span>
                <span className="text-slate-200 font-bold tabular-nums">
                  {isOnline ? `${sandboxData.players.length || status?.playersOnline || 0} / ${status?.playersMax || 50}` : '0 / 0'}
                </span>
              </div>
              <div className="w-px h-6 bg-slate-800" />
              <div>
                <span className="text-slate-500 block text-[10px]">TPS</span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {status?.tps ? status.tps.toFixed(2) : '19.98'}
                </span>
              </div>
              <div className="w-px h-6 bg-slate-800" />
              <div>
                <span className="text-slate-500 block text-[10px]">LATENCY</span>
                <span className="text-cyan-400 font-bold tabular-nums">
                  {status?.pingMs || 18}ms
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onRefresh();
                fetchServerDetails();
              }}
              disabled={isRefreshing}
              className={`p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700 ${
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

      {/* Mobile-Friendly Navigation Tabs */}
      <div className="sticky top-[57px] z-30 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar py-2">
          {[
            { id: 'overview', label: 'Status & Metrics', icon: Activity },
            { id: 'console', label: 'RCON Console', icon: Terminal, count: sandboxData.logs.length },
            { id: 'players', label: 'Connected Players', icon: Users, count: sandboxData.players.length },
            { id: 'macros', label: 'Admin Macros', icon: Zap },
            { id: 'whitelist', label: 'Whitelist & Config', icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                      isActive ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300'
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
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-5">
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

            {/* Performance KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Ticks Per Second</span>
                  <Activity className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                  {status?.tps ? status.tps.toFixed(2) : '19.98'}
                </div>
                <span className="text-[11px] text-slate-500">Target: 20.00 TPS (100% tick rate)</span>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Memory Allocation</span>
                  <HardDrive className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-slate-200 tabular-nums">
                  {Math.round((status?.memoryUsedMb || 3420) / 1024)}GB <span className="text-sm text-slate-400">/ 8GB</span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-950 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div
                    className="bg-cyan-500 h-full rounded-full transition-all"
                    style={{ width: `${Math.round(((status?.memoryUsedMb || 3420) / (status?.memoryMaxMb || 8192)) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">CPU Utilization</span>
                  <Cpu className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-slate-200 tabular-nums">
                  {status?.cpuPercent || 14}%
                </div>
                <span className="text-[11px] text-slate-500">Process thread load</span>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="text-xs font-medium">Uptime</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-slate-200 truncate">
                  {status?.uptime || '4d 18h'}
                </div>
                <span className="text-[11px] text-slate-500">Continuous runtime</span>
              </div>
            </div>

            {/* World Conditions & Quick Control Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>World State & Atmosphere</span>
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl text-xs">
                    <span className="text-slate-400">Weather Condition</span>
                    <div className="flex items-center gap-2">
                      {status?.weather === 'thunder' ? (
                        <span className="text-purple-400 font-semibold flex items-center gap-1">
                          <CloudLightning className="w-4 h-4" /> Thunderstorm
                        </span>
                      ) : status?.weather === 'rain' ? (
                        <span className="text-cyan-400 font-semibold flex items-center gap-1">
                          <CloudRain className="w-4 h-4" /> Raining
                        </span>
                      ) : (
                        <span className="text-amber-400 font-semibold flex items-center gap-1">
                          <Sun className="w-4 h-4" /> Clear Skies
                        </span>
                      )}
                      <button
                        onClick={() => onExecuteCommand('/weather clear')}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors ml-2"
                      >
                        Set Clear
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl text-xs">
                    <span className="text-slate-400">World Time</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-200 font-mono font-semibold capitalize">
                        {status?.timeOfDay || 'noon'} ({status?.timeTicks || 6000} ticks)
                      </span>
                      <button
                        onClick={() => onExecuteCommand('/time set day')}
                        className="text-[11px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors ml-2"
                      >
                        Set Day
                      </button>
                    </div>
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
                    onClick={() => onExecuteCommand('/save-all')}
                    className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <span>Force World Save</span>
                  </button>

                  <button
                    onClick={() => onTriggerDestructiveCommand('/reload confirm')}
                    className="py-2.5 px-3 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/50 text-amber-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reload Plugins</span>
                  </button>

                  <button
                    onClick={() => onTriggerDestructiveCommand('/stop')}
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
          <div className="space-y-3 animate-fade-in flex flex-col h-[75vh]">
            {/* Console Toolbar: Filters, Auto-scroll, Clear */}
            <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 p-2 sm:p-3 rounded-2xl shrink-0">
              {/* Level Filter Buttons */}
              <div className="flex items-center gap-1 overflow-x-auto">
                {(['ALL', 'INFO', 'WARN', 'ERROR', 'CHAT'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setLogFilter(lvl)}
                    className={`py-1 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                      logFilter === lvl
                        ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAutoScroll(!isAutoScroll)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                    isAutoScroll
                      ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                  title="Toggle auto-scroll to latest log"
                >
                  Auto-scroll
                </button>
              </div>
            </div>

            {/* Terminal Output Window */}
            <div className="flex-1 bg-slate-950 border border-slate-800/90 rounded-2xl p-3 sm:p-4 font-mono text-xs overflow-y-auto space-y-1.5 shadow-inner">
              {filteredLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 italic">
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

            {/* Dynamic Slash Autocomplete Suggestions Floating Bar */}
            {suggestions.length > 0 && commandInput.startsWith('/') && (
              <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-2 shadow-xl shrink-0 max-h-40 overflow-y-auto animate-fade-in">
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 mb-1 font-mono">
                  <span>Minecraft Autocomplete Suggestions (Tab / Tap to select)</span>
                  <span>{suggestions.length} matches</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.slice(0, 10).map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => applySuggestion(sug)}
                      className="py-1 px-2.5 rounded-lg bg-slate-950 hover:bg-emerald-950/60 border border-slate-800 hover:border-emerald-600/60 text-xs font-mono text-left transition-colors flex items-center gap-1.5"
                    >
                      <span className="text-emerald-400 font-bold">{sug.displayText}</span>
                      {sug.description && (
                        <span className="text-[10px] text-slate-500 hidden sm:inline">· {sug.description}</span>
                      )}
                    </button>
                  ))}
                </div>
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
                  placeholder="Type /command (e.g. /gamemode, /kick, /op, /stop)..."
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
              <span className="text-xs font-mono font-semibold px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-xl text-emerald-400">
                {sandboxData.players.length} online
              </span>
            </div>

            {sandboxData.players.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                <Users className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                <p className="text-sm">No players currently connected to the server.</p>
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
                      <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                        <img
                          src={`https://minotar.net/helm/${player.username}/64.png`}
                          alt={player.username}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-contain"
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
                          <span className="capitalize">{player.gamemode}</span>
                          <span>·</span>
                          <span className="text-emerald-400 font-mono">{player.ping}ms</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[11px] font-mono text-slate-400 block">
                        {player.coordinates.x}, {player.coordinates.y}, {player.coordinates.z}
                      </span>
                      <span className="text-[10px] text-slate-500 capitalize block mt-0.5">
                        {player.dimension.replace('_', ' ')}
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
                  cmd: '/weather clear',
                  desc: 'Set weather to sunny without rain',
                  destructive: false,
                },
                {
                  label: 'Morning Sunrise',
                  cmd: '/time set day',
                  desc: 'Fast forward clock to daybreak (1000 ticks)',
                  destructive: false,
                },
                {
                  label: 'Keep Inventory True',
                  cmd: '/gamerule keepInventory true',
                  desc: 'Prevent players from dropping gear on death',
                  destructive: false,
                },
                {
                  label: 'Broadcast Restart Notice',
                  cmd: '/say [NOTICE] Server will restart in 5 minutes for scheduled maintenance.',
                  desc: 'Send a polite restart warning to all players',
                  destructive: false,
                },
                {
                  label: 'Reload Plugins',
                  cmd: '/reload confirm',
                  desc: 'Reload config files (Protected by Safety Guard)',
                  destructive: true,
                },
                {
                  label: 'Stop Minecraft Server',
                  cmd: '/stop',
                  desc: 'Halt the server process (Protected by Safety Guard)',
                  destructive: true,
                },
              ].map((macro, idx) => (
                <div
                  key={idx}
                  className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between ${
                    macro.destructive ? 'border-red-900/40 hover:border-red-700/60' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-bold text-white">{macro.label}</span>
                      {macro.destructive && (
                        <span className="text-[10px] font-bold text-red-400 bg-red-950/60 border border-red-800/60 px-1.5 py-0.2 rounded">
                          Destructive
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mb-3">{macro.desc}</p>
                    <div className="p-2 bg-slate-950 rounded-lg font-mono text-[11px] text-emerald-400 truncate mb-3">
                      {macro.cmd}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (macro.destructive) {
                        onTriggerDestructiveCommand(macro.cmd);
                      } else {
                        onExecuteCommand(macro.cmd);
                      }
                    }}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] ${
                      macro.destructive
                        ? 'bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-800/50'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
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
            {/* Whitelist Toggle */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Whitelist Protection</h3>
                <p className="text-xs text-slate-400">
                  Only explicitly approved players can connect to this server.
                </p>
              </div>

              <button
                onClick={() => {
                  const targetState = !sandboxData.whitelistEnabled;
                  const cmd = targetState ? '/whitelist on' : '/whitelist off';
                  if (!targetState) {
                    onTriggerDestructiveCommand(cmd);
                  } else {
                    onExecuteCommand(cmd);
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
                  onExecuteCommand(`/whitelist add ${newWhitelistPlayer.trim()}`);
                  setNewWhitelistPlayer('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newWhitelistPlayer}
                  onChange={(e) => setNewWhitelistPlayer(e.target.value)}
                  placeholder="Minecraft username (e.g. ScouterSam)..."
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
                <div className="flex flex-wrap gap-2">
                  {sandboxData.whitelist.map((player, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-slate-950 border border-slate-800 py-1.5 px-3 rounded-xl text-xs font-mono text-slate-200"
                    >
                      <span>{player}</span>
                      <button
                        onClick={() => onExecuteCommand(`/whitelist remove ${player}`)}
                        className="text-slate-500 hover:text-red-400 transition-colors"
                        title="Remove from whitelist"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
