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
      className="shrink-0 z-40 w-full border-b border-th-border-soft bg-th-chrome backdrop-blur-md px-3 sm:px-6 pb-2.5 sm:pb-3"
      style={{ paddingTop: 'calc(0.75rem + max(env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px)))' }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {showBackButton && (
            <button
              onClick={handleBackClick}
              className="p-1.5 -ml-1 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors"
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
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-th-ink whitespace-nowrap"
          >
            <div className="w-7 h-7 rounded-lg bg-th-accent-tint border border-th-accent-border flex items-center justify-center text-th-accent-text">
              <Server className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>MineAdmin</span>
              <span className="text-[10px] font-mono text-th-accent-text bg-th-accent-tint border border-th-accent-border px-1.5 py-0.2 rounded">
                Android
              </span>
            </div>
          </a>
        </div>

        {/* Zone 2: Navigation / Active Server Indicator */}
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-th-ink-subtle whitespace-nowrap">
          {isSettingsOpen ? (
            <span className="text-sm font-semibold text-th-ink">Global Settings</span>
          ) : selectedServer ? (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-th-accent-text" />
              <span className="text-th-ink font-semibold">{selectedServer.name}</span>
              <span className="text-xs text-th-ink-dim">
                · {selectedServer.activeHost || selectedServer.host || selectedServer.privateHost}:{selectedServer.port}
              </span>
              {!selectedServer.isSandbox && selectedServer.host && selectedServer.privateHost && (
                <span className="text-[10px] font-mono text-th-info-soft bg-th-info-tint border border-th-info-border px-1.5 py-0.5 rounded">
                  {(selectedServer.activeRoute || selectedServer.cachedStatus?.activeRoute) === 'private' ? 'LAN' : 'Public'}
                </span>
              )}
              {selectedServer.isSandbox && (
                <span className="ml-1 text-[11px] text-th-accent-text bg-th-accent-tint border border-th-accent-border px-1.5 py-0.5 rounded">
                  Sandbox
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-th-ink-dim">
              Standalone Native TCP RCON · AES-256 Device Vault
            </span>
          )}
        </div>

        {/* Zone 3: Header Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {hasPinConfigured && onLockVault && (
            <button
              onClick={onLockVault}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-th-surface hover:bg-th-elevated border border-th-border text-th-ink-muted hover:text-th-warn-soft text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Lock App with Master PIN"
              aria-label="Lock Vault"
            >
              <Lock className="w-4 h-4 text-th-warn-text shrink-0" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          )}

          {onOpenVaultModal && (
            <button
              onClick={onOpenVaultModal}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-th-surface hover:bg-th-elevated border border-th-border text-th-ink-muted hover:text-th-accent-soft text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="On-Device AES-256 Security Vault"
              aria-label="Security Vault"
            >
              <ShieldCheck className="w-4 h-4 text-th-accent-text shrink-0" />
              <span className="hidden sm:inline">Vault</span>
            </button>
          )}

          {onOpenSettings && (
            <button
              onClick={isSettingsOpen ? onCloseSettings : onOpenSettings}
              className={`hidden md:flex p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap ${
                isSettingsOpen
                  ? 'bg-th-accent-tint border-th-accent-btn-border text-th-accent-soft'
                  : 'bg-th-surface hover:bg-th-elevated border-th-border text-th-ink-muted hover:text-th-ink'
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
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-th-accent-btn hover:bg-th-accent-btn-hover text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-th-accent-shadow whitespace-nowrap"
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
