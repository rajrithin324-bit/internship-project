import { ShieldAlert } from 'lucide-react';

export default function SafetyBanner({ compact = false }) {
  return (
    <div
      className={`bg-amber-50/90 border border-amber-200 rounded-xl flex items-start gap-3 ${
        compact ? 'p-3 text-xs' : 'p-4 text-sm'
      } text-amber-900`}
    >
      <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-amber-950">
          Food Safety & Physical Handover Verification Notice
        </p>
        <p className="text-amber-800 mt-0.5 leading-relaxed">
          All food listings use synthetic demonstration records. Food quality, temperature safety,
          suitability for consumption, and physical handover must be directly verified by the
          participating donor, NGO, and collection volunteer at pickup.
        </p>
      </div>
    </div>
  );
}
