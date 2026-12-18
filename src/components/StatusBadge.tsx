import React from 'react';
import { statusBadgeClass } from '../utils/format';

export const StatusBadge: React.FC<{ status: string; size?: 'xs' | 'sm' | 'md' }> = ({
  status,
  size = 'sm',
}) => {
  const sizeClass = size === 'xs' ? 'badge-xs' : size === 'md' ? 'badge-md' : 'badge-sm';
  return (
    <span className={`badge ${statusBadgeClass(status)} ${sizeClass} font-semibold tracking-wide`}>
      {status}
    </span>
  );
};
