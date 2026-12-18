import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  tone = 'default',
  onClick,
}) => {
  const toneRing: Record<string, string> = {
    default: 'bg-base-100 border-base-content/10',
    primary: 'bg-base-100 border-primary/25',
    success: 'bg-base-100 border-success/25',
    warning: 'bg-base-100 border-warning/25',
    error: 'bg-base-100 border-error/25',
    info: 'bg-base-100 border-info/25',
  };

  const iconTone: Record<string, string> = {
    default: 'bg-base-200 text-base-content/75',
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/15 text-warning',
    error: 'bg-error/10 text-error',
    info: 'bg-info/10 text-info',
  };

  return (
    <div
      onClick={onClick}
      className={`card border shadow-sm transition-all duration-200 ${toneRing[tone]} ${
        onClick ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="card-body p-5 flex-row items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-base-content/55">
            {title}
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums font-display truncate">
            {value}
          </div>
          {subtitle && (
            <div className="text-xs text-base-content/60 leading-relaxed">{subtitle}</div>
          )}
        </div>
        {icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${iconTone[tone]}`}>{icon}</div>
        )}
      </div>
    </div>
  );
};
