import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, X, Crown } from 'lucide-react';
import { DestructiveCommandCheck } from '../types/minecraft';

interface DestructiveConfirmModalProps {
  check: DestructiveCommandCheck;
  command: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DestructiveConfirmModal: React.FC<DestructiveConfirmModalProps> = ({
  check,
  command,
  onConfirm,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  useEffect(() => {
    setStep(1);
  }, [command, check.title]);

  const needsSecondConfirm = Boolean(check.requireDoubleConfirm);

  const handlePrimaryClick = () => {
    if (needsSecondConfirm && step === 1) {
      setStep(2);
      return;
    }
    onConfirm();
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-red-500/30 rounded-2xl p-6 shadow-2xl shadow-red-950/40 text-slate-100">
        {/* Header Icon & Close */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${check.impactLevel === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
              {step === 2 && !check.secondConfirmTitle ? (
                <Crown className="w-6 h-6" />
              ) : check.impactLevel === 'CRITICAL' ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">
                {step === 2 ? 'Final Verification Required' : check.title}
              </h3>
              <span className={`text-[11px] font-semibold tracking-wider uppercase ${check.impactLevel === 'CRITICAL' ? 'text-red-400' : 'text-amber-400'}`}>
                {needsSecondConfirm
                  ? `Step ${step} of 2 · ${check.impactLevel} Action`
                  : `${check.impactLevel} Action Required`}
              </span>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-slate-400 hover:text-slate-200 transition-colors rounded-lg hover:bg-slate-800"
            aria-label="Cancel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Command / Target Action Box */}
        <div className="mb-4">
          <label className="text-xs text-slate-400 block mb-1">
            {check.targetLabel || 'Target Command to Execute:'}
          </label>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-sm text-emerald-400 overflow-x-auto select-all">
            {command}
          </div>
        </div>

        {/* Warning text */}
        {step === 1 ? (
          <div className="mb-6 p-3 bg-red-950/30 border border-red-900/50 rounded-lg text-xs leading-relaxed text-red-200">
            <span className="font-semibold text-red-100 block mb-1">Impact Warning:</span>
            {check.warning}
          </div>
        ) : (
          <div className="mb-6 p-3.5 bg-amber-950/40 border border-amber-600/50 rounded-lg text-xs leading-relaxed text-amber-100 space-y-1.5">
            <span className="font-bold text-amber-300 block">
              {check.secondConfirmTitle || 'Second Confirmation — Operator Privileges'}
            </span>
            <p>
              {check.secondConfirmWarning || (
                <>
                  Are you completely sure you want to grant{' '}
                  <strong className="text-white">{check.targetEntity || 'this player'}</strong> full
                  administrative control over your server, world, and other players?
                </>
              )}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 text-sm font-medium hover:bg-slate-700 transition-colors active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={handlePrimaryClick}
            className={`flex-1 py-2.5 px-4 rounded-xl text-white text-sm font-semibold shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
              step === 2
                ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/30'
                : 'bg-red-600 hover:bg-red-500 shadow-red-900/30'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>
              {needsSecondConfirm && step === 1
                ? 'Continue (1/2)'
                : step === 2
                ? check.secondConfirmButtonLabel || 'Yes, Grant OP (2/2)'
                : 'Confirm & Execute'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
