import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
} from 'lucide-react';
import {
  hasMasterPin,
  setMasterPin,
  verifyMasterPin,
  clearMasterPin,
  isBiometricUnlockEnabled,
  setBiometricUnlockEnabled,
} from '../utils/cryptoVault';
import { getBiometricAvailability, promptBiometricUnlock } from '../utils/apiClient';
import { MinecraftServer } from '../types/minecraft';

interface VaultSecurityModalProps {
  onClose: () => void;
  servers: MinecraftServer[];
  onPinUpdated?: () => void;
  onLockVault?: () => void;
}

export const VaultSecurityModal: React.FC<VaultSecurityModalProps> = ({
  onClose,
  servers,
  onPinUpdated,
  onLockVault,
}) => {
  const [pinConfigured, setPinConfigured] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricInfo, setBiometricInfo] = useState<{
    available: boolean;
    status: string;
    label: string;
  }>({
    available: false,
    status: 'checking',
    label: 'Checking device support...',
  });
  const [enableBiometricOnPinSave, setEnableBiometricOnPinSave] = useState(false);
  const [isCheckingBiometrics, setIsCheckingBiometrics] = useState(false);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setPinConfigured(hasMasterPin());
    setBiometricEnabled(isBiometricUnlockEnabled());
    getBiometricAvailability().then((info) => {
      setBiometricInfo(info);
    });
  }, []);

  const handleToggleBiometrics = async () => {
    setFeedback(null);
    if (!pinConfigured) {
      setFeedback({
        type: 'error',
        message: 'Set a Master PIN first so you always have a fallback unlock method.',
      });
      return;
    }

    if (biometricEnabled) {
      setBiometricUnlockEnabled(false);
      setBiometricEnabled(false);
      setFeedback({
        type: 'success',
        message: 'Biometric unlock disabled. Master PIN unlock remains active.',
      });
      onPinUpdated?.();
      return;
    }

    if (!biometricInfo.available) {
      setFeedback({
        type: 'error',
        message: biometricInfo.label || 'Biometric authentication is not available on this device.',
      });
      return;
    }

    setIsCheckingBiometrics(true);
    try {
      const res = await promptBiometricUnlock({
        title: 'Enable Biometric Unlock',
        subtitle: 'Verify your fingerprint or face to unlock MineAdmin Vault',
        negativeButtonText: 'Cancel',
      });
      if (res.authenticated) {
        setBiometricUnlockEnabled(true);
        setBiometricEnabled(true);
        setFeedback({
          type: 'success',
          message: 'Device biometric unlock enabled alongside your Master PIN.',
        });
        onPinUpdated?.();
      } else if (!res.cancelled) {
        setFeedback({
          type: 'error',
          message: res.error || 'Biometric verification failed.',
        });
      }
    } finally {
      setIsCheckingBiometrics(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (pinConfigured) {
      const isValid = await verifyMasterPin(currentPin);
      if (!isValid) {
        setFeedback({ type: 'error', message: 'Current Master PIN is incorrect' });
        return;
      }
    }

    if (newPin.length < 4) {
      setFeedback({ type: 'error', message: 'Master PIN must be at least 4 digits' });
      return;
    }

    if (newPin !== confirmPin) {
      setFeedback({ type: 'error', message: 'New PINs do not match' });
      return;
    }

    await setMasterPin(newPin);
    setPinConfigured(true);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');

    if (!pinConfigured && enableBiometricOnPinSave && biometricInfo.available) {
      setIsCheckingBiometrics(true);
      try {
        const res = await promptBiometricUnlock({
          title: 'Enable Biometric Unlock',
          subtitle: 'Verify your fingerprint or face to unlock MineAdmin Vault',
          negativeButtonText: 'Skip for Now',
        });
        if (res.authenticated) {
          setBiometricUnlockEnabled(true);
          setBiometricEnabled(true);
          setEnableBiometricOnPinSave(false);
          setFeedback({
            type: 'success',
            message: 'Master PIN and biometric unlock configured successfully!',
          });
          onPinUpdated?.();
          return;
        }
      } finally {
        setIsCheckingBiometrics(false);
      }
    }

    setFeedback({ type: 'success', message: 'Master PIN configured successfully!' });
    onPinUpdated?.();
  };

  const handleRemovePin = async () => {
    if (pinConfigured) {
      const isValid = await verifyMasterPin(currentPin);
      if (!isValid) {
        setFeedback({ type: 'error', message: 'Enter your current PIN to remove protection' });
        return;
      }
    }
    clearMasterPin();
    setPinConfigured(false);
    setBiometricEnabled(false);
    setEnableBiometricOnPinSave(false);
    setCurrentPin('');
    setFeedback({ type: 'success', message: 'Master PIN and biometric unlock removed. Hardware vault remains active.' });
    onPinUpdated?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-slate-100 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Device Security Vault</h3>
              <p className="text-xs text-slate-400">AES-256-GCM hardware protection</p>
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

        {/* Status Card */}
        <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 mb-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Encryption Standard</span>
            <span className="text-xs font-mono font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded">
              AES-256-GCM
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Key Derivation</span>
            <span className="text-xs font-mono text-slate-200">PBKDF2 (100k rounds)</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Protected Servers</span>
            <span className="text-xs font-mono text-white">
              {servers.filter((s) => !s.isSandbox).length} live servers configured
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Device Master PIN</span>
            <span className={`text-xs font-semibold ${pinConfigured ? 'text-emerald-400' : 'text-slate-400'}`}>
              {pinConfigured ? 'Enabled & Locked' : 'Disabled (Device-Key Only)'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Device Biometrics</span>
            <span
              className={`text-xs font-semibold ${
                biometricEnabled
                  ? biometricInfo.available
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                  : 'text-slate-400'
              }`}
            >
              {biometricEnabled
                ? biometricInfo.available
                  ? 'Enabled (Fingerprint / Face)'
                  : 'Enabled (PIN Fallback)'
                : biometricInfo.available
                ? 'Available (Disabled)'
                : biometricInfo.label}
            </span>
          </div>
        </div>

        {/* Device Biometrics Unlock Card */}
        <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl mb-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-xl border shrink-0 ${
                biometricEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <Fingerprint className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-white">Biometric Unlock Option</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                {pinConfigured
                  ? biometricInfo.available
                    ? 'Unlock the vault with your fingerprint or face, with Master PIN always available as fallback.'
                    : biometricInfo.label
                  : 'Configure a Master PIN below first, then unlock faster using your device biometrics.'}
              </p>
            </div>
          </div>

          {pinConfigured && (
            <button
              type="button"
              onClick={handleToggleBiometrics}
              disabled={isCheckingBiometrics || (!biometricEnabled && !biometricInfo.available)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border transition-all active:scale-[0.98] disabled:opacity-50 ${
                biometricEnabled
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300'
              }`}
            >
              {isCheckingBiometrics
                ? 'Verifying...'
                : biometricEnabled
                ? 'Disable'
                : 'Enable'}
            </button>
          )}
        </div>

        {/* Master PIN Settings Form */}
        <form onSubmit={handleSavePin} className="space-y-3">
          <div>
            <h4 className="text-xs font-bold text-white mb-1">
              {pinConfigured ? 'Change Master PIN' : 'Optional: Set Device Master PIN'}
            </h4>
            <p className="text-[11px] text-slate-400 mb-2">
              Add a personal 4-8 digit passcode to require authorization before accessing saved RCON servers.
            </p>
          </div>

          {pinConfigured && (
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Current Master PIN *</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="Enter current PIN"
                maxLength={8}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">New PIN</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="4-8 digits"
                maxLength={8}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Confirm PIN</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Repeat PIN"
                maxLength={8}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
          </div>

          {!pinConfigured && biometricInfo.available && (
            <label className="flex items-center gap-2 text-xs text-slate-300 pt-0.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enableBiometricOnPinSave}
                onChange={(e) => setEnableBiometricOnPinSave(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
              />
              <span>Also enable device biometric unlock (Fingerprint / Face)</span>
            </label>
          )}

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="text-slate-400 hover:text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPin ? 'Hide PIN' : 'Show PIN'}</span>
            </button>

            {pinConfigured && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="text-red-400 hover:text-red-300 transition-colors"
              >
                Disable PIN
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                  : 'bg-red-950/40 border-red-800/60 text-red-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
            {pinConfigured && onLockVault && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockVault();
                }}
                className="py-2 px-3 bg-amber-950/50 hover:bg-amber-900/70 border border-amber-800/60 text-amber-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isCheckingBiometrics}
              className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {pinConfigured ? 'Update PIN' : 'Save PIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
