import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FIRM_INFO } from '../utils/seedData';
import { GENERATED_SITE_ASSETS } from '../utils/siteAssets';

export const LoginPage: React.FC = () => {
  const { loginWithCredentials } = useApp();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!userId.trim() || !password.trim()) {
      setError('Please enter both User ID and Password.');
      return;
    }
    setSubmitting(true);
    try {
      const err = await loginWithCredentials(userId, password);
      if (err) {
        setError(err);
      } else {
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] lg:grid lg:grid-cols-12">
      {/* Left Executive Brand & OOH Showcase Panel */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#0B1120] p-8 text-white sm:p-12 lg:col-span-6">
        {!imgFailed && (
          <img
            src={GENERATED_SITE_ASSETS.hoarding}
            alt="BNAS outdoor hoarding installation in Guwahati"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/85 to-[#0B1120]/65"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 font-display text-sm font-bold tracking-tight text-white">
              BN
            </div>
            <div>
              <p className="font-display text-base font-bold tracking-tight text-white">
                {FIRM_INFO.name}
              </p>
              <p className="text-xs text-slate-300">
                Outdoor Media Inventory &amp; Operations Portal
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 my-12 max-w-lg lg:my-0">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
            Unified command for hoarding inventory, mounting, billing, and director working.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Sign in with your assigned User ID and password to manage Northeast outdoor media sites, client proposals, electricity logs, and accounts.
          </p>
        </div>

        <div className="relative z-10 border-t border-slate-800/90 pt-6">
          <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="font-semibold text-white">Inventory &amp; Sales</dt>
              <dd className="mt-1 text-slate-400">Live site availability, bookings &amp; proposals</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Field Operations</dt>
              <dd className="mt-1 text-slate-400">Mounting execution, GPS photos &amp; electricity</dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Finance &amp; Director</dt>
              <dd className="mt-1 text-slate-400">PO billing, client ledgers &amp; working sheets</dd>
            </div>
          </dl>
          <p className="mt-6 font-mono text-[11px] text-slate-400">
            {FIRM_INFO.address} · GSTIN {FIRM_INFO.gstin}
          </p>
        </div>
      </section>

      {/* Right Authentication Form Surface */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md rounded-xl border border-slate-200/90 bg-white p-7 sm:p-9">
          <div className="border-b border-slate-100 pb-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Sign in to Workspace
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Enter your User ID and password to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="login-user-id"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                User ID
              </label>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="login-user-id"
                  name="userId"
                  type="text"
                  autoComplete="username"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="name@bnas.in"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60 whitespace-nowrap"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <p>
              Staff accounts and passwords are managed by the Super Admin under{' '}
              <span className="font-medium text-slate-700">Master Registry</span>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
