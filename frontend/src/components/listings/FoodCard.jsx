import { Clock, MapPin, Users, Utensils, History } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function FoodCard({
  listing,
  onAction,
  actionLabel,
  actionDisabled = false,
  secondaryAction,
  secondaryLabel,
  onViewHistory,
}) {
  // Timezone-safe remaining time calculation
  const getTimeRemaining = (item) => {
    let diffMins = null;

    if (typeof item.mins_left === 'number' && !Number.isNaN(item.mins_left)) {
      diffMins = item.mins_left;
    } else if (item.consume_by_deadline) {
      const parsed = new Date(item.consume_by_deadline).getTime();
      if (!Number.isNaN(parsed)) {
        diffMins = Math.round((parsed - Date.now()) / 60000);
      }
    }

    // If backend says it's AVAILABLE and mins_left is missing/invalid, don't force expire
    if (diffMins === null) {
      return { text: 'Available', urgent: false, expired: false };
    }

    if (diffMins <= 0) {
      return { text: 'Expired', urgent: true, expired: true };
    }

    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return {
      text: hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`,
      urgent: hours < 2,
      expired: false,
    };
  };

  const timeInfo = getTimeRemaining(listing);
  const isUnreachable = listing.is_reachable === false;
  const isVeg = listing.food_type === 'VEG';

  // Use backend status directly so Audit Trail and Card stay 100% in sync
  const badgeStatus = listing.status || 'AVAILABLE';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden">
      <div className="p-5">
        {/* Top Row: Veg/Non-Veg Tag & Status */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
              isVeg
                ? 'bg-green-50 text-green-700 border-green-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-sm ${
                isVeg ? 'bg-green-600' : 'bg-rose-600'
              }`}
            />
            {isVeg ? 'PURE VEG' : 'NON-VEG'}
          </span>

          <StatusBadge status={badgeStatus} />
        </div>

        {/* Title & Donor */}
        <h3 className="text-base font-bold text-slate-900 line-clamp-1">
          {listing.title}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          By{' '}
          <span className="font-medium text-slate-700">
            {listing.donor_name || 'Partner Kitchen'}
          </span>
        </p>

        {/* Key Metadata Grid */}
        <div className="mt-4 space-y-2 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Users className="w-4 h-4 text-emerald-600" />
              {listing.quantity_servings} Servings
            </span>

            <span
              className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md ${
                timeInfo.expired || isUnreachable
                  ? 'bg-red-50 text-red-700'
                  : timeInfo.urgent
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {timeInfo.text}
            </span>
          </div>

          <div className="flex items-start gap-1.5 text-slate-600 pt-1">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span className="line-clamp-2">
              <strong className="text-slate-800">{listing.locality}</strong> —{' '}
              {listing.pickup_address}
              {listing.distance_km !== undefined && (
                <span className="ml-1.5 text-emerald-700 font-semibold">
                  ({listing.distance_km} km away
                  {listing.est_travel_mins ? ` • ~${listing.est_travel_mins}m ETA` : ''})
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-500">
            <Utensils className="w-3.5 h-3.5 text-slate-400" />
            <span>
              Prepared:{' '}
              {new Date(listing.prepared_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
        {onViewHistory && (
          <button
            onClick={() => onViewHistory(listing)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
          >
            <History className="w-3.5 h-3.5" />
            Audit Trail
          </button>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {secondaryAction && (
            <button
              onClick={() => secondaryAction(listing)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition"
            >
              {secondaryLabel}
            </button>
          )}

          {onAction && (
            <button
              onClick={() => onAction(listing)}
              disabled={actionDisabled}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition shadow-sm"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}