import React, { useState } from 'react';
import { X, RefreshCw, Heart, HeartPulse, Drumstick, Shield, Compass, UserMinus, Ban, Crown, Trash, User } from 'lucide-react';
import { ConnectedPlayer } from '../types/minecraft';

interface PlayerActionModalProps {
  player: ConnectedPlayer;
  worldSpawn?: { x: number; y: number; z: number } | null;
  onClose: () => void;
  onExecuteCommand: (command: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const PlayerActionModal: React.FC<PlayerActionModalProps> = ({
  player,
  worldSpawn,
  onClose,
  onExecuteCommand,
  onRefresh,
  isRefreshing = false,
}) => {
  const [whisperMsg, setWhisperMsg] = useState('');

  const handleGamemodeChange = (mode: string) => {
    onExecuteCommand(`/gamemode ${mode} ${player.username}`);
  };

  const handleWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperMsg.trim()) return;
    onExecuteCommand(`/msg ${player.username} ${whisperMsg.trim()}`);
    setWhisperMsg('');
  };

  const getDimensionLabel = (dim?: string) => {
    switch (dim) {
      case 'the_nether':
        return { label: 'The Nether', bg: 'bg-th-danger-tint text-th-danger-text border-th-danger-border' };
      case 'the_end':
        return { label: 'The End', bg: 'bg-th-purple-tint text-th-purple-text border-th-purple-border' };
      case 'overworld':
        return { label: 'Overworld', bg: 'bg-th-accent-tint text-th-accent-text border-th-accent-border' };
      default: {
        const clean = (dim || 'Overworld')
          .replace(/^minecraft:/, '')
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return { label: clean, bg: 'bg-th-info-tint text-th-info-soft border-th-info-border' };
      }
    }
  };

