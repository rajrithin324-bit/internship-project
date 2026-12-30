import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import Navbar from '../../components/common/Navbar';

export default function VerifyHandoverOtp() {
  const { listingId, stage } = useParams();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-md mx-auto px-4 py-8 space-y-6">
        <button
          onClick={() => navigate('/volunteer')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Volunteer Tasks
        </button>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 font-bold text-lg">
            <KeyRound className="w-5 h-5" />
            Verify {stage?.toUpperCase()} OTP — #{listingId}
          </div>
          <p className="text-sm text-slate-600">
            Enter the 4-digit handover OTP to confirm.
          </p>
        </div>
      </main>
    </div>
  );
}