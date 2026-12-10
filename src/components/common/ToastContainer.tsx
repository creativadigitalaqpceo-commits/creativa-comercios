import React from 'react';
import { useSaas } from '../../context/SaasContext';
import { CheckCircle2, AlertTriangle, Info, Zap, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useSaas();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col space-y-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let borderClass = 'border-slate-200';
        let icon = <Info className="w-4 h-4 text-sky-500 shrink-0" />;

        if (toast.type === 'success') {
          borderClass = 'border-emerald-300 bg-emerald-50/95 text-emerald-950';
          icon = <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
        } else if (toast.type === 'warning') {
          borderClass = 'border-amber-300 bg-amber-50/95 text-amber-950';
          icon = <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
        } else if (toast.type === 'purple') {
          borderClass = 'border-purple-300 bg-purple-50/95 text-purple-950';
          icon = <Zap className="w-4 h-4 text-purple-600 shrink-0" />;
        } else {
          borderClass = 'border-sky-300 bg-sky-50/95 text-sky-950';
          icon = <Info className="w-4 h-4 text-sky-600 shrink-0" />;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg backdrop-blur-md flex items-start space-x-2.5 transition-all transform translate-y-0 ${borderClass}`}
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold leading-tight truncate">{toast.title}</span>
                <span className="text-[10px] text-slate-400 font-mono ml-2 shrink-0">{toast.timestamp}</span>
              </div>
              <p className="text-xs mt-0.5 leading-snug opacity-90">{toast.message}</p>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
