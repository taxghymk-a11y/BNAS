import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  KeyRound,
  ShieldCheck,
  ShieldOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface TwoFactorModalProps {
  open: boolean;
  onClose: () => void;
}

export const TwoFactorModal: React.FC<TwoFactorModalProps> = ({ open, onClose }) => {
  const { currentUser, setCurrentUserTwoFactor, apiRequest, refreshState } = useApp();

  const [loadingSetup, setLoadingSetup] = useState(false);
  const [setupToken, setSetupToken] = useState<string | null>(null);
  const [secretBase32, setSecretBase32] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Disable state
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isEnabled = Boolean(currentUser.twoFactorEnabled);

  const resetFormState = () => {
    setSetupToken(null);
    setSecretBase32('');
    setQrDataUrl('');
    setVerifyCode('');
    setDisablePassword('');
    setDisableCode('');
    setError(null);
  };

  const handleClose = () => {
    resetFormState();
    setRecoveryCodes(null);
    onClose();
  };

  const handleStartSetup = async () => {
    setError(null);
    setLoadingSetup(true);
    try {
      const res = await apiRequest<{
        setupToken: string;
        secretBase32: string;
        otpauthUri: string;
        qrDataUrl: string;
      }>('/api/auth/2fa/setup', 'POST');
      setSetupToken(res.setupToken);
      setSecretBase32(res.secretBase32);
      setQrDataUrl(res.qrDataUrl);
      setVerifyCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start 2FA setup.');
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupToken) return;
    setError(null);
    if (!/^\d{6}$/.test(verifyCode.trim())) {
      setError('Enter the 6-digit code shown in your Authenticator app.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ enabled: boolean; recoveryCodes: string[] }>(
        '/api/auth/2fa/enable',
        'POST',
        { setupToken, code: verifyCode.trim() }
      );
      setCurrentUserTwoFactor(true);
      setRecoveryCodes(res.recoveryCodes || []);
      setSetupToken(null);
      setVerifyCode('');
      await refreshState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate 2FA.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!disablePassword.trim() || !disableCode.trim()) {
      setError('Enter your current password and 6-digit Authenticator code.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest<{ enabled: boolean }>('/api/auth/2fa/disable', 'POST', {
        password: disablePassword.trim(),
        code: disableCode.trim(),
      });
      setCurrentUserTwoFactor(false);
      resetFormState();
      setRecoveryCodes(null);
      await refreshState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable 2FA.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!secretBase32) return;
    try {
      await navigator.clipboard.writeText(secretBase32);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCopyRecoveryCodes = async () => {
    if (!recoveryCodes?.length) return;
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownloadRecoveryCodes = () => {
    if (!recoveryCodes?.length) return;
    const text = [
      'BNAS PRIVATE LIMITED — TWO-FACTOR RECOVERY CODES',
      `Account: ${currentUser.name} (${currentUser.userId})`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Keep these single-use backup codes in a secure place.',
      'Each code can only be used once if you lose access to your Authenticator app.',
      '',
      ...recoveryCodes,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bnas-2fa-recovery-${currentUser.userId.replace(/[^a-z0-9]/gi, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                isEnabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-900'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Two-Factor Authentication (2FA)
              </h3>
              <p className="text-xs text-slate-500">
                {currentUser.name} · <span className="font-mono">{currentUser.userId}</span> ·{' '}
                <span className={isEnabled ? 'font-semibold text-emerald-700' : 'text-slate-600'}>
                  {isEnabled ? 'Active' : 'Not Configured'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Show one-time recovery codes immediately after enrollment */}
          {recoveryCodes && recoveryCodes.length > 0 && (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-900">
                  2FA Activated — Save Your One-Time Recovery Codes
                </p>
              </div>
              <p className="text-xs text-emerald-800">
                Store these 8 codes safely. Each code works once if you lose access to your Authenticator app. They will not be shown again.
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-emerald-200 bg-white p-3 font-mono text-xs text-slate-900 tabular-nums">
                {recoveryCodes.map((code) => (
                  <div key={code} className="select-all">
                    {code}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyRecoveryCodes}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  {copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCodes ? 'Copied' : 'Copy Codes'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadRecoveryCodes}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .txt
                </button>
              </div>
            </div>
          )}

          {!isEnabled && !setupToken && !recoveryCodes && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Protect your BNAS account with a time-based 6-digit verification code using{' '}
                <span className="font-semibold text-slate-900">Google Authenticator</span>,{' '}
                <span className="font-semibold text-slate-900">Microsoft Authenticator</span>, or{' '}
                <span className="font-semibold text-slate-900">Authy</span>.
              </p>
              <button
                type="button"
                onClick={handleStartSetup}
                disabled={loadingSetup}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                {loadingSetup ? 'Generating Setup Key...' : 'Set Up Authenticator 2FA'}
              </button>
            </div>
          )}

          {!isEnabled && setupToken && (
            <form onSubmit={handleEnable} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12">
                {qrDataUrl && (
                  <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 sm:col-span-5">
                    <img
                      src={qrDataUrl}
                      alt="Scan this QR code with your Authenticator app"
                      className="h-40 w-40 object-contain"
                    />
                  </div>
                )}
                <div className={qrDataUrl ? 'space-y-2.5 sm:col-span-7' : 'space-y-2.5 sm:col-span-12'}>
                  <p className="text-xs font-semibold text-slate-900">
                    1. Scan QR code in your Authenticator app
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    If you cannot scan the QR code, enter this manual setup key (Time-based):
                  </p>
                  <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2">
                    <code className="flex-1 break-all font-mono text-[11px] font-semibold text-slate-900">
                      {secretBase32}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopySecret}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedKey ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="enable-2fa-code"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  2. Enter 6-digit code from app to confirm
                </label>
                <input
                  id="enable-2fa-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="000000"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-base tracking-widest text-slate-900 focus:border-blue-700 focus:outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={resetFormState}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? 'Verifying...' : 'Verify & Activate 2FA'}
                </button>
              </div>
            </form>
          )}

          {isEnabled && !recoveryCodes && (
            <form onSubmit={handleDisable} className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                Two-Factor Authentication is currently protecting logins for{' '}
                <span className="font-mono font-semibold text-slate-900">{currentUser.userId}</span>.
                To turn it off, confirm your password and current 6-digit code.
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Authenticator / Recovery Code
                  </label>
                  <input
                    type="text"
                    required
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    placeholder="6-digit or recovery code"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  {submitting ? 'Disabling...' : 'Disable 2FA'}
                </button>
              </div>
            </form>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
