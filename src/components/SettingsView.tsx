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
  Palette,
  Check,
  Monitor,
} from 'lucide-react';
import packageJson from '../../package.json';
import {
  APP_THEME_OPTIONS,
  AppThemePreference,
  ResolvedAppTheme,
} from '../utils/theme';

interface SettingsViewProps {
  themePreference: AppThemePreference;
  resolvedTheme: ResolvedAppTheme;
  onChangeTheme: (theme: AppThemePreference) => void;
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
  themePreference,
  resolvedTheme,
  onChangeTheme,
  hasSandboxServer,
  hideSandbox,
  onToggleSandbox,
  destructiveGuardEnabled,
  onToggleDestructiveGuard,
  onExportConfig,
  onImportConfig,
  onOpenVaultModal,
}) => {
  const systemResolvedLabel = resolvedTheme === 'quartz' ? 'Quartz (Light)' : 'Deepslate (Dark)';

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 pb-10 space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="pb-4 border-b border-th-border-soft flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-th-ink">Settings</h1>
          <p className="text-xs sm:text-sm text-th-ink-subtle mt-1">
            Customize your app theme, global preferences, destructive command safeguards, and configuration backups.
          </p>
        </div>
        <span className="text-xs font-mono text-th-ink-subtle shrink-0 pt-1 tabular-nums">
          v{packageJson.version}
        </span>
      </div>

      {/* Appearance & App Themes */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-semibold text-th-ink-subtle tracking-wide">
            Appearance & Theme
          </h2>
          <span className="text-[11px] text-th-ink-dim">
            {themePreference === 'system'
              ? `System · Active: ${systemResolvedLabel}`
              : `Active: ${APP_THEME_OPTIONS.find((t) => t.id === themePreference)?.name ?? 'System'}`}
          </span>
        </div>

        <div className="bg-th-surface border border-th-border rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-th-inset border border-th-border text-th-accent-text shrink-0 mt-0.5">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-th-ink">Minecraft Material Theme</h3>
              <p className="text-xs text-th-ink-subtle mt-0.5 leading-relaxed">
                Switch between System auto-switching (Quartz for Light mode, Deepslate for Dark mode) or mineral palettes inspired by Quartz, Stone, and Deepslate.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {APP_THEME_OPTIONS.map((option) => {
              const isSelected = themePreference === option.id;
              const isSystem = option.id === 'system';

              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChangeTheme(option.id)}
                  className={`min-h-[68px] p-3 rounded-xl border text-left transition-all active:scale-[0.99] flex items-start gap-3 ${
                    isSelected
                      ? 'bg-th-accent-tint border-th-accent-btn-border ring-1 ring-th-accent-border'
                      : 'bg-th-inset-soft hover:bg-th-elevated border-th-border hover:border-th-border-strong'
                  }`}
                >
                  {/* Material Swatch Preview */}
                  <div
                    className="w-10 h-10 rounded-lg border border-th-border-strong overflow-hidden shrink-0 grid grid-cols-2 grid-rows-2 shadow-xs mt-0.5"
                    aria-hidden="true"
                  >
                    {isSystem ? (
                      <>
                        <span style={{ backgroundColor: '#fcf9f5' }} />
                        <span style={{ backgroundColor: '#1f2126' }} />
                        <span style={{ backgroundColor: '#e7dfd4' }} />
                        <span style={{ backgroundColor: '#111215' }} />
                      </>
                    ) : (
                      <>
                        <span style={{ backgroundColor: option.swatches.surface }} />
                        <span style={{ backgroundColor: option.swatches.canvas }} />
                        <span style={{ backgroundColor: option.swatches.inset }} />
                        <span style={{ backgroundColor: option.swatches.accent }} />
                      </>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-th-ink flex items-center gap-1.5 truncate">
                        {isSystem && <Monitor className="w-3.5 h-3.5 text-th-info-text shrink-0" />}
                        <span className="truncate">{option.name}</span>
                      </span>
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 text-th-accent-text shrink-0" />
                      ) : (
                        <span className="text-[10px] font-medium text-th-ink-dim shrink-0">
                          {option.toneLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-th-ink-subtle mt-0.5 leading-snug line-clamp-2">
                      {isSystem && isSelected
                        ? `Using ${systemResolvedLabel}`
                        : option.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Preferences & Safety Controls */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-th-ink-subtle tracking-wide px-1">
          Preferences & Safety
        </h2>

        <div className="bg-th-surface border border-th-border rounded-2xl divide-y divide-th-border-soft">
          {/* Sandbox Visibility Toggle */}
          <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-th-inset border border-th-border text-th-accent-text shrink-0 mt-0.5">
                {hideSandbox ? (
                  <EyeOff className="w-4 h-4 text-th-ink-subtle" />
                ) : (
                  <Eye className="w-4 h-4 text-th-accent-text" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-th-ink">Sandbox Demo Visibility</h3>
                <p className="text-xs text-th-ink-subtle mt-0.5 leading-relaxed">
                  {hasSandboxServer
                    ? 'Show or hide the offline Sandbox Demo tile in your server list.'
                    : 'No Sandbox Demo server entry is currently present in your server list.'}
                </p>
                <span className="inline-block text-[11px] font-medium mt-1.5 text-th-ink-muted">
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
                  ? 'bg-th-accent-btn hover:bg-th-accent-btn-hover border-th-accent-btn-border text-white'
                  : 'bg-th-elevated hover:bg-th-hover border-th-border-strong text-th-ink-muted'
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
                    ? 'bg-th-accent-tint border-th-accent-border text-th-accent-text'
                    : 'bg-th-danger-tint border-th-danger-border text-th-danger-text'
                }`}
              >
                {destructiveGuardEnabled ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-th-ink">Destructive Command Protection</h3>
                <p className="text-xs text-th-ink-subtle mt-0.5 leading-relaxed">
                  Intercept high-risk commands (<code className="text-th-ink-muted">/stop</code>,{' '}
                  <code className="text-th-ink-muted">/op</code>,{' '}
                  <code className="text-th-ink-muted">/ban</code>,{' '}
                  <code className="text-th-ink-muted">/clear</code>,{' '}
                  <code className="text-th-ink-muted">/whitelist off</code>) with confirmation prompts before execution. Disabling requires triple confirmation.
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold mt-1.5 ${
                    destructiveGuardEnabled ? 'text-th-accent-text' : 'text-th-danger-text'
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
                  ? 'bg-th-accent-btn hover:bg-th-accent-btn-hover border-th-accent-btn-border text-white'
                  : 'bg-th-danger-tint hover:bg-th-danger-tint-hover border-th-danger-border text-th-danger-soft'
              }`}
            >
              {destructiveGuardEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>
      </section>

      {/* Configuration Import & Export */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-th-ink-subtle tracking-wide px-1">
          Configuration Backup
        </h2>

        <div className="bg-th-surface border border-th-border rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-th-ink">Server Configuration Import & Export</h3>
            <p className="text-xs text-th-ink-subtle mt-0.5 leading-relaxed">
              Back up all configured servers, LAN/public host routes, designated worlds, and encrypted vault secrets as a JSON file, or restore a saved backup.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onExportConfig}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-th-elevated hover:bg-th-hover border border-th-border-strong text-th-ink-2 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-th-accent-text shrink-0" />
              <span>Export Config JSON</span>
            </button>

            <label className="min-h-[44px] py-2.5 px-4 rounded-xl bg-th-elevated hover:bg-th-hover border border-th-border-strong text-th-ink-2 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4 text-th-info-text shrink-0" />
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
        <h2 className="text-xs font-semibold text-th-ink-subtle tracking-wide px-1">
          App Info
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onOpenVaultModal}
            className="min-h-[44px] p-3.5 bg-th-surface-soft hover:bg-th-surface border border-th-border hover:border-th-accent-border rounded-2xl flex items-center justify-between text-left transition-all group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-th-accent-tint border border-th-accent-border text-th-accent-text group-hover:scale-105 transition-transform shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-th-ink truncate">
                  Hardware Crypto Vault · AES-256
                </h3>
                <p className="text-[11px] text-th-ink-subtle">RCON secrets encrypted at rest on device</p>
              </div>
            </div>
            <Lock className="w-3.5 h-3.5 text-th-ink-dim group-hover:text-th-accent-text transition-colors shrink-0 ml-2" />
          </button>

          <div className="p-3.5 bg-th-surface-soft border border-th-border rounded-2xl flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-th-info-tint border border-th-info-border text-th-info-text shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-th-ink truncate">
                Native Android TCP RCON · Direct
              </h3>
              <p className="text-[11px] text-th-ink-subtle">Raw SLP & Source RCON directly from device</p>
            </div>
          </div>

          <div className="p-3.5 bg-th-surface-soft border border-th-border rounded-2xl flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-th-purple-tint border border-th-purple-border text-th-purple-text shrink-0">
              <Cpu className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-th-ink truncate">100% Zero-Cloud Storage</h3>
              <p className="text-[11px] text-th-ink-subtle">All configs, logs & keys stay on your phone</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
