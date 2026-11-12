import React, { useState } from 'react';
import { X, Network, CheckCircle2, AlertCircle, Wifi, RotateCcw } from 'lucide-react';
import { getGatewayUrl, setGatewayUrl, DEFAULT_ANDROID_GATEWAY, isNativeAndroid } from '../utils/apiClient';

interface GatewaySettingsModalProps {
  onClose: () => void;
  onSaved?: () => void;
}

export const GatewaySettingsModal: React.FC<GatewaySettingsModalProps> = ({
  onClose,
  onSaved,
}) => {
  const [url, setUrl] = useState(() => getGatewayUrl() || DEFAULT_ANDROID_GATEWAY);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);

    const testTarget = url.trim().replace(/\/+$/, '');
    try {
      const res = await fetch(`${testTarget}/api/minecraft/ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isSandbox: true }),
      });

      const text = await res.text();
      if (text && !text.trim().startsWith('<')) {
        const parsed = JSON.parse(text);
        if (parsed.online !== undefined) {
          setTestResult({ success: true, message: 'Connected successfully to Minecraft Bridge Gateway!' });
        } else {
          setTestResult({ success: false, message: 'Connected, but received unexpected payload from bridge.' });
        }
      } else {
        setTestResult({ success: false, message: 'Gateway returned HTML. Ensure the URL points to your MineAdmin server.' });
      }
    } catch (err: any) {
      setTestResult({ success: false, message: `Could not reach bridge: ${err.message || 'Connection failed'}` });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setGatewayUrl(url.trim());
    if (onSaved) onSaved();
    onClose();
  };

  const handleReset = () => {
    setUrl(DEFAULT_ANDROID_GATEWAY);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-slate-100 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Bridge Gateway Settings</h3>
              <p className="text-xs text-slate-400">
                {isNativeAndroid() ? 'Android Native APK Mode' : 'Web & Container Mode'}
              </p>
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

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Live Minecraft Bridge URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://ais-dev-...run.app"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-cyan-500"
              required
            />
            <p className="text-[11px] text-slate-400 mt-1 leading-normal">
              Android apps cannot open raw TCP sockets directly without an HTTP bridge. This gateway executes live RCON and Server List Pings for your servers.
            </p>
          </div>

          {/* Test Connection Button */}
          <div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !url.trim()}
                className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700/80 border border-slate-700/70 rounded-xl text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Wifi className={`w-3.5 h-3.5 ${testing ? 'animate-pulse text-cyan-400' : 'text-slate-400'}`} />
                <span>{testing ? 'Testing Gateway...' : 'Test Gateway Connection'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-colors"
                title="Reset to default cloud bridge URL"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {testResult && (
              <div
                className={`mt-2 p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                  testResult.success
                    ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                    : 'bg-red-950/40 border-red-800/60 text-red-300'
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98]"
            >
              Save Gateway
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
