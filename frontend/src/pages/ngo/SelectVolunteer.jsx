import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  MapPin,
  Phone,
  CheckCircle2,
  Send,
  AlertCircle,
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import axiosClient from '../../api/axiosClient';

export default function SelectVolunteer() {
  const { listingId } = useParams();
  const navigate = useNavigate();

  const [listing, setListing] = useState(null);
  const [volunteers, setVolunteers] = useState([]);
  const [selectedVol, setSelectedVol] = useState(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosClient
      .get(`/listings/${listingId}/volunteers/nearby`)
      .then((res) => {
        setListing(res.data.listing);
        const vols = res.data.volunteers || [];
        setVolunteers(vols);
        if (vols.length > 0 && vols[0].is_suggested) {
          setSelectedVol(vols[0]);
        }
      })
      .catch((err) => {
        setError(
          err.response?.data?.message || 'Failed to load nearby volunteers.'
        );
      })
      .finally(() => setLoading(false));
  }, [listingId]);

  const handleAssignAndRequest = async () => {
    if (!selectedVol) return;
    setSubmitting(true);
    setError('');
    try {
      await axiosClient.post(`/listings/${listingId}/request`, {
        volunteer_name: selectedVol.name,
        volunteer_phone: selectedVol.mobile_number || 'N/A',
        request_note:
          note.trim() ||
          `Assigned registered volunteer ${selectedVol.name} (${selectedVol.locality})`,
      });
      navigate('/ngo', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to assign volunteer & request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <button
          onClick={() => navigate('/ngo')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to NGO Feed
        </button>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 text-emerald-700 font-bold text-lg">
            <Users className="w-5 h-5" />
            Select Registered Volunteer for Pickup
          </div>

          {listing && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <p className="font-bold text-sm">{listing.title}</p>
              <p className="mt-1">
                {listing.remaining_servings || listing.quantity_servings} servings
                • Pickup at <strong>{listing.locality}</strong> ({listing.pickup_address})
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Finding nearest registered volunteers...
            </p>
          ) : volunteers.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200">
              <p className="text-sm font-semibold text-slate-700">
                No registered volunteers available right now.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Register a volunteer account (@volunteer) to assign pickups.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {volunteers.map((vol) => {
                const isSelected = selectedVol?.id === vol.id;
                return (
                  <button
                    key={vol.id}
                    type="button"
                    onClick={() => setSelectedVol(vol)}
                    className={`w-full text-left p-4 rounded-xl border transition flex items-start justify-between gap-4 ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-sm">
                          {vol.name}
                        </span>
                        {vol.is_suggested && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Nearest to {vol.nearest_to}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {vol.locality} ({vol.nearest_km} km away)
                        </span>
                        {vol.mobile_number && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {vol.mobile_number}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional Pickup Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Bringing insulated containers"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={!selectedVol || submitting}
            onClick={handleAssignAndRequest}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 transition shadow-sm inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting
              ? 'Assigning & Sending Request...'
              : 'Assign Volunteer & Request Donation'}
          </button>
        </div>
      </main>
    </div>
  );
}