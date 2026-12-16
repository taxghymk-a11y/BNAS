import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { LoginStepResult, useApp } from '../context/AppContext';
import { FIRM_INFO } from '../utils/seedData';
import { GENERATED_SITE_ASSETS } from '../utils/siteAssets';

export const LoginPage: React.FC = () => {
  const { loginWithCredentials, verifyTwoFactorLogin } = useApp();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // 2FA challenge state
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [userPreview, setUserPreview] = useState<LoginStepResult['userPreview'] | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!userId.trim() || !password.trim()) {
      setError('Please enter both User ID and Password.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await loginWithCredentials(userId, password);
      if (result.requires2FA && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setUserPreview(result.userPreview || null);
        setTotpCode('');
        setUseRecoveryMode(false);
      } else if (result.error) {
        setError(result.error);
      } else {
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeToken) return;
    setError(null);
    const cleaned = totpCode.trim();
    if (!cleaned) {
      setError(
        useRecoveryMode
          ? 'Enter one of your BNAS recovery codes.'
          : 'Enter the 6-digit code from your Authenticator app.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const err = await verifyTwoFactorLogin(challengeToken, cleaned, password);
      if (err) {
        setError(err);
      } else {
        setPassword('');
        setTotpCode('');
        setChallengeToken(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '2FA verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToPassword = () => {
    setChallengeToken(null);
    setUserPreview(null);
    setTotpCode('');
    setUseRecoveryMode(false);
    setError(null);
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
            Sign in with your assigned User ID, password, and two-factor authenticator code to manage Northeast outdoor media sites, client proposals, electricity logs, and accounts.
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
          {!challengeToken ? (
            <>
              <div className="border-b border-slate-100 pb-5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Sign in to Workspace
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Enter your User ID and password to continue.
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-5" noValidate>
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
                  <span>{submitting ? 'Signing in...' : 'Continue'}</span>
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <p>
                  Staff accounts and passwords are managed by the Super Admin under{' '}
                  <span className="font-medium text-slate-700">Master Registry</span>.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-slate-100 pb-5">
                <div className="flex items-center gap-2.5 text-blue-700">
                  <ShieldCheck className="h-5 w-5" />
                  <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
                    Two-Factor Verification
                  </h2>
                </div>
                {userPreview && (
                  <p className="mt-1.5 text-xs text-slate-600">
                    Verifying <span className="font-semibold text-slate-900">{userPreview.name}</span>{' '}
                    · <span className="font-mono">{userPreview.userId}</span>
                  </p>
                )}
              </div>

              <form onSubmit={handleTwoFactorSubmit} className="mt-6 space-y-5" noValidate>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-2fa-code"
                      className="text-xs font-semibold text-slate-700"
                    >
                      {useRecoveryMode ? 'One-Time Recovery Code' : '6-Digit Authenticator Code'}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setUseRecoveryMode((prev) => !prev);
                        setTotpCode('');
                        setError(null);
                      }}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
                    >
                      {useRecoveryMode ? 'Use Authenticator App' : 'Use recovery code'}
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="login-2fa-code"
                      name="code"
                      type="text"
                      inputMode={useRecoveryMode ? 'text' : 'numeric'}
                      autoComplete="one-time-code"
                      autoFocus
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder={useRecoveryMode ? 'BNAS-XXXX-XXXX' : '000000'}
                      maxLength={useRecoveryMode ? 19 : 6}
                      className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 font-mono text-base tracking-widest text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 tabular-nums"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {useRecoveryMode
                      ? 'Enter one of the single-use recovery codes saved when you set up 2FA.'
                      : 'Open Google Authenticator, Microsoft Authenticator, or Authy on your device and enter the current 6-digit code.'}
                  </p>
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

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60 whitespace-nowrap"
                  >
                    <span>{submitting ? 'Verifying...' : 'Verify & Sign In'}</span>
                    {!submitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToPassword}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to User ID &amp; Password</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
