import React from 'react';
import { Server, Plus, ChevronLeft, ShieldCheck, Lock, Settings } from 'lucide-react';
import { MinecraftServer } from '../types/minecraft';

interface NavbarProps {
  selectedServer: MinecraftServer | null;
  isSettingsOpen?: boolean;
  onSelectServer: (server: MinecraftServer | null) => void;
  onOpenSettings?: () => void;
  onCloseSettings?: () => void;
  onOpenAddServer: () => void;
  onOpenVaultModal?: () => void;
  hasPinConfigured?: boolean;
  onLockVault?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  selectedServer,
  isSettingsOpen = false,
  onSelectServer,
  onOpenSettings,
  onCloseSettings,
  onOpenAddServer,
  onOpenVaultModal,
  hasPinConfigured,
  onLockVault,
}) => {
  const showBackButton = Boolean(selectedServer || isSettingsOpen);

  const handleBackClick = () => {
    if (isSettingsOpen) {
      onCloseSettings?.();
      return;
    }
    onSelectServer(null);
  };

  return (
    <header
      className="shrink-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/95 backdrop-blur-md px-3 sm:px-6 pb-2.5 sm:pb-3"
      style={{ paddingTop: 'calc(0.75rem + max(env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px)))' }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {showBackButton && (
            <button
              onClick={handleBackClick}
              className="p-1.5 -ml-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title={isSettingsOpen ? 'Back' : 'Back to Servers'}
              aria-label={isSettingsOpen ? 'Close Settings' : 'Back to Server List'}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onCloseSettings?.();
              onSelectServer(null);
            }}
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Server className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>MineAdmin</span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.2 rounded">
                Android
              </span>
            </div>
          </a>
        </div>

        {/* Zone 2: Navigation / Active Server Indicator */}
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400 whitespace-nowrap">
          {isSettingsOpen ? (
            <span className="text-sm font-semibold text-white">Global Settings</span>
          ) : selectedServer ? (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-white font-semibold">{selectedServer.name}</span>
              <span className="text-xs text-slate-500">
                · {selectedServer.activeHost || selectedServer.host || selectedServer.privateHost}:{selectedServer.port}
              </span>
              {!selectedServer.isSandbox && selectedServer.host && selectedServer.privateHost && (
                <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/50 border border-cyan-800/60 px-1.5 py-0.5 rounded">
                  {(selectedServer.activeRoute || selectedServer.cachedStatus?.activeRoute) === 'private' ? 'LAN' : 'Public'}
                </span>
              )}
              {selectedServer.isSandbox && (
                <span className="ml-1 text-[11px] text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 px-1.5 py-0.5 rounded">
                  Sandbox
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-500">
              Standalone Native TCP RCON · AES-256 Device Vault
            </span>
          )}
        </div>

        {/* Zone 3: Header Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {hasPinConfigured && onLockVault && (
            <button
              onClick={onLockVault}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Lock App with Master PIN"
              aria-label="Lock Vault"
            >
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          )}

          {onOpenVaultModal && (
            <button
              onClick={onOpenVaultModal}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="On-Device AES-256 Security Vault"
              aria-label="Security Vault"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Vault</span>
            </button>
          )}

          {onOpenSettings && (
            <button
              onClick={isSettingsOpen ? onCloseSettings : onOpenSettings}
              className={`hidden md:flex p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap ${
                isSettingsOpen
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Global App Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          )}

          <button
            onClick={onOpenAddServer}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-emerald-950 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xs:inline">Add Server</span>
            <span className="xs:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
};
