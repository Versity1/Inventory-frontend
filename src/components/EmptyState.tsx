import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => {
  return (
    <div className="card bg-base-100 border border-dashed border-base-content/20">
      <div className="card-body items-center text-center py-12 px-6 max-w-md mx-auto">
        {icon && (
          <div className="w-12 h-12 rounded-2xl bg-base-200 flex items-center justify-center text-base-content/60 mb-2">
            {icon}
          </div>
        )}
        <h3 className="font-bold text-base font-display">{title}</h3>
        <p className="text-sm text-base-content/65">{description}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
};
