import React from 'react';

export const LoadingSpinner = ({ label = 'Loading…' }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3" role="status" aria-live="polite">
    <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
    <span className="text-sm text-slate-300">{label}</span>
  </div>
);

export const ErrorBanner = ({ message, onRetry }) => {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="bg-red-500/15 text-red-300 p-4 rounded-xl border border-red-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 min-h-[44px] rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 font-medium shrink-0 transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
};

export const EmptyState = ({ icon = '📂', title, description, action }) => (
  <div className="glass rounded-2xl p-8 sm:p-12 text-center flex flex-col items-center justify-center">
    <div className="text-5xl mb-4" aria-hidden="true">{icon}</div>
    <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
    {description && <p className="text-slate-300 mb-6 max-w-md text-sm sm:text-base">{description}</p>}
    {action}
  </div>
);
