import React, { useState } from 'react';
import { Send, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface CollabDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const CollabDrawer: React.FC<CollabDrawerProps> = ({ open, onClose }) => {
  const { db, currentUser, onlineMembers, wsConnected, apiRequest } = useApp();
  const [message, setMessage] = useState('');
  const [tag, setTag] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      await apiRequest('/api/comments', 'POST', {
        authorName: currentUser.name,
        authorDepartment: currentUser.department,
        message: message.trim(),
        tag: tag.trim() || undefined,
      });
      setMessage('');
      setTag('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Real-Time Team Collaboration
            </h3>
            <p className="text-xs text-slate-500">
              {wsConnected ? 'WebSocket synced' : 'Reconnecting'} · {onlineMembers.length || 1} active session(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Online Presence */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <Users className="h-3.5 w-3.5" />
            <span>Connected Sessions</span>
          </div>
          <div className="space-y-1">
            {(onlineMembers.length > 0
              ? onlineMembers
              : [
                  {
                    clientId: 'local',
                    name: currentUser.name,
                    department: currentUser.department,
                    role: currentUser.role,
                    activeModule: 'inventory',
                    lastSeen: new Date().toISOString(),
                  },
                ]
            ).map((m) => (
              <div
                key={m.clientId}
                className="flex items-center justify-between text-xs text-slate-700"
              >
                <span className="font-medium truncate">{m.name}</span>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {m.department} / {m.activeModule}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {db.comments.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border border-slate-200 bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">{c.authorName}</span>
                <span className="text-slate-500">
                  {c.authorDepartment} · {c.createdAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {c.message}
              </p>
              {c.tag && (
                <p className="mt-1.5 font-mono text-[11px] text-blue-700">
                  Ref: {c.tag}
                </p>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSend}
          className="border-t border-slate-200 bg-slate-50 p-4 space-y-2.5"
        >
          <input
            type="text"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="Optional Site / Booking Ref (e.g. BNAS-GHY-002)"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Message team as ${currentUser.department}...`}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
