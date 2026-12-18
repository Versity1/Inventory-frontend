export function formatMoney(
  minor: number | null | undefined,
  currency = 'NGN',
  places = 2
): string {
  const value = (minor ?? 0) / Math.pow(10, places);
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: places,
      maximumFractionDigits: places,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(places)}`;
  }
}

export function formatMajorFromMinor(minor: number | null | undefined, places = 2): string {
  return ((minor ?? 0) / Math.pow(10, places)).toFixed(places);
}

export function parseMajorToMinor(majorStr: string, places = 2): number {
  const cleaned = majorStr.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * Math.pow(10, places));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateIdempotencyKey(prefix = 'ui'): string {
  const cleanPrefix = prefix.replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 32);
  return `${cleanPrefix}:${generateId()}`;
}

export function statusBadgeClass(status: string): string {
  switch (status.toUpperCase()) {
    case 'POSTED':
    case 'COMPLETE':
    case 'CLEAN':
    case 'OPEN':
    case 'APPROVED':
      return status.toUpperCase() === 'APPROVED'
        ? 'badge-info'
        : 'badge-success';
    case 'SUBMITTED':
    case 'PENDING':
    case 'QUARANTINED':
      return 'badge-warning';
    case 'DRAFT':
      return 'badge-ghost';
    case 'CANCELLED':
    case 'REJECTED':
    case 'FAILED':
    case 'CLOSED':
      return 'badge-error';
    default:
      return 'badge-neutral';
  }
}

export function humanizeKind(kind: string): string {
  return kind
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}
