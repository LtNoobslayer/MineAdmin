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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-th-backdrop backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-th-surface border border-th-border rounded-3xl p-5 sm:p-6 shadow-2xl text-th-ink-2 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-th-border mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-th-accent-tint border border-th-accent-border text-th-accent-text">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-th-ink">Device Security Vault</h3>
              <p className="text-xs text-th-ink-subtle">AES-256-GCM hardware protection</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Card */}
        <div className="p-3.5 bg-th-inset border border-th-border rounded-2xl space-y-2 mb-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-th-ink-subtle">Encryption Standard</span>
            <span className="text-xs font-mono font-semibold text-th-accent-text bg-th-accent-tint border border-th-accent-border px-2 py-0.5 rounded">
              AES-256-GCM
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-th-ink-subtle">Key Derivation</span>
            <span className="text-xs font-mono text-th-ink-2">PBKDF2 (100k rounds)</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-th-ink-subtle">Protected Servers</span>
            <span className="text-xs font-mono text-th-ink">
              {servers.filter((s) => !s.isSandbox).length} live servers configured
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-th-ink-subtle">Device Master PIN</span>
            <span className={`text-xs font-semibold ${pinConfigured ? 'text-th-accent-text' : 'text-th-ink-subtle'}`}>
              {pinConfigured ? 'Enabled & Locked' : 'Disabled (Device-Key Only)'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-th-ink-subtle">Device Biometrics</span>
            <span
              className={`text-xs font-semibold ${
                biometricEnabled
                  ? biometricInfo.available
                    ? 'text-th-accent-text'
                    : 'text-th-warn-text'
                  : 'text-th-ink-subtle'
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
        <div className="p-3.5 bg-th-inset-soft border border-th-border rounded-2xl mb-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-xl border shrink-0 ${
                biometricEnabled
                  ? 'bg-th-accent-tint border-th-accent-border text-th-accent-text'
                  : 'bg-th-surface border-th-border text-th-ink-subtle'
              }`}
            >
              <Fingerprint className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-th-ink">Biometric Unlock Option</h4>
              <p className="text-[11px] text-th-ink-subtle leading-relaxed mt-0.5">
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
                  ? 'bg-th-elevated hover:bg-th-hover border-th-border-strong text-th-ink-2'
                  : 'bg-th-accent-tint hover:bg-th-accent-tint-hover border-th-accent-border text-th-accent-soft'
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
            <h4 className="text-xs font-bold text-th-ink mb-1">
              {pinConfigured ? 'Change Master PIN' : 'Optional: Set Device Master PIN'}
            </h4>
            <p className="text-[11px] text-th-ink-subtle mb-2">
              Add a personal 4-8 digit passcode to require authorization before accessing saved RCON servers.
            </p>
          </div>

          {pinConfigured && (
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-1">Current Master PIN *</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="Enter current PIN"
                maxLength={8}
                className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-accent-btn-border"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-1">New PIN</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="4-8 digits"
                maxLength={8}
                className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-accent-btn-border"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-1">Confirm PIN</label>
              <input
                type={showPin ? 'text' : 'password'}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Repeat PIN"
                maxLength={8}
                className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-accent-btn-border"
                required
              />
            </div>
          </div>

          {!pinConfigured && biometricInfo.available && (
            <label className="flex items-center gap-2 text-xs text-th-ink-muted pt-0.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enableBiometricOnPinSave}
                onChange={(e) => setEnableBiometricOnPinSave(e.target.checked)}
                className="rounded border-th-border-strong bg-th-inset text-th-accent-btn focus:ring-th-accent-btn"
              />
              <span>Also enable device biometric unlock (Fingerprint / Face)</span>
            </label>
          )}

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="text-th-ink-subtle hover:text-th-ink flex items-center gap-1.5 transition-colors"
            >
              {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPin ? 'Hide PIN' : 'Show PIN'}</span>
            </button>

            {pinConfigured && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="text-th-danger-text hover:text-th-danger-soft transition-colors"
              >
                Disable PIN
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-th-accent-tint border-th-accent-border text-th-accent-soft'
                  : 'bg-th-danger-tint border-th-danger-border text-th-danger-soft'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-th-accent-text" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-th-danger-text" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-3 border-t border-th-border">
            {pinConfigured && onLockVault && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockVault();
                }}
                className="py-2 px-3 bg-th-warn-tint hover:bg-th-warn-tint-hover border border-th-warn-border text-th-warn-soft text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-3 bg-th-elevated hover:bg-th-hover text-th-ink-muted text-xs font-semibold rounded-xl transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isCheckingBiometrics}
              className="flex-1 py-2 px-3 bg-th-accent-btn hover:bg-th-accent-btn-hover text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {pinConfigured ? 'Update PIN' : 'Save PIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
