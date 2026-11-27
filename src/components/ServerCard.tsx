import React from 'react';
import { Terminal, Users, Wifi, RefreshCw, ChevronRight, Settings2, Trash2, Lock, EyeOff } from 'lucide-react';
import { MinecraftServer } from '../types/minecraft';
import { MinecraftFormattedText } from '../utils/minecraftColors';

interface ServerCardProps {
  server: MinecraftServer;
  onSelect: (server: MinecraftServer, defaultTab?: string) => void;
  onRefresh: (server: MinecraftServer) => void;
  onEdit: (server: MinecraftServer) => void;
  onDelete: (serverId: string) => void;
  onHideSandbox?: () => void;
  isRefreshing?: boolean;
}

export const ServerCard: React.FC<ServerCardProps> = ({
  server,
  onSelect,
  onRefresh,
  onEdit,
  onDelete,
  onHideSandbox,
  isRefreshing,
}) => {
  const status = server.cachedStatus;
  const isOnline = status?.online ?? false;
  const hasVaultPassword = !!(server.rconPassword || server.isVaultProtected);

  return (
    <div className="group relative bg-slate-900/90 border border-slate-800/80 hover:border-slate-700/80 rounded-2xl p-4 sm:p-5 transition-all shadow-md hover:shadow-xl hover:shadow-black/40 text-slate-100 flex flex-col justify-between">
      {/* Top Header: Online Status, Server Title, Host & Quick Actions */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-3">
            {/* Status dot indicator */}
            <div
              className={`w-3 h-3 rounded-full shrink-0 ${
                isOnline ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-red-500 shadow-sm shadow-red-500/50'
              }`}
              title={isOnline ? 'Server Online' : 'Server Offline'}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-1">
                  {server.name}
                </h3>
                {hasVaultPassword && (
                  <span
                    className="p-0.5 rounded bg-emerald-950/70 border border-emerald-800/60 text-emerald-400 shrink-0"
                    title="Protected by On-Device AES-256 Vault"
                  >
                    <Lock className="w-3 h-3" />
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono flex items-center gap-1.5 flex-wrap">
                <span>
                  {server.activeHost || server.host || server.privateHost}:{server.port}
                </span>
                {server.isSandbox && (
                  <span className="text-[10px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded">
                    Sandbox
                  </span>
                )}
                {!server.isSandbox && server.host && server.privateHost && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border ${
                      (server.activeRoute || (server.cachedStatus?.activeRoute)) === 'private'
                        ? 'text-cyan-300 bg-cyan-950/60 border-cyan-800/60'
                        : 'text-emerald-300 bg-emerald-950/60 border-emerald-800/60'
                    }`}
                    title={`Public: ${server.host} · LAN: ${server.privateHost}`}
                  >
                    {(server.activeRoute || server.cachedStatus?.activeRoute) === 'private'
                      ? 'LAN'
                      : (server.activeRoute || server.cachedStatus?.activeRoute) === 'public'
                      ? 'Public'
                      : 'Dual IP'}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRefresh(server);
              }}
              disabled={isRefreshing}
              className={`p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors ${
                isRefreshing ? 'animate-spin text-emerald-400' : ''
              }`}
              title="Refresh Status"
              aria-label="Refresh Status"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(server);
              }}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title="Edit Server"
              aria-label="Edit Server"
            >
              <Settings2 className="w-4 h-4" />
            </button>
            {server.isSandbox ? (
              onHideSandbox && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onHideSandbox();
                  }}
                  className="p-2 text-slate-400 hover:text-amber-300 rounded-lg hover:bg-slate-800 transition-colors"
                  title="Hide Sandbox"
                  aria-label="Hide Sandbox"
                >
                  <EyeOff className="w-4 h-4" />
                </button>
              )
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(server.id);
                }}
                className="p-2 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition-colors"
                title="Remove Server"
                aria-label="Remove Server"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* MOTD Display */}
        <div className="my-3 p-3 bg-slate-950/70 border border-slate-800/60 rounded-xl min-h-[48px] flex items-center">
          {isOnline && status?.motd ? (
            <div className="text-xs font-mono line-clamp-2 leading-relaxed">
              <MinecraftFormattedText text={status.motd} />
            </div>
          ) : (
            <span className="text-xs text-slate-500 italic">
              {status?.error || 'Server is offline or unreachable'}
            </span>
          )}
        </div>

        {/* Telemetry Metrics Bar */}
        <div className="grid grid-cols-3 gap-2 py-2 border-t border-slate-800/60 text-xs">
          <div>
            <span className="text-[11px] text-slate-400 block">Players</span>
            <span className="font-semibold text-slate-200 tabular-nums">
              {isOnline ? `${status?.playersOnline ?? 0} / ${status?.playersMax ?? 0}` : '0 / 0'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Latency</span>
            <span className="font-semibold text-slate-200 tabular-nums flex items-center gap-1">
              <Wifi className="w-3 h-3 text-emerald-400" />
              {isOnline && status?.pingMs !== undefined ? `${status.pingMs}ms` : '--'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-400 block">Version</span>
            <span className="font-semibold text-slate-200 truncate block">
              {status?.version || (isOnline ? 'Java' : 'Offline')}
            </span>
          </div>
        </div>
      </div>

      {/* Action Strip: Console, Players, Drill down */}
      <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center gap-2">
        <button
          onClick={() => onSelect(server, 'console')}
          className="flex-1 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
        >
          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
          <span>Console</span>
        </button>
        <button
          onClick={() => onSelect(server, 'players')}
          className="flex-1 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
        >
          <Users className="w-3.5 h-3.5 text-cyan-400" />
          <span>Players</span>
        </button>
        <button
          onClick={() => onSelect(server, 'overview')}
          className="py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-emerald-500/30 active:scale-[0.98]"
          title="Drill down"
        >
          <span>Open</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
