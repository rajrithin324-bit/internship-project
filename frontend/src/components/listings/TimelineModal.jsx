import { X, CheckCircle2, Clock } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function TimelineModal({ listing, onClose }) {
  if (!listing) return null;

  const history = listing.history || [
    {
      id: 1,
      new_status: 'AVAILABLE',
      remarks: 'Surplus food listed by donor with safety declaration.',
      changed_by_name: listing.donor_name || 'Donor',
      changed_at: listing.created_at || listing.prepared_at,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Donation Lifecycle & Audit Trail
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{listing.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Timeline Body */}
        <div className="p-6 max-h-[65vh] overflow-y-auto">
          <ol className="relative border-l-2 border-emerald-200 ml-3 space-y-6">
            {history.map((item, idx) => (
              <li key={item.id || idx} className="ml-6">
                <span className="absolute -left-[11px] flex items-center justify-center w-5 h-5 bg-emerald-600 rounded-full ring-4 ring-white text-white">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={item.new_status} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3" />
                    {new Date(item.changed_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-sm text-slate-700 mt-1.5">{item.remarks}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Updated by: <span className="font-medium text-slate-600">{item.changed_by_name}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            Close Trail
          </button>
        </div>
      </div>
    </div>
  );
}
