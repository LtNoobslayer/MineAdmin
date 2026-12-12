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
    <div className="group relative bg-th-surface-soft border border-th-border-soft hover:border-th-border-strong rounded-2xl p-4 sm:p-5 transition-all shadow-md hover:shadow-xl hover:shadow-black/25 text-th-ink-2 flex flex-col justify-between">
      {/* Top Header: Online Status, Server Title, Host & Quick Actions */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-3">
            {/* Status dot indicator */}
            <div
              className={`w-3 h-3 rounded-full shrink-0 ${
                isOnline ? 'bg-th-accent-text shadow-sm shadow-th-accent-shadow' : 'bg-th-danger-btn shadow-sm'
              }`}
              title={isOnline ? 'Server Online' : 'Server Offline'}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-base sm:text-lg font-bold text-th-ink group-hover:text-th-accent-text transition-colors line-clamp-1">
                  {server.name}
                </h3>
                {hasVaultPassword && (
                  <span
                    className="p-0.5 rounded bg-th-accent-tint border border-th-accent-border text-th-accent-text shrink-0"
                    title="Protected by On-Device AES-256 Vault"
                  >
                    <Lock className="w-3 h-3" />
                  </span>
                )}
              </div>
              <p className="text-xs text-th-ink-subtle font-mono flex items-center gap-1.5 flex-wrap">
                <span>
                  {server.activeHost || server.host || server.privateHost}:{server.port}
                </span>
                {server.isSandbox && (
                  <span className="text-[10px] text-th-accent-text bg-th-accent-tint border border-th-accent-border px-1.5 py-0.5 rounded">
                    Sandbox
                  </span>
                )}
                {!server.isSandbox && server.host && server.privateHost && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border ${
                      (server.activeRoute || (server.cachedStatus?.activeRoute)) === 'private'
                        ? 'text-th-info-soft bg-th-info-tint border-th-info-border'
                        : 'text-th-accent-soft bg-th-accent-tint border-th-accent-border'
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
              className={`p-2 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors ${
                isRefreshing ? 'animate-spin text-th-accent-text' : ''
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
              className="p-2 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors"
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
                  className="p-2 text-th-ink-subtle hover:text-th-warn-text rounded-lg hover:bg-th-elevated transition-colors"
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
                className="p-2 text-th-ink-subtle hover:text-th-danger-text rounded-lg hover:bg-th-elevated transition-colors"
                title="Remove Server"
                aria-label="Remove Server"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* MOTD Display */}
        <div className="my-3 p-3 bg-th-inset-soft border border-th-border-soft rounded-xl min-h-[48px] flex items-center">
          {isOnline && status?.motd ? (
            <div className="text-xs font-mono line-clamp-2 leading-relaxed">
              <MinecraftFormattedText text={status.motd} />
            </div>
          ) : (
            <span className="text-xs text-th-ink-dim italic">
              {status?.error || 'Server is offline or unreachable'}
            </span>
          )}
        </div>

        {/* Telemetry Metrics Bar */}
        <div className="grid grid-cols-3 gap-2 py-2 border-t border-th-border-soft text-xs">
          <div>
            <span className="text-[11px] text-th-ink-subtle block">Players</span>
            <span className="font-semibold text-th-ink-2 tabular-nums">
              {isOnline ? `${status?.playersOnline ?? 0} / ${status?.playersMax ?? 0}` : '0 / 0'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-th-ink-subtle block">Latency</span>
            <span className="font-semibold text-th-ink-2 tabular-nums flex items-center gap-1">
              <Wifi className="w-3 h-3 text-th-accent-text" />
              {isOnline && status?.pingMs !== undefined ? `${status.pingMs}ms` : '--'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-th-ink-subtle block">Version</span>
            <span className="font-semibold text-th-ink-2 truncate block">
              {status?.version || (isOnline ? 'Java' : 'Offline')}
            </span>
          </div>
        </div>
      </div>

      {/* Action Strip: Console, Players, Drill down */}
      <div className="mt-4 pt-3 border-t border-th-border-soft flex items-center gap-2">
        <button
          onClick={() => onSelect(server, 'console')}
          className="flex-1 py-2 px-2.5 rounded-xl bg-th-elevated hover:bg-th-hover text-xs font-semibold text-th-ink-2 flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
        >
          <Terminal className="w-3.5 h-3.5 text-th-accent-text" />
          <span>Console</span>
        </button>
        <button
          onClick={() => onSelect(server, 'players')}
          className="flex-1 py-2 px-2.5 rounded-xl bg-th-elevated hover:bg-th-hover text-xs font-semibold text-th-ink-2 flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
        >
          <Users className="w-3.5 h-3.5 text-th-info-text" />
          <span>Players</span>
        </button>
        <button
          onClick={() => onSelect(server, 'overview')}
          className="py-2 px-3 rounded-xl bg-th-accent-tint hover:bg-th-accent-tint-hover text-th-accent-soft text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-th-accent-border active:scale-[0.98]"
          title="Drill down"
        >
          <span>Open</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
