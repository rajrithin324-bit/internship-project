import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Truck,
  MapPin,
  CheckCircle2,
  Navigation,
  Phone,
  Power,
  AlertCircle,
  Bike,
  KeyRound,
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import StatusBadge from '../../components/common/StatusBadge';
import SafetyBanner from '../../components/common/SafetyBanner';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';

const DEMO_TASKS = [
  {
    id: 101,
    title: 'Veg Meals & Sambar Rice (Event Surplus)',
    donor_name: 'Sangeetha Veg Kitchen',
    donor_mobile: '9876543210',
    locality: 'Sholinganallur',
    pickup_address: 'No. 14, OMR Main Road, Near Toll Plaza',
    remaining_servings: 45,
    status: 'ACCEPTED',
    distance_km: 1.8,
  },
];

export default function VolunteerTasks() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDemo = Boolean(user?.isDemo);

  const [isAvailable, setIsAvailable] = useState(
    user?.is_available !== undefined ? Boolean(user.is_available) : true
  );
  const [tasks, setTasks] = useState(isDemo ? DEMO_TASKS : []);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isDemo) {
      setTasks(DEMO_TASKS);
      return;
    }

    const fetchRealTasks = async () => {
      try {
        const res = await axiosClient.get('/listings/volunteer/tasks');
        setTasks(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error('Failed to fetch volunteer tasks:', err);
        setTasks([]);
      }
    };

    fetchRealTasks();
  }, [isDemo]);

  const handleToggleAvailability = async () => {
    const nextState = !isAvailable;
    setIsAvailable(nextState);
    setError('');
    setMessage('');

    if (isDemo) {
      setMessage(
        nextState
          ? 'Demo Mode: You are now marked AVAILABLE for pickups.'
          : 'Demo Mode: You are now OFFLINE.'
      );
      return;
    }

    try {
      await axiosClient.post('/flow/volunteer/availability', {
        user_id: user.id,
        is_available: nextState,
      });
      setMessage(
        nextState
          ? 'Status updated: You are now AVAILABLE for NGO assignments.'
          : 'Status updated: You are now OFFLINE.'
      );
    } catch (err) {
      setIsAvailable(!nextState);
      setError('Failed to update availability status.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header + Availability Switch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Volunteer Pickup Tasks
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Start your ride, verify 4-digit handover OTPs, and deliver surplus meals safely
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleAvailability}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition shadow-sm ${
              isAvailable
                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Power className="w-4 h-4" />
            {isAvailable ? 'Available for Pickup' : 'Offline'}
          </button>
        </div>

        <SafetyBanner compact />

        {message && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Task List */}
        {tasks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
              <Truck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              No active pickup tasks yet
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Stay marked as <strong>Available for Pickup</strong>. When an NGO assigns you to a food donation, the live ride task will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {tasks.map((task) => {
              const isPickupPhase = ['ACCEPTED', 'RIDE_STARTED', 'REACHED_LOCATION'].includes(
                task.status
              );
              const isDeliveryPhase = ['COLLECTED', 'IN_TRANSIT'].includes(task.status);

              return (
                <div
                  key={task.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <StatusBadge status={task.status} />
                        <span className="text-xs font-mono text-slate-400">
                          #{task.id}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        From <strong>{task.donor_name}</strong> •{' '}
                        {task.remaining_servings} Servings
                      </p>
                    </div>

                    {task.distance_km && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                        <Navigation className="w-3.5 h-3.5" />
                        {task.distance_km} km away
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>{task.locality}</strong> — {task.pickup_address}
                      </span>
                    </div>
                    {task.donor_mobile && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Donor Contact: {task.donor_mobile}</span>
                      </div>
                    )}
                  </div>

                  {/* Rapido-Style Action Buttons / Completed Rating */}
                  <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-end gap-2">
                    {isPickupPhase && (
                      <button
                        type="button"
                        onClick={() => navigate(`/volunteer/ride/${task.id}`)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm"
                      >
                        <Bike className="w-4 h-4" />
                        {task.status === 'ACCEPTED'
                          ? 'Open Live Ride'
                          : 'Continue Live Ride'}
                      </button>
                    )}

                    {isDeliveryPhase && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/volunteer/verify-otp/${task.id}/delivery`)
                        }
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition shadow-sm"
                      >
                        <KeyRound className="w-4 h-4" />
                        Enter NGO Delivery OTP
                      </button>
                    )}

                    {task.status === 'DISTRIBUTED' && (
                      <div className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {task.ngo_report
                          ? `Delivered • ${task.ngo_report.replace('NGO Report: ', '')}`
                          : 'Delivered • Waiting for NGO rating'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}