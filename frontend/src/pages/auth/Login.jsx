import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Mail, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';
import SafetyBanner from '../../components/common/SafetyBanner';

const DEMO_ACCOUNTS = [
  {
    id: 1,
    name: 'Sangeetha Veg Kitchen',
    email: 'donor@annam.org',
    role: 'DONOR',
    locality: 'Sholinganallur',
    organization_name: 'Sangeetha Catering',
    isDemo: true,
  },
  {
    id: 2,
    name: 'Helping Hands NGO',
    email: 'ngo@annam.org',
    role: 'NGO',
    locality: 'Thoraipakkam',
    organization_name: 'Helping Hands Trust',
    isDemo: true,
  },
  {
    id: 3,
    name: 'Karthik (Volunteer)',
    email: 'volunteer@annam.org',
    role: 'VOLUNTEER',
    locality: 'Velachery',
    organization_name: 'ANNAM Logistics',
    isDemo: true,
  },
  {
    id: 4,
    name: 'System Admin',
    email: 'admin@annam.org',
    role: 'ADMIN',
    locality: 'Chennai HQ',
    organization_name: 'ANNAM Platform',
    isDemo: true,
  },
];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const redirectByRole = (role) => {
    switch (role) {
      case 'DONOR':
        navigate('/donor');
        break;
      case 'NGO':
        navigate('/ngo');
        break;
      case 'VOLUNTEER':
        navigate('/volunteer');
        break;
      case 'ADMIN':
        navigate('/admin');
        break;
      default:
        navigate('/');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError('Please enter both username/email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post('/auth/login', {
        email: normalizedEmail,
        password,
      });
      // Real PostgreSQL user -> isDemo: false
      login({ ...res.data.user, isDemo: false }, res.data.token);
      redirectByRole(res.data.user.role);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Invalid username or password. Use Quick Demo Access below to preview roles!'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = (demoUser) => {
    // Demo user -> isDemo: true (keeps mock data only for demo buttons)
    login({ ...demoUser, isDemo: true }, 'demo-jwt-token');
    redirectByRole(demoUser.role);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
          <Sprout className="w-7 h-7" />
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Sign in to ANNAM
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Surplus Food Redistribution & Donation Management
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-8">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Role Username / Email
              </label>
              <div className="mt-1 relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@donor, name@ngo, name@volunteer"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Password
              </label>
              <div className="mt-1 relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Instant Role Switcher for Demo & Testing */}
          <div className="mt-6 pt-6 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-center mb-3">
              Quick Demo Access (1-Click Role Login)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleDemoLogin(acc)}
                  className="p-2.5 text-left rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition group"
                >
                  <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">
                    {acc.role}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {acc.name}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-600">
            New organization or volunteer?{' '}
            <Link
              to="/register"
              className="font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Create an account
            </Link>
          </p>
        </div>

        <div className="mt-5">
          <SafetyBanner compact />
        </div>
      </div>
    </div>
  );
}