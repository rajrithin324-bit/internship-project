const STATUS_STYLES = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
  ACCEPTED: 'bg-blue-50 text-blue-700 border-blue-200',
  COLLECTED: 'bg-purple-50 text-purple-700 border-purple-200',
  DISTRIBUTED: 'bg-teal-50 text-teal-800 border-teal-300',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  EXPIRED: 'bg-red-50 text-red-700 border-red-200',
};

export default function StatusBadge({ status }) {
  const normalized = status?.toUpperCase() || 'AVAILABLE';
  const style = STATUS_STYLES[normalized] || STATUS_STYLES.AVAILABLE;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wide ${style}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5" />
      {normalized}
    </span>
  );
}
