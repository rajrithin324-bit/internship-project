import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, AlertCircle, CheckCircle2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';

const LOCALITIES = [
  { name: 'Sholinganallur', lat: 12.901, lng: 80.2279 },
  { name: 'Thoraipakkam', lat: 12.9386, lng: 80.2377 },
  { name: 'Velachery', lat: 12.9815, lng: 80.218 },
  { name: 'Adyar', lat: 13.0012, lng: 80.2565 },
  { name: 'Tambaram', lat: 12.9249, lng: 80.1 },
];

export default function Register() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'DONOR',
    organization_name: '',
    locality: 'Sholinganallur',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const getExpectedSuffix = (role) => {
    if (role === 'DONOR') return '@donor';
    if (role === 'NGO') return '@ngo';
    return '@volunteer';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = form.email.trim().toLowerCase();
    const expectedSuffix = getExpectedSuffix(form.role);

    if (!form.name.trim() || !normalizedEmail || !form.password) {
      setError('All required fields must be filled.');
      return;
    }

    // Strict frontend check matching backend role format
    const isValidFormat =
      form.role === 'DONOR'
        ? normalizedEmail.endsWith('@donor') || normalizedEmail.endsWith('@donar')
        : normalizedEmail.endsWith(expectedSuffix);

    if (!isValidFormat) {
      setError(
        `Invalid username format for ${form.role}. Please use username${expectedSuffix} (e.g., roshan${expectedSuffix})`
      );
      return;
    }

    const locObj = LOCALITIES.find((l) => l.name === form.locality) || LOCALITIES[0];
    const payload = {
      ...form,
      name: form.name.trim(),
      email: normalizedEmail,
      latitude: locObj.lat,
      longitude: locObj.lng,
    };

    setLoading(true);
    try {
      const res = await axiosClient.post('/auth/register', payload);
      // Real PostgreSQL user -> isDemo: false
      login({ ...res.data.user, isDemo: false }, res.data.token);
      navigate(`/${res.data.user.role.toLowerCase()}`);
    } catch (err) {
      // Never fallback to demo mode on real registration failure!
      setError(
        err.response?.data?.message ||
          'Registration failed. Please check your backend connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const expectedSuffix = getExpectedSuffix(form.role);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
          <Sprout className="w-7 h-7" />
        </div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Join ANNAM Network
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Register as a Food Donor, NGO, or Collection Volunteer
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
            {/* Role Selector Pills */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Select Your Role
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['DONOR', 'NGO', 'VOLUNTEER'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm({ ...form, role: r })}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition flex items-center justify-center gap-1 ${
                      form.role === r
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {form.role === r && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Rithin Kumar"
                className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Organization / Kitchen / NGO Name
              </label>
              <input
                type="text"
                value={form.organization_name}
                onChange={(e) =>
                  setForm({ ...form, organization_name: e.target.value })
                }
                placeholder="e.g., St. Joseph's Canteen / Hope NGO"
                className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Locality *
                </label>
                <select
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {LOCALITIES.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Role Username *
                </label>
                <input
                  type="text"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder={`name${expectedSuffix}`}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 6 characters"
                className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}