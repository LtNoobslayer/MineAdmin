import React from 'react';
import { Server, Plus, ChevronLeft, Smartphone, ShieldCheck, Lock, Network } from 'lucide-react';
import { MinecraftServer } from '../types/minecraft';

interface NavbarProps {
  selectedServer: MinecraftServer | null;
  onSelectServer: (server: MinecraftServer | null) => void;
  onOpenAddServer: () => void;
  onOpenAndroidModal?: () => void;
  onOpenVaultModal?: () => void;
  onOpenGatewayModal?: () => void;
  isPWAInstalled?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  selectedServer,
  onSelectServer,
  onOpenAddServer,
  onOpenAndroidModal,
  onOpenVaultModal,
  onOpenGatewayModal,
  isPWAInstalled,
}) => {
  return (
    <header
      className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/95 backdrop-blur-md px-3 sm:px-6 pb-2.5 sm:pb-3"
      style={{ paddingTop: 'max(1.75rem, calc(0.75rem + env(safe-area-inset-top, 0px)))' }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {selectedServer && (
            <button
              onClick={() => onSelectServer(null)}
              className="p-1.5 -ml-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title="Back to Servers"
              aria-label="Back to Server List"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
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
                Mobile
              </span>
            </div>
          </a>
        </div>

        {/* Zone 2: Navigation / Active Server Indicator */}
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400 whitespace-nowrap">
          {selectedServer ? (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-white font-semibold">{selectedServer.name}</span>
              <span className="text-xs text-slate-500">· {selectedServer.host}:{selectedServer.port}</span>
              {selectedServer.isSandbox && (
                <span className="ml-1 text-[11px] text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 px-1.5 py-0.5 rounded">
                  Sandbox
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-500">
              On-Device Java Server Manager · Encrypted RCON Vault
            </span>
          )}
        </div>

        {/* Zone 3: Header Actions: Vault, Gateway / Android Install, Add Server */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Security Vault Button */}
          {onOpenVaultModal && (
            <button
              onClick={onOpenVaultModal}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="On-Device AES-256 Security Vault"
              aria-label="Security Vault"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Vault</span>
            </button>
          )}

          {/* Gateway Button (shown when installed on Android or in native app) */}
          {isPWAInstalled && onOpenGatewayModal && (
            <button
              onClick={onOpenGatewayModal}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Configure Live Server Gateway"
              aria-label="Gateway Settings"
            >
              <Network className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">Gateway</span>
            </button>
          )}

          {/* Android Install Button (only shown if NOT installed yet) */}
          {!isPWAInstalled && onOpenAndroidModal && (
            <button
              onClick={onOpenAndroidModal}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Android App Installation & APK Details"
              aria-label="Android App"
            >
              <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {/* Add Server Button */}
          <button
            onClick={onOpenAddServer}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-emerald-950"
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

