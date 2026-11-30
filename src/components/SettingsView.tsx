import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  Download,
  Upload,
  Lock,
  Terminal,
  Cpu,
} from 'lucide-react';
import packageJson from '../../package.json';

interface SettingsViewProps {
  hasSandboxServer: boolean;
  hideSandbox: boolean;
  onToggleSandbox: () => void;
  destructiveGuardEnabled: boolean;
  onToggleDestructiveGuard: () => void;
  onExportConfig: () => void;
  onImportConfig: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenVaultModal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  hasSandboxServer,
  hideSandbox,
  onToggleSandbox,
  destructiveGuardEnabled,
  onToggleDestructiveGuard,
  onExportConfig,
  onImportConfig,
  onOpenVaultModal,
}) => {
  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 pb-10 space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="pb-4 border-b border-slate-800/80 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Settings</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Configure global app preferences, destructive command safeguards, configuration backups, and on-device architecture info.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 shrink-0 pt-1">
          v{packageJson.version}
        </span>
      </div>

      {/* Preferences & Safety Controls */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-400 tracking-wide px-1">
          Preferences & Safety
        </h2>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800/80">
          {/* Sandbox Visibility Toggle */}
          <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 shrink-0 mt-0.5">
                {hideSandbox ? (
                  <EyeOff className="w-4 h-4 text-slate-400" />
                ) : (
                  <Eye className="w-4 h-4 text-emerald-400" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Sandbox Demo Visibility</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {hasSandboxServer
                    ? 'Show or hide the offline Sandbox Demo tile in your server list.'
                    : 'No Sandbox Demo server entry is currently present in your server list.'}
                </p>
                <span className="inline-block text-[11px] font-medium mt-1.5 text-slate-300">
                  {hideSandbox ? 'Hidden from server dashboard' : 'Visible on server dashboard'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={!hideSandbox}
              aria-label="Toggle Sandbox visibility"
              disabled={!hasSandboxServer}
              onClick={onToggleSandbox}
              className={`min-h-[44px] min-w-[76px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all shrink-0 whitespace-nowrap active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
                !hideSandbox
                  ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {!hideSandbox ? 'Visible' : 'Hidden'}
            </button>
          </div>

          {/* Destructive Command Protection Toggle */}
          <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${
                  destructiveGuardEnabled
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
              >
                {destructiveGuardEnabled ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Destructive Command Protection</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Intercept high-risk commands (<code className="text-slate-300">/stop</code>,{' '}
                  <code className="text-slate-300">/op</code>,{' '}
                  <code className="text-slate-300">/ban</code>,{' '}
                  <code className="text-slate-300">/clear</code>,{' '}
                  <code className="text-slate-300">/whitelist off</code>) with confirmation prompts before execution. Disabling requires triple confirmation.
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold mt-1.5 ${
                    destructiveGuardEnabled ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {destructiveGuardEnabled
                    ? 'Enabled · Safety prompts active'
                    : 'Disabled · Commands run immediately without warning'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={destructiveGuardEnabled}
              aria-label="Toggle Destructive Command Protection"
              onClick={onToggleDestructiveGuard}
              className={`min-h-[44px] min-w-[76px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all shrink-0 whitespace-nowrap active:scale-[0.98] ${
                destructiveGuardEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                  : 'bg-red-950/70 hover:bg-red-900/80 border-red-700/70 text-red-200'
              }`}
            >
              {destructiveGuardEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>
      </section>

      {/* Configuration Import & Export */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-400 tracking-wide px-1">
          Configuration Backup
        </h2>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">Server Configuration Import & Export</h3>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Back up all configured servers, LAN/public host routes, designated worlds, and encrypted vault secrets as a JSON file, or restore a saved backup.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onExportConfig}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Export Config JSON</span>
            </button>

            <label className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Import Config JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={onImportConfig}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </section>

      {/* App Info Cards (Bottom of Settings) */}
      <section className="space-y-2.5 pt-2">
        <h2 className="text-xs font-semibold text-slate-400 tracking-wide px-1">
          App Info
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onOpenVaultModal}
            className="min-h-[44px] p-3.5 bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-2xl flex items-center justify-between text-left transition-all group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-white truncate">
                  Hardware Crypto Vault · AES-256
                </h3>
                <p className="text-[11px] text-slate-400">RCON secrets encrypted at rest on device</p>
              </div>
            </div>
            <Lock className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition-colors shrink-0 ml-2" />
          </button>

          <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-white truncate">
                Native Android TCP RCON · Direct
              </h3>
              <p className="text-[11px] text-slate-400">Raw SLP & Source RCON directly from device</p>
            </div>
          </div>

          <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 shrink-0">
              <Cpu className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-white truncate">100% Zero-Cloud Storage</h3>
              <p className="text-[11px] text-slate-400">All configs, logs & keys stay on your phone</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
