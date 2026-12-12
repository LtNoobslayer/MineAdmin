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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-th-backdrop backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-th-surface border border-th-border rounded-2xl shadow-2xl text-th-ink-2 max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-th-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-th-accent-tint border border-th-accent-border text-th-accent-text shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-th-ink truncate">Broadcast Announcement</h3>
              <p className="text-xs text-th-ink-subtle truncate">Send an instant alert to all online players</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
            {/* Format selector */}
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-2">Display Mode</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-th-inset border border-th-border rounded-xl">
                <button
                  type="button"
                  onClick={() => setBroadcastType('say')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-medium leading-tight transition-all ${
                    broadcastType === 'say'
                      ? 'bg-th-accent-btn text-white shadow-sm'
                      : 'text-th-ink-subtle hover:text-th-ink'
                  }`}
                >
                  Chat Message (/say)
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastType('title')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-medium leading-tight transition-all ${
                    broadcastType === 'title'
                      ? 'bg-th-accent-btn text-white shadow-sm'
                      : 'text-th-ink-subtle hover:text-th-ink'
                  }`}
                >
                  Screen Banner (/title)
                </button>
              </div>
            </div>

            {/* Quick presets */}
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-2">Quick Presets</label>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {PRESET_MESSAGES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMessage(preset)}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-th-inset-soft hover:bg-th-elevated border border-th-border text-xs leading-snug text-th-ink-muted hover:text-th-ink transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Input text */}
            <div>
              <label className="text-xs font-semibold text-th-ink-muted block mb-2">Announcement Content</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder="Enter announcement text..."
                className="w-full min-h-[92px] bg-th-inset border border-th-border rounded-xl px-3.5 py-2.5 text-sm leading-relaxed text-th-ink placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border resize-none"
                required
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2.5 px-4 py-3.5 sm:px-6 border-t border-th-border bg-th-surface">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-th-elevated hover:bg-th-hover text-th-ink-muted text-xs font-semibold rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!message.trim()}
              className="flex-1 py-2.5 px-4 bg-th-accent-btn hover:bg-th-accent-btn-hover disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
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
