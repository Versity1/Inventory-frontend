import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Copy, KeyRound, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { Modal } from './Modal';

export const MfaModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { user, refreshSession, logout } = useApp();
  const { pushToast, pushError } = useToast();

  const [provisioningUri, setProvisioningUri] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [removePassword, setRemovePassword] = useState('');
  const [removeToken, setRemoveToken] = useState('');
  const [showRemove, setShowRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleEnroll = async () => {
    setBusy(true);
    try {
      const res = await authApi.enrollMfa();
      setProvisioningUri(res.provisioning_uri);
      pushToast({ level: 'info', title: 'Scan the QR code in your authenticator app' });
    } catch (err) {
      pushError(err, 'Unable to start MFA enrollment');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.confirmMfa(token.trim());
      setProvisioningUri(null);
      setToken('');
      await refreshSession();
      pushToast({ level: 'success', title: 'MFA enrolled and verified' });
    } catch (err) {
      pushError(err, 'Invalid MFA token');
    } finally {
      setBusy(false);
    }
  };

  const handleChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.challengeMfa(token.trim());
      setToken('');
      await refreshSession();
      pushToast({ level: 'success', title: 'Session MFA verified' });
    } catch (err) {
      pushError(err, 'MFA verification failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRecovery = async () => {
    setBusy(true);
    try {
      const res = await authApi.recoveryTokens();
      setRecoveryCodes(res.recovery_tokens);
      pushToast({
        level: 'warning',
        title: 'Save your recovery codes',
        detail: 'Previous recovery codes have been invalidated.',
      });
    } catch (err) {
      pushError(err, 'Could not generate recovery tokens');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.removeMfa({ password: removePassword, token: removeToken.trim() });
      pushToast({ level: 'info', title: 'MFA device removed. Please sign in again.' });
      onClose();
      await logout();
    } catch (err) {
      pushError(err, 'Failed to remove MFA device');
    } finally {
      setBusy(false);
    }
  };

  const copyText = (value: string, label: string) => {
    navigator.clipboard?.writeText(value);
    pushToast({ level: 'info', title: `${label} copied to clipboard` });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Multi-Factor Authentication (TOTP)"
      subtitle="Protect financial postings, approvals, and organization administration."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between p-4 rounded-xl bg-base-200/70 border border-base-content/10">
          <div className="flex items-center gap-3">
            {user?.mfa_enrolled ? (
              <div className="p-2.5 rounded-xl bg-success/15 text-success">
                <ShieldCheck className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-warning/15 text-warning">
                <ShieldAlert className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="font-semibold text-sm">
                {user?.mfa_enrolled ? 'TOTP Device Enrolled' : 'MFA Not Enrolled'}
              </div>
              <div className="text-xs text-base-content/65">
                {user?.mfa_verified
                  ? 'Current session is MFA-verified.'
                  : user?.mfa_enrolled
                    ? 'Current session requires challenge verification for privileged actions.'
                    : 'Enroll an authenticator app (Google Authenticator, 1Password, Authy).'}
              </div>
            </div>
          </div>
          <span
            className={`badge ${
              user?.mfa_verified
                ? 'badge-success'
                : user?.mfa_enrolled
                  ? 'badge-warning'
                  : 'badge-ghost'
            }`}
          >
            {user?.mfa_verified ? 'Verified' : user?.mfa_enrolled ? 'Unverified' : 'Off'}
          </span>
        </div>

        {!user?.mfa_enrolled && !provisioningUri && (
          <div className="flex justify-end">
            <button type="button" className="btn btn-primary" onClick={handleEnroll} disabled={busy}>
              {busy && <span className="loading loading-spinner loading-xs" />}
              <KeyRound className="w-4 h-4" />
              Begin TOTP Enrollment
            </button>
          </div>
        )}

        {provisioningUri && (
          <div className="space-y-4 p-4 rounded-xl border border-primary/25 bg-primary/5">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="p-3 bg-white rounded-xl shadow-sm shrink-0">
                <QRCodeSVG value={provisioningUri} size={148} />
              </div>
              <div className="space-y-2 text-xs min-w-0">
                <div className="font-bold text-sm">1. Scan QR Code</div>
                <p className="text-base-content/70">
                  Scan with your authenticator app, or copy the provisioning URI below.
                </p>
                <div className="flex items-center gap-2">
                  <code className="text-[11px] bg-base-100 p-2 rounded-lg border border-base-content/10 truncate block max-w-[230px]">
                    {provisioningUri}
                  </code>
                  <button
                    type="button"
                    className="btn btn-xs btn-outline"
                    onClick={() => copyText(provisioningUri, 'Provisioning URI')}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
            <form onSubmit={handleConfirm} className="flex items-end gap-2">
              <div className="form-control flex-1">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold">
                    2. Enter 6-digit confirmation code
                  </span>
                </label>
                <input
                  type="text"
                  required
                  className="input input-bordered input-sm font-mono tracking-widest"
                  placeholder="123456"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <CheckCircle2 className="w-4 h-4" />
                Confirm Enrollment
              </button>
            </form>
          </div>
        )}

        {user?.mfa_enrolled && !user.mfa_verified && (
          <form onSubmit={handleChallenge} className="flex items-end gap-2 p-4 rounded-xl bg-base-200/60">
            <div className="form-control flex-1">
              <label className="label py-1">
                <span className="label-text text-xs font-semibold">
                  Verify current session with TOTP or recovery token
                </span>
              </label>
              <input
                type="text"
                required
                className="input input-bordered input-sm font-mono"
                placeholder="6-digit code or recovery token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              Verify Session
            </button>
          </form>
        )}

        {user?.mfa_enrolled && user.mfa_verified && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleRecovery}
                disabled={busy}
              >
                <KeyRound className="w-4 h-4" />
                Generate 10 Recovery Tokens
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm text-error"
                onClick={() => setShowRemove((v) => !v)}
              >
                <Trash2 className="w-4 h-4" />
                Remove MFA Device
              </button>
            </div>

            {recoveryCodes && (
              <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-warning">
                    One-Use Recovery Codes (Save securely)
                  </span>
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => copyText(recoveryCodes.join('\n'), 'Recovery codes')}
                  >
                    <Copy className="w-3 h-3" /> Copy all
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
                  {recoveryCodes.map((c) => (
                    <div key={c} className="bg-base-100 px-2.5 py-1 rounded border border-base-content/10">
                      {c}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {showRemove && (
              <form
                onSubmit={handleRemove}
                className="p-4 rounded-xl border border-error/30 bg-error/5 space-y-3"
              >
                <div className="text-xs font-semibold text-error">
                  Removing MFA signs you out immediately. Confirm password and current TOTP token.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="password"
                    required
                    className="input input-bordered input-sm"
                    placeholder="Current password"
                    value={removePassword}
                    onChange={(e) => setRemovePassword(e.target.value)}
                  />
                  <input
                    type="text"
                    required
                    className="input input-bordered input-sm font-mono"
                    placeholder="Current TOTP token"
                    value={removeToken}
                    onChange={(e) => setRemoveToken(e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="btn btn-error btn-sm" disabled={busy}>
                    Confirm Removal & Sign Out
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
