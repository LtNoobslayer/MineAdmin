import React from 'react';
import { Server, Plus, ChevronLeft, Terminal, Users, Sparkles } from 'lucide-react';
import { MinecraftServer } from '../types/minecraft';

interface NavbarProps {
  selectedServer: MinecraftServer | null;
  onSelectServer: (server: MinecraftServer | null) => void;
  onOpenAddServer: () => void;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  selectedServer,
  onSelectServer,
  onOpenAddServer,
  activeTab,
  onTabChange,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md px-4 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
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
            <span>MineAdmin</span>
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
              Java Server Management & Console Automation
            </span>
          )}
        </div>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenAddServer}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-emerald-950"
          >
            <Plus className="w-4 h-4" />
            <span>Add Server</span>
          </button>
        </div>
      </div>
    </header>
  );
};
