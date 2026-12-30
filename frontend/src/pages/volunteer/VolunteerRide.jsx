import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Navigation,
  MapPin,
  CheckCircle2,
  KeyRound,
  Bike,
  AlertCircle,
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import axiosClient from '../../api/axiosClient';

export default function VolunteerRide() {
  const { listingId } = useParams();
  const navigate = useNavigate();

  // Stages: 'READY' -> 'ON_THE_WAY' -> 'REACHED'
  const [stage, setStage] = useState('READY');
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (stage !== 'ON_THE_WAY') return;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        return prev + 10;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [stage]);

  const handleStartRide = async () => {
    setError('');
    setLoading(true);
    try {
      await axiosClient.patch(`/listings/${listingId}/status`, {
        status: 'RIDE_STARTED',
        remarks: 'Volunteer started the ride and is on the way to the donor location.',
      });
      setStage('ON_THE_WAY');
      setProgress(15);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update ride status.');
    } finally {
      setLoading(false);
    }
  };

  const handleReachedLocation = async () => {
    setError('');
    setLoading(true);
    try {
      await axiosClient.patch(`/listings/${listingId}/status`, {
        status: 'REACHED_LOCATION',
        remarks: 'Volunteer has reached the donor pickup location.',
      });
      setProgress(100);
      setStage('REACHED');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark location as reached.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <button
          onClick={() => navigate('/volunteer')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Volunteer Tasks
        </button>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5 text-emerald-700 font-bold text-lg">
              <Navigation className="w-5 h-5" />
              Live Ride Tracking — Listing #{listingId}
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 uppercase tracking-wider">
              {stage === 'READY' && 'Ready to Start'}
              {stage === 'ON_THE_WAY' && 'On the Way to Donor'}
              {stage === 'REACHED' && 'Reached Donor Location'}
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Interactive Route Simulation Bar */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Bike className="w-4 h-4" /> Volunteer Start
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600">
                <MapPin className="w-4 h-4" /> Donor Pickup
              </span>
            </div>

            <div className="relative h-3 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="absolute left-0 top-0 h-full bg-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="text-xs text-slate-500 text-center">
              {stage === 'READY' &&
                'Click "Start Ride" to begin navigating to the donor location.'}
              {stage === 'ON_THE_WAY' &&
                `En route to donor location... ${progress}% completed`}
              {stage === 'REACHED' &&
                'You have arrived! Ask the donor for the 4-digit Pickup OTP.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            {stage === 'READY' && (
              <button
                type="button"
                disabled={loading}
                onClick={handleStartRide}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 transition shadow-sm inline-flex items-center justify-center gap-2"
              >
                <Bike className="w-4 h-4" />
                {loading ? 'Updating...' : 'Start Ride'}
              </button>
            )}

            {stage === 'ON_THE_WAY' && (
              <button
                type="button"
                disabled={loading}
                onClick={handleReachedLocation}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 transition shadow-sm inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {loading ? 'Updating...' : 'Mark as Reached Location'}
              </button>
            )}

            {stage === 'REACHED' && (
              <button
                type="button"
                onClick={() =>
                  navigate(`/volunteer/verify-otp/${listingId}/pickup`)
                }
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition shadow-sm inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                Enter OTP to Confirm Pickup
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}