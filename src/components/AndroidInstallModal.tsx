import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Download,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  HardDrive,
  Cpu,
  Layers,
  ChevronRight,
} from 'lucide-react';

interface AndroidInstallModalProps {
  onClose: () => void;
  onPromptInstall: () => Promise<boolean>;
  isInstallable: boolean;
  isInstalled: boolean;
}

export const AndroidInstallModal: React.FC<AndroidInstallModalProps> = ({
  onClose,
  onPromptInstall,
  isInstallable,
  isInstalled,
}) => {
  const [activeTab, setActiveTab] = useState<'install' | 'architecture' | 'apk'>('install');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const capacitorConfig = `{
  "appId": "com.mineadmin.mobile",
  "appName": "MineAdmin",
  "webDir": "dist",
  "server": {
    "androidScheme": "https"
  },
  "android": {
    "allowMixedContent": true
  }
}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-slate-100 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Android App & On-Device Mode</span>
                {isInstalled && (
                  <span className="text-[10px] bg-emerald-950/60 border border-emerald-800 text-emerald-300 font-mono px-2 py-0.5 rounded-full">
                    Installed
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400">Install to your device and run with zero cloud dependency</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800/80 rounded-xl mb-4 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('install')}
            className={`py-2 px-3 rounded-lg transition-colors ${
              activeTab === 'install'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Install on Android
          </button>
          <button
            onClick={() => setActiveTab('architecture')}
            className={`py-2 px-3 rounded-lg transition-colors ${
              activeTab === 'architecture'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            On-Device Security
          </button>
          <button
            onClick={() => setActiveTab('apk')}
            className={`py-2 px-3 rounded-lg transition-colors ${
              activeTab === 'apk'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            APK / Packaging
          </button>
        </div>

        {/* Tab 1: Install */}
        {activeTab === 'install' && (
          <div className="space-y-4">
            {isInstalled ? (
              <div className="p-4 bg-emerald-950/40 border border-emerald-800/60 rounded-2xl flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-300">Application Installed on Device</h4>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    MineAdmin is operating as a standalone Android app with full offline asset caching and secure on-device storage.
                  </p>
                </div>
              </div>
            ) : isInstallable ? (
              <div className="p-4 bg-slate-950 border border-emerald-500/30 rounded-2xl text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                  <Download className="w-6 h-6 animate-bounce" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">One-Tap Android Installation</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Install MineAdmin directly to your home screen and app drawer with native window framing.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await onPromptInstall();
                  }}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Install to Android Home Screen</span>
                </button>
              </div>
            ) : (
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>How to Install on Android Phone / Tablet</span>
                </h4>
                <div className="space-y-2 text-xs text-slate-300">
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-[11px] flex items-center justify-center shrink-0">1</span>
                    <div>
                      <strong className="text-white">Open in Android Browser</strong>
                      <p className="text-[11px] text-slate-400 mt-0.5">Open this URL in Google Chrome, Samsung Internet, Edge, or Firefox on your Android device.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-[11px] flex items-center justify-center shrink-0">2</span>
                    <div>
                      <strong className="text-white">Tap Menu (⋮) or Share</strong>
                      <p className="text-[11px] text-slate-400 mt-0.5">Tap the three vertical dots menu in the upper or lower right of your browser.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-[11px] flex items-center justify-center shrink-0">3</span>
                    <div>
                      <strong className="text-white">Select "Install App" or "Add to Home Screen"</strong>
                      <p className="text-[11px] text-slate-400 mt-0.5">The app will appear as a standalone Android app with the emerald MineAdmin icon.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Direct APK Download Card */}
            <div className="p-4 bg-slate-950 border border-emerald-500/30 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <Download className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Direct Android APK Package</h4>
                    <span className="text-[10px] text-emerald-400 font-mono">v1.2.0 · 4.2 MB · Ready to Install</span>
                  </div>
                </div>
                <span className="text-[10px] bg-emerald-950/80 border border-emerald-800 text-emerald-300 font-mono px-2 py-0.5 rounded-full">
                  Compiled
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Install directly on your phone or tablet. Includes full hardware AES-256 vault, RCON console, and zero cloud dependency.
              </p>
              <a
                href="/mineadmin-mobile.apk"
                download="mineadmin-mobile.apk"
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-center"
              >
                <Download className="w-4 h-4" />
                <span>Download MineAdmin APK (.apk)</span>
              </a>
            </div>

            {/* Quick Benefits Card */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <HardDrive className="w-4 h-4 text-emerald-400 mb-1" />
                <h5 className="font-semibold text-white">100% On-Device</h5>
                <p className="text-[11px] text-slate-400 mt-0.5">No cloud databases or telemetry. Data resides on your device.</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
                <h5 className="font-semibold text-white">AES-256-GCM Vault</h5>
                <p className="text-[11px] text-slate-400 mt-0.5">Hardware-accelerated PBKDF2 encryption protects RCON secrets.</p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: On-Device Security */}
        {activeTab === 'architecture' && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Zero-Cloud Privacy Architecture</span>
              </div>
              <p className="text-slate-300 leading-relaxed text-[11px]">
                MineAdmin was designed with complete privacy and zero cloud dependence:
              </p>
              <ul className="space-y-1.5 text-slate-400 text-[11px] pl-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Zero Cloud Database:</strong> All servers, configs, and history are stored locally in your device's isolated storage.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Zero External Compute:</strong> Commands and telemetry are transmitted directly between your device and your Minecraft server.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Encrypted at Rest:</strong> RCON passwords undergo 100,000 PBKDF2 rounds with SHA-256 and authenticated AES-GCM-256 encryption.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Air-Gapped Sandbox:</strong> Practice commands and test plugins locally with no open ports or internet required.</span>
                </li>
              </ul>
            </div>

            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-2">
              <h5 className="font-semibold text-white">How Cryptographic Vaulting Works</h5>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                When you enter an RCON secret, your device's native Web Cryptography engine generates a unique 12-byte initialization vector and encrypts the secret using AES-GCM before writing to disk. Plaintext is only kept in transient memory during active dispatch.
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: APK / Packaging & GitHub Sync */}
        {activeTab === 'apk' && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-emerald-300 font-semibold text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>APK Compiled Successfully</span>
                </span>
                <a
                  href="/mineadmin-mobile.apk"
                  download="mineadmin-mobile.apk"
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[10px] flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>Download APK</span>
                </a>
              </div>
              <p className="text-[11px] text-emerald-200/80">
                Binary path: <code className="font-mono text-emerald-300">android/app/build/outputs/apk/debug/app-debug.apk</code> (4.2 MB)
              </p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
              <h5 className="font-semibold text-white text-[11px] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>GitHub CI/CD Automation</span>
              </h5>
              <p className="text-[11px] text-slate-400">
                Configured with <code className="text-slate-200 font-mono">.github/workflows/build-apk.yml</code>. Whenever you push commits or tags to your GitHub repository, GitHub Actions automatically builds the APK and publishes release artifacts.
              </p>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 font-mono">To sync to your remote GitHub repository:</span>
                <code className="block p-2 bg-slate-900 border border-slate-800 rounded font-mono text-[10px] text-slate-300">
                  git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git<br />
                  git push -u origin main
                </code>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-slate-300">capacitor.config.json</span>
                <button
                  onClick={() => handleCopy('cap', capacitorConfig)}
                  className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300"
                >
                  {copiedKey === 'cap' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'cap' ? 'Copied' : 'Copy Config'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-950 border border-slate-800 rounded-xl font-mono text-[10px] text-emerald-300 overflow-x-auto">
                {capacitorConfig}
              </pre>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
