import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-red-500/30 rounded-2xl p-6 shadow-2xl shadow-red-950/40 text-slate-100">
        {/* Header Icon & Close */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${check.impactLevel === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
              {check.impactLevel === 'CRITICAL' ? <ShieldAlert className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">{check.title}</h3>
              <span className={`text-[11px] font-semibold tracking-wider uppercase ${check.impactLevel === 'CRITICAL' ? 'text-red-400' : 'text-amber-400'}`}>
                {check.impactLevel} Action Required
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

        {/* Command Box */}
        <div className="mb-4">
          <label className="text-xs text-slate-400 block mb-1">Target Command to Execute:</label>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-sm text-emerald-400 overflow-x-auto select-all">
            {command}
          </div>
        </div>

        {/* Warning text */}
        <div className="mb-6 p-3 bg-red-950/30 border border-red-900/50 rounded-lg text-xs leading-relaxed text-red-200">
          <span className="font-semibold text-red-100 block mb-1">Impact Warning:</span>
          {check.warning}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 text-sm font-medium hover:bg-slate-700 transition-colors active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold shadow-lg shadow-red-900/30 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <ShieldAlert className="w-4 h-4" />
            Confirm & Execute
          </button>
        </div>
      </div>
    </div>
  );
};
