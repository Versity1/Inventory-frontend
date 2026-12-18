import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { HOST_SERVER } from '../api/client';
import { authApi } from '../api/endpoints';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const { login, serverStatus, checkHealth } = useApp();
  const { pushToast, pushError } = useToast();

  const [mode, setMode] = useState<'login' | 'reset_req' | 'reset_confirm'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [showMfaInput, setShowMfaInput] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetUid, setResetUid] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(username.trim(), password, mfaToken.trim());
      pushToast({ level: 'success', title: `Welcome back, ${username.trim()}` });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'mfa_required') {
        setShowMfaInput(true);
      }
      pushError(err, 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetReq = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authApi.requestPasswordReset(resetEmail.trim());
      pushToast({
        level: 'info',
        title: 'Reset request accepted',
        detail: 'If an active account matches that email, reset credentials were dispatched.',
      });
      setMode('reset_confirm');
    } catch (err) {
      pushError(err, 'Password reset failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authApi.confirmPasswordReset({
        uid: resetUid.trim(),
        token: resetToken.trim(),
        new_password: newPassword,
      });
      pushToast({ level: 'success', title: 'Password updated. You can now sign in.' });
      setMode('login');
    } catch (err) {
      pushError(err, 'Unable to confirm password reset');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-base-200 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-base-content/10 bg-base-100">
        {/* Left Feature Panel */}
        <div className="lg:col-span-6 bg-gradient-to-br from-primary via-primary/95 to-secondary text-primary-content p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xl font-extrabold font-display tracking-tight">Versity Stock</div>
                <div className="text-xs opacity-80">Enterprise Inventory, Accounting &amp; Tax</div>
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold font-display leading-tight">
                Audit-grade inventory &amp; double-entry finance.
              </h1>
              <p className="text-sm opacity-85 leading-relaxed">
                Designed for Nigerian Naira (NGN) operations with moving weighted-average costing, FEFO lot control, maker-checker approvals, and versioned VAT workpapers.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {[
                'HttpOnly session + rotated CSRF & TOTP MFA protection',
                'Idempotent posting with optimistic ETag concurrency',
                'Append-only inventory, GL, and Nigerian VAT ledgers',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2.5 text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="opacity-95">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-4 border-t border-white/15 text-xs">
            <div className="flex items-center gap-2 font-mono">
              <Server className="w-4 h-4 opacity-80" />
              <span>{HOST_SERVER}</span>
            </div>
            <button
              type="button"
              onClick={checkHealth}
              className="btn btn-xs bg-white/15 hover:bg-white/25 border-0 text-primary-content gap-1.5"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  serverStatus === 'ready'
                    ? 'bg-emerald-300'
                    : serverStatus === 'degraded'
                      ? 'bg-amber-300'
                      : serverStatus === 'offline'
                        ? 'bg-rose-300'
                        : 'bg-sky-200 animate-pulse'
                }`}
              />
              <span className="capitalize">{serverStatus}</span>
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold font-display">Sign in to Workspace</h2>
                <p className="text-sm text-base-content/65 mt-1">
                  Enter your credentials to establish an authenticated API session.
                </p>
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text font-semibold">Username</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  className="input input-bordered w-full"
                  placeholder="e.g. demo_owner"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text font-semibold">Password</span>
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input input-bordered w-full"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setShowMfaInput((v) => !v)}
                  className="link link-primary flex items-center gap-1 font-medium"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {showMfaInput ? 'Hide MFA token field' : 'Have an MFA / recovery token?'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('reset_req')}
                  className="link link-hover text-base-content/70"
                >
                  Forgot password?
                </button>
              </div>

              {showMfaInput && (
                <div className="form-control">
                  <label className="label">
                    <span className="label-text font-semibold flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-primary" />
                      TOTP or Recovery Token
                    </span>
                  </label>
                  <input
                    type="text"
                    className="input input-bordered w-full font-mono tracking-widest"
                    placeholder="6-digit code or recovery token"
                    value={mfaToken}
                    onChange={(e) => setMfaToken(e.target.value)}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full gap-2 shadow-md shadow-primary/20"
              >
                {submitting ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                Sign In
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'reset_req' && (
            <form onSubmit={handleResetReq} className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold font-display">Request Password Reset</h2>
                <p className="text-sm text-base-content/65 mt-1">
                  Enter the email address on your account to generate reset credentials.
                </p>
              </div>
              <div className="form-control">
                <label className="label">
                  <span className="label-text font-semibold">Account Email</span>
                </label>
                <input
                  type="email"
                  required
                  className="input input-bordered w-full"
                  placeholder="accountant@company.ng"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setMode('login')}>
                  Back
                </button>
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  Send Reset Token
                </button>
              </div>
              <button
                type="button"
                className="btn btn-link btn-xs w-full"
                onClick={() => setMode('reset_confirm')}
              >
                Already have UID and Token? Confirm here
              </button>
            </form>
          )}

          {mode === 'reset_confirm' && (
            <form onSubmit={handleResetConfirm} className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold font-display">Confirm Password Reset</h2>
                <p className="text-sm text-base-content/65 mt-1">
                  Minimum 12 characters required by password policy.
                </p>
              </div>
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold">User UID</span>
                </label>
                <input
                  type="text"
                  required
                  className="input input-bordered input-sm font-mono"
                  value={resetUid}
                  onChange={(e) => setResetUid(e.target.value)}
                />
              </div>
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold">Reset Token</span>
                </label>
                <input
                  type="text"
                  required
                  className="input input-bordered input-sm font-mono"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                />
              </div>
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold">New Password (min 12 chars)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  className="input input-bordered input-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setMode('login')}>
                  Back to Login
                </button>
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  Update Password
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
