import React, { useState } from 'react';
import { X, Megaphone, Send, Sparkles } from 'lucide-react';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Broadcast Announcement</h3>
              <p className="text-xs text-slate-400">Send an instant alert to all online players</p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Format selector */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Display Mode</label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setBroadcastType('say')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-all ${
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
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-all ${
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
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Quick Presets</label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {PRESET_MESSAGES.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMessage(preset)}
                  className="w-full text-left p-2 rounded-lg bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors line-clamp-1"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Input text */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Announcement Content</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Enter announcement text..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              required
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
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
