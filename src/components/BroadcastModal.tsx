import React, { useState } from 'react';
import { X, Megaphone, Send } from 'lucide-react';

interface BroadcastModalProps {
  onClose: () => void;
  onSendBroadcast: (command: string) => void;
}

const PRESET_MESSAGES = [
  '⚡ Scheduled server restart in 5 minutes. Please wrap up trades and find shelter!',
  '🛡️ Server backup commencing now. You may experience minor block lag for ~30 seconds.',
  '🏆 Community build contest is now live at spawn coordinates (0, 70, 0)!',
  '🧹 Ground item cleanup in 60 seconds. Pick up your valuable dropped gear!',
  '👋 Welcome all new players to the server! Read /rules for community guidelines.',
];

export const BroadcastModal: React.FC<BroadcastModalProps> = ({
  onClose,
  onSendBroadcast,
}) => {
  const [message, setMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<'say' | 'title'>('say');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    if (broadcastType === 'say') {
      onSendBroadcast(`/say ${message.trim()}`);
    } else {
      onSendBroadcast(`/title @a title {"text":"${message.trim()}","color":"gold","bold":true}`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl text-slate-100 max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">Broadcast Announcement</h3>
              <p className="text-xs text-slate-400 truncate">Send an instant alert to all online players</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
            {/* Format selector */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Display Mode</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBroadcastType('say')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-medium leading-tight transition-all ${
                    broadcastType === 'say'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chat Message (/say)
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastType('title')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-medium leading-tight transition-all ${
                    broadcastType === 'title'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Screen Banner (/title)
                </button>
              </div>
            </div>

            {/* Quick presets */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Quick Presets</label>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {PRESET_MESSAGES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMessage(preset)}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 text-xs leading-snug text-slate-300 hover:text-white transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Input text */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-2">Announcement Content</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder="Enter announcement text..."
                className="w-full min-h-[92px] bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                required
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2.5 px-4 py-3.5 sm:px-6 border-t border-slate-800 bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!message.trim()}
              className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Broadcast</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