  const dimInfo = getDimensionLabel(player.dimension);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-th-backdrop backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-lg bg-th-surface border-t sm:border border-th-border rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto text-th-ink-2">
        {/* Mobile Drag Indicator */}
        <div className="w-12 h-1 bg-th-border-strong rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header with Player Avatar */}
        <div className="flex items-start justify-between pb-4 border-b border-th-border">
          <div className="flex items-center gap-3">
            <div className="relative w-14 h-14 rounded-xl bg-th-inset border border-th-border overflow-hidden flex items-center justify-center shrink-0">
              <User className="w-6 h-6 text-th-ink-dim" />
              <img
                src={`https://minotar.net/helm/${player.username}/64.png`}
                alt={player.username}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain absolute inset-1"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              {player.isOp && (
                <div className="absolute top-1 right-1 bg-th-warn-btn rounded p-0.5 shadow">
                  <Crown className="w-3 h-3 text-white" />
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-th-ink">{player.username}</h3>
                {player.isOp && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-th-warn-tint text-th-warn-soft border border-th-warn-border">
                    OP
                  </span>
                )}
              </div>
              <p className="text-xs text-th-ink-subtle font-mono mt-0.5">
                UUID: {player.uuid.slice(0, 8)}...
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="p-1.5 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors disabled:opacity-50"
                aria-label="Refresh player telemetry"
                title="Refresh player telemetry"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-th-accent-text' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Vitals & Location Chips - Omit unpulled placeholder data */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 my-4">
          {player.dimension ? (
            <div className="bg-th-inset-soft border border-th-border-soft rounded-xl p-2.5">
              <span className="text-[10px] text-th-ink-subtle block mb-1">Dimension</span>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded border inline-block ${dimInfo.bg}`}>
                {dimInfo.label}
              </span>
            </div>
          ) : (
            <div className="bg-th-inset-soft border border-th-border-soft rounded-xl p-2.5">
              <span className="text-[10px] text-th-ink-subtle block mb-1">Account Role</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded border inline-block bg-th-surface border-th-border-strong text-th-ink-muted">
                {player.isOp ? 'Operator (OP)' : 'Player'}
              </span>
            </div>
          )}

          {player.coordinates ? (
            <div className="bg-th-inset-soft border border-th-border-soft rounded-xl p-2.5">
              <span className="text-[10px] text-th-ink-subtle block mb-1">Player Location</span>
              <span className="text-xs font-mono font-semibold text-th-ink-2">
                {player.coordinates.x}, {player.coordinates.y}, {player.coordinates.z}
              </span>
            </div>
          ) : (
            <div className="bg-th-inset-soft border border-th-border-soft rounded-xl p-2.5">
              <span className="text-[10px] text-th-ink-subtle block mb-1">World Spawn</span>
              <span className="text-xs font-mono font-semibold text-th-info-soft">
                {worldSpawn ? `${worldSpawn.x}, ${worldSpawn.y}, ${worldSpawn.z}` : 'Default (/spawn)'}
              </span>
            </div>
          )}

          <div className="bg-th-inset-soft border border-th-border-soft rounded-xl p-2.5 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-th-ink-subtle block mb-1">
              {player.health !== undefined || player.food !== undefined
                ? player.ping !== undefined
                  ? 'Ping & Vitals'
                  : 'Player Vitals'
                : 'Session Status'}
            </span>
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs font-semibold text-th-ink-2">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-th-accent-text shrink-0" />
                <span className="text-th-accent-text">Online</span>
              </span>
              {player.ping !== undefined && (
                <span className="text-th-ink-subtle font-mono text-[11px]">({player.ping}ms)</span>
              )}
              {(player.health !== undefined || player.food !== undefined) && (
                <div className="flex items-center gap-2 ml-auto">
                  {player.health !== undefined && (
                    <span className="flex items-center gap-1 text-th-danger-text font-mono text-[11px]">
                      <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                      {Number.isInteger(player.health) ? player.health : player.health.toFixed(1)}/20
                    </span>
                  )}
                  {player.food !== undefined && (
                    <span className="flex items-center gap-1 text-th-warn-text font-mono text-[11px]">
                      <Drumstick className="w-3.5 h-3.5 fill-current shrink-0" />
                      {player.food}/20
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Gamemode Segmented Picker */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-th-ink-muted">Game Mode</label>
            {isRefreshing && !player.gamemode ? (
              <span className="text-[11px] text-th-ink-subtle">Querying...</span>
            ) : player.gamemode ? (
              <span className="text-[11px] text-th-ink-subtle capitalize">
                Current: <strong className="text-th-accent-text">{player.gamemode}</strong>
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-th-inset border border-th-border rounded-xl">
            {(['survival', 'creative', 'adventure', 'spectator'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => handleGamemodeChange(mode)}
                className={`py-2 text-xs font-medium rounded-lg capitalize transition-all ${
                  player.gamemode === mode
                    ? 'bg-th-accent-btn text-white shadow-sm'
                    : 'text-th-ink-subtle hover:text-th-ink hover:bg-th-elevated'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Direct Whisper Bar */}
        <form onSubmit={handleWhisper} className="mb-5 flex gap-2">
          <input
            type="text"
            value={whisperMsg}
            onChange={(e) => setWhisperMsg(e.target.value)}
            placeholder={`Whisper to ${player.username}...`}
            className="flex-1 bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
          />
          <button
            type="submit"
            className="px-3 py-2 bg-th-elevated hover:bg-th-hover text-th-ink-2 rounded-xl text-xs font-medium transition-colors"
          >
            Send
          </button>
        </form>

        {/* Quick Admin Actions */}
        <div className="space-y-2 mb-6">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-th-ink-muted block">Actions & Teleport</label>
            {worldSpawn && (
              <span className="text-[11px] font-mono text-th-info-text">
                Spawn: X:{worldSpawn.x} Y:{worldSpawn.y} Z:{worldSpawn.z}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                if (worldSpawn) {
                  onExecuteCommand(`/tp ${player.username} ${worldSpawn.x} ${worldSpawn.y} ${worldSpawn.z}`);
                } else {
                  onExecuteCommand(`/spawn ${player.username}`);
                }
              }}
              className="py-2.5 px-3 bg-th-elevated hover:bg-th-hover border border-th-border-strong rounded-xl text-xs font-medium text-th-ink-2 flex items-center gap-2 transition-colors active:scale-[0.98]"
              title={worldSpawn ? `Teleport ${player.username} to world spawn (${worldSpawn.x}, ${worldSpawn.y}, ${worldSpawn.z})` : `Warp ${player.username} to spawn`}
            >
              <Compass className="w-3.5 h-3.5 text-th-info-text shrink-0" />
              <span className="truncate">
                {worldSpawn
                  ? `TP to Spawn (${worldSpawn.x}, ${worldSpawn.y}, ${worldSpawn.z})`
                  : 'Warp to Spawn (/spawn)'}
              </span>
            </button>

            <button
              onClick={() => onExecuteCommand(`/effect give ${player.username} minecraft:instant_health 1 10 true`)}
              className="py-2.5 px-3 bg-th-elevated hover:bg-th-hover border border-th-border-strong rounded-xl text-xs font-medium text-th-ink-2 flex items-center gap-2 transition-colors active:scale-[0.98]"
            >
              <HeartPulse className="w-3.5 h-3.5 text-th-danger-text shrink-0" />
              <span>Heal Player</span>
            </button>

            <button
              onClick={() => onExecuteCommand(`/effect give ${player.username} minecraft:saturation 1 10 true`)}
              className="py-2.5 px-3 bg-th-elevated hover:bg-th-hover border border-th-border-strong rounded-xl text-xs font-medium text-th-ink-2 flex items-center gap-2 transition-colors active:scale-[0.98]"
            >
              <Drumstick className="w-3.5 h-3.5 text-th-warn-text shrink-0" />
              <span>Feed Player</span>
            </button>

            <button
              onClick={() => onExecuteCommand(`/clear ${player.username}`)}
              className="py-2.5 px-3 bg-th-warn-tint hover:bg-th-warn-tint-hover border border-th-warn-border rounded-xl text-xs font-medium text-th-warn-soft flex items-center gap-2 transition-colors active:scale-[0.98]"
              title="Clears player's inventory (Safety Guard confirmation required)"
            >
              <Trash className="w-3.5 h-3.5 text-th-warn-text shrink-0" />
              <span>Clear Inventory</span>
            </button>
          </div>
        </div>

        {/* High Impact / Moderation Guard Buttons */}
        <div className="pt-4 border-t border-th-border space-y-2">
          <label className="text-xs font-semibold text-th-ink-subtle block">
            Administrative & Moderation (Safety Guard Enabled)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {player.isOp ? (
              <button
                onClick={() => onExecuteCommand(`/deop ${player.username}`)}
                className="py-2.5 px-3 bg-th-warn-tint hover:bg-th-warn-tint-hover border border-th-warn-border rounded-xl text-xs font-semibold text-th-warn-soft flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Revoke OP</span>
              </button>
            ) : (
              <button
                onClick={() => onExecuteCommand(`/op ${player.username}`)}
                className="py-2.5 px-3 bg-th-warn-tint hover:bg-th-warn-tint-hover border border-th-warn-border rounded-xl text-xs font-semibold text-th-warn-soft flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
              >
                <Crown className="w-3.5 h-3.5 text-th-warn-text" />
                <span>Grant Operator (OP)</span>
              </button>
            )}

            <button
              onClick={() => onExecuteCommand(`/kick ${player.username}`)}
              className="py-2.5 px-3 bg-th-danger-tint hover:bg-th-danger-tint-hover border border-th-danger-border rounded-xl text-xs font-semibold text-th-danger-soft flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>Kick Player</span>
            </button>

            <button
              onClick={() => onExecuteCommand(`/ban ${player.username}`)}
              className="py-2.5 px-3 col-span-2 bg-th-danger-btn hover:bg-th-danger-btn-hover border border-th-danger-border rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Ban Account from Server</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
