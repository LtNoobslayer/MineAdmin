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
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-th-backdrop backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-th-surface border border-th-danger-border rounded-2xl p-6 shadow-2xl text-th-ink-2">
        {/* Header Icon & Close */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                check.impactLevel === 'CRITICAL'
                  ? 'bg-th-danger-tint text-th-danger-text border-th-danger-border'
                  : 'bg-th-warn-tint text-th-warn-text border-th-warn-border'
              }`}
            >
              {step === 2 && !check.secondConfirmTitle ? (
                <Crown className="w-6 h-6" />
              ) : check.impactLevel === 'CRITICAL' ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-th-ink tracking-tight">
                {step === 2 ? 'Final Verification Required' : check.title}
              </h3>
              <span
                className={`text-[11px] font-semibold tracking-wider uppercase ${
                  check.impactLevel === 'CRITICAL' ? 'text-th-danger-text' : 'text-th-warn-text'
                }`}
              >
                {needsSecondConfirm
                  ? `Step ${step} of 2 · ${check.impactLevel} Action`
                  : `${check.impactLevel} Action Required`}
              </span>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-th-ink-subtle hover:text-th-ink transition-colors rounded-lg hover:bg-th-elevated"
            aria-label="Cancel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Command / Target Action Box */}
        <div className="mb-4">
          <label className="text-xs text-th-ink-subtle block mb-1">
            {check.targetLabel || 'Target Command to Execute:'}
          </label>
          <div className="bg-th-inset border border-th-border rounded-lg p-3 font-mono text-sm text-th-accent-text overflow-x-auto select-all">
            {command}
          </div>
        </div>

        {/* Warning text */}
        {step === 1 ? (
          <div className="mb-6 p-3 bg-th-danger-tint border border-th-danger-border rounded-lg text-xs leading-relaxed text-th-danger-soft">
            <span className="font-semibold text-th-danger-text block mb-1">Impact Warning:</span>
            {check.warning}
          </div>
        ) : (
          <div className="mb-6 p-3.5 bg-th-warn-tint border border-th-warn-border rounded-lg text-xs leading-relaxed text-th-warn-soft space-y-1.5">
            <span className="font-bold text-th-warn-text block">
              {check.secondConfirmTitle || 'Second Confirmation — Operator Privileges'}
            </span>
            <p>
              {check.secondConfirmWarning || (
                <>
                  Are you completely sure you want to grant{' '}
                  <strong className="text-th-ink">{check.targetEntity || 'this player'}</strong> full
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
            className="flex-1 py-2.5 px-4 rounded-xl border border-th-border-strong bg-th-elevated text-th-ink-2 text-sm font-medium hover:bg-th-hover transition-colors active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={handlePrimaryClick}
            className={`flex-1 py-2.5 px-4 rounded-xl text-white text-sm font-semibold shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
              step === 2
                ? 'bg-th-warn-btn hover:bg-th-warn-btn-hover'
                : 'bg-th-danger-btn hover:bg-th-danger-btn-hover'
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
