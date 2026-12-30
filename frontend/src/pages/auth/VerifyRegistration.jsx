import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';

export default function VerifyRegistration() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();

  const state = location.state || {};
  const email = state.email || '';
  const contactEmail = state.contact_email || '';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await axiosClient.post('/auth/verify-registration-otp', {
        email,
        otp: otp.trim(),
      });

      if (res.data?.user && res.data?.token) {
        login({ ...res.data.user, isDemo: false }, res.data.token);
        navigate(`/${res.data.user.role.toLowerCase()}`, { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Invalid 4-digit OTP. Please check your Gmail.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 max-w-sm w-full text-center space-y-4">
          <p className="text-sm text-slate-600">No pending registration found.</p>
          <button
            onClick={() => navigate('/register')}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
          >
            Go to Register
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Verify Your Gmail</h1>
            <p className="text-xs text-slate-500">
              We sent a 4-digit OTP to <strong>{contactEmail}</strong>
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-20 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              4-Digit Gmail OTP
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
            disabled={loading || otp.length !== 4}
            className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 transition shadow-sm"
          >
            {loading ? 'Verifying...' : 'Verify & Enter Dashboard'}
          </button>
        </form>

        <button
          onClick={() => navigate('/register')}
          className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Registration
        </button>
      </div>
    </div>
  );
}