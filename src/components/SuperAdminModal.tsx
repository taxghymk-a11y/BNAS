import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SuperAdminModal: React.FC = () => {
  const {
    pendingSuperAdminModal,
    closeSuperAdminModal,
    submitSuperAdminCredentials,
  } = useApp();

  const [userId, setUserId] = useState('admin@bnas.in');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!pendingSuperAdminModal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const err = await submitSuperAdminCredentials(userId, password);
      if (err) {
        setError(err);
      } else {
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Super Admin Authorisation
              </h3>
              <p className="text-xs text-slate-500">
                Required for Inventory Add/Delete, Excel Import & Booking Date Modification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSuperAdminModal}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Super Admin User ID (Email)
            </label>
            <input
              type="email"
              required
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              placeholder="admin@bnas.in"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Super Admin Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              placeholder="Enter password"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Super Admin User ID: <span className="font-mono font-semibold">admin@bnas.in</span> — enter your Super Admin password to authorize this action.
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600">{error}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeSuperAdminModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Verifying...' : 'Verify & Proceed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
