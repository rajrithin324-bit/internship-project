import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import axiosClient from '../../api/axiosClient';

export default function VerifyHandoverOtp() {
  const { listingId, stage } = useParams(); // stage: 'pickup' or 'delivery'
  const navigate = useNavigate();

  const isPickup = stage?.toLowerCase() === 'pickup';
  const targetStatus = isPickup ? 'COLLECTED' : 'DISTRIBUTED';

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await axiosClient.patch(`/listings/${listingId}/status`, {
        status: targetStatus,
        otp: otp.trim(),
        remarks: isPickup
          ? 'Food picked up and verified with Donor 4-digit Pickup OTP.'
          : 'Food safely delivered and verified with NGO 4-digit Delivery OTP.',
      });

      setSuccess(
        res.data?.message ||
          (isPickup
            ? 'Pickup verified! Head to the NGO location for drop-off.'
            : 'Delivery verified! Donation completed.')
      );

      setTimeout(() => {
        navigate('/volunteer', { replace: true });
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          `Invalid 4-digit ${isPickup ? 'Pickup' : 'Delivery'} OTP. Please try again.`
      );
    } finally {
      setLoading(false);
    }
  };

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

        <div className="bg-white p-7 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Verify {isPickup ? 'Pickup' : 'Delivery'} OTP — #{listingId}
              </h1>
              <p className="text-xs text-slate-500">
                Ask the <strong>{isPickup ? 'Donor' : 'NGO'}</strong> for the 4-digit OTP shown on their screen.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                4-Digit {isPickup ? 'Pickup' : 'Delivery'} OTP
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  maxLength={4}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 4-digit OTP"
                  className="w-full pl-10 pr-4 py-2.5 text-center text-lg font-mono tracking-widest border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 4 || Boolean(success)}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 transition shadow-sm"
            >
              {loading
                ? 'Verifying...'
                : isPickup
                ? 'Verify Pickup OTP'
                : 'Confirm Delivery'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}