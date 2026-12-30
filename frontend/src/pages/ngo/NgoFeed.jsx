import { useState, useEffect } from 'react';
import {
  Search,
  SlidersHorizontal,
  ShieldCheck,
  Send,
  X,
  UserCheck,
  MapPin,
  Loader2,
  KeyRound,
  Star,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import SafetyBanner from '../../components/common/SafetyBanner';
import EmptyState from '../../components/common/EmptyState';
import FoodCard from '../../components/listings/FoodCard';
import TimelineModal from '../../components/listings/TimelineModal';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';

const SAMPLE_AVAILABLE_FOOD = [
  {
    id: 201,
    title: 'Curd Rice, Lemon Rice & Potato Fry (80 Packs)',
    donor_name: 'St. Joseph College Canteen',
    food_type: 'VEG',
    quantity_servings: 80,
    prepared_at: new Date(Date.now() - 35 * 60000).toISOString(),
    consume_by_deadline: new Date(Date.now() + 3 * 3600000).toISOString(),
    locality: 'Sholinganallur',
    pickup_address: 'OMR Campus Gate 2, Jeppiaar Nagar',
    distance_km: 2.1,
    status: 'AVAILABLE',
    history: [
      {
        id: 1,
        new_status: 'AVAILABLE',
        remarks: '80 packed lunch boxes listed after college event.',
        changed_by_name: 'Canteen Supervisor',
        changed_at: new Date(Date.now() - 30 * 60000).toISOString(),
      },
    ],
  },
];

export default function NgoFeed() {
  const { user } = useAuth();
  const isDemo = Boolean(user?.isDemo);

  const [listings, setListings] = useState(isDemo ? SAMPLE_AVAILABLE_FOOD : []);
  const [deliveries, setDeliveries] = useState([]);
  const [search, setSearch] = useState('');
  const [localityFilter, setLocalityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [maxRadius, setMaxRadius] = useState(15);

  const [requestModalItem, setRequestModalItem] = useState(null);
  const [nearbyVolunteers, setNearbyVolunteers] = useState([]);
  const [loadingVolunteers, setLoadingVolunteers] = useState(false);
  const [selectedVolunteer, setSelectedVolunteer] = useState(null);
  const [requestNote, setRequestNote] = useState('');

  // Rating / Report modal state
  const [reportItem, setReportItem] = useState(null);
  const [rating, setRating] = useState(5);
  const [issueType, setIssueType] = useState('NO_ISSUE');
  const [reportNote, setReportNote] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [selectedHistory, setSelectedHistory] = useState(null);
  const [toast, setToast] = useState('');

  const triggerToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    if (isDemo) {
      setListings(SAMPLE_AVAILABLE_FOOD);
      return;
    }

    axiosClient
      .get('/listings/available')
      .then((res) => setListings(Array.isArray(res.data) ? res.data : []))
      .catch(() => setListings([]));

    axiosClient
      .get('/listings/ngo/deliveries')
      .then((res) => setDeliveries(Array.isArray(res.data) ? res.data : []))
      .catch(() => setDeliveries([]));
  }, [isDemo]);

  useEffect(() => {
    if (!requestModalItem) {
      setNearbyVolunteers([]);
      setSelectedVolunteer(null);
      return;
    }

    if (isDemo) {
      setNearbyVolunteers([
        {
          id: 901,
          name: 'Karthik V',
          mobile_number: '9876543210',
          locality: requestModalItem.locality,
          nearest_km: 1.4,
          nearest_to: 'Donor',
        },
      ]);
      return;
    }

    setLoadingVolunteers(true);
    axiosClient
      .get(`/listings/${requestModalItem.id}/volunteers/nearby`)
      .then((res) => {
        const list = res.data?.volunteers || [];
        setNearbyVolunteers(list);
        if (list.length > 0) setSelectedVolunteer(list[0]);
      })
      .catch(() => setNearbyVolunteers([]))
      .finally(() => setLoadingVolunteers(false));
  }, [requestModalItem, isDemo]);

  const filteredListings = listings.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.donor_name || '').toLowerCase().includes(search.toLowerCase());
    const matchesLocality =
      localityFilter === 'ALL' || item.locality === localityFilter;
    const matchesCategory =
      categoryFilter === 'ALL' || item.food_type === categoryFilter;
    const matchesRadius =
      item.distance_km === undefined || item.distance_km <= Number(maxRadius);
    return matchesSearch && matchesLocality && matchesCategory && matchesRadius;
  });

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!requestModalItem || !selectedVolunteer) return;

    const combinedSummary = `Volunteer: ${selectedVolunteer.name} | Phone: ${selectedVolunteer.mobile_number || 'N/A'} | Note: ${requestNote.trim()}`;

    if (!isDemo) {
      try {
        await axiosClient.post(`/listings/${requestModalItem.id}/request`, {
          volunteer_name: selectedVolunteer.name,
          volunteer_phone: selectedVolunteer.mobile_number || '',
          request_note: requestNote.trim(),
        });
      } catch (err) {
        triggerToast(
          err.response?.data?.message || 'Failed to send request to server.'
        );
        return;
      }
    }

    setListings((prev) =>
      prev.map((item) =>
        item.id === requestModalItem.id
          ? {
              ...item,
              status: 'REQUESTED',
              history: [
                ...(item.history || []),
                {
                  id: Date.now(),
                  new_status: 'REQUESTED',
                  remarks: `Donation requested by ${user?.organization_name || 'NGO'} (${combinedSummary})`,
                  changed_by_name: user?.name || 'NGO Coordinator',
                  changed_at: new Date().toISOString(),
                },
              ],
            }
          : item
      )
    );

    setRequestModalItem(null);
    setSelectedVolunteer(null);
    setRequestNote('');
    triggerToast('Donation request & assigned volunteer sent to donor!');
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportItem) return;
    setSubmittingReport(true);

    try {
      if (!isDemo) {
        await axiosClient.post(`/listings/${reportItem.id}/report`, {
          rating,
          issue_type: issueType,
          report_note: reportNote.trim(),
        });
      }
      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === reportItem.id ? { ...d, reported: true, rating } : d
        )
      );
      setReportItem(null);
      setRating(5);
      setIssueType('NO_ISSUE');
      setReportNote('');
      triggerToast('Final report sent to Donor & Volunteer rating saved!');
    } catch (err) {
      triggerToast(err.response?.data?.message || 'Failed to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {toast}
          </div>
        )}

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            NGO Surplus Food Discovery
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track assigned deliveries, share Delivery OTP, rate volunteers, and discover nearby surplus food
          </p>
        </div>

        <SafetyBanner compact />

        {/* ACTIVE DELIVERIES & DELIVERY OTP SECTION */}
        {deliveries.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-blue-700">
              Your Assigned Deliveries ({deliveries.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deliveries.map((item) => (
                <div
                  key={`del-${item.id}`}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <StatusBadge status={item.status} />
                        <span className="text-xs font-mono text-slate-400">
                          #{item.id}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        From <strong>{item.donor_name}</strong> • {item.quantity_servings} servings
                      </p>
                    </div>
                  </div>

                  {item.request_note && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {item.request_note}
                    </p>
                  )}

                  {/* Show 4-Digit Delivery OTP when Volunteer has COLLECTED food */}
                  {item.status === 'COLLECTED' && item.delivery_otp && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-blue-900">
                        Share this <strong>Delivery OTP</strong> with the volunteer on arrival:
                      </span>
                      <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-blue-300">
                        <KeyRound className="w-4 h-4 text-blue-600" />
                        <span className="text-base font-mono font-bold tracking-widest text-blue-700">
                          {item.delivery_otp}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Final Report & Volunteer Rating button */}
                  {item.status === 'DISTRIBUTED' && (
                    <div className="pt-1 flex items-center justify-between">
                      {item.reported ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Report sent to Donor • Rated {item.rating}/5
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReportItem(item);
                            setRating(5);
                            setIssueType('NO_ISSUE');
                            setReportNote('');
                          }}
                          className="w-full py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition inline-flex items-center justify-center gap-1.5"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Send Final Report & Rate Volunteer
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* DISCOVERY FILTERS */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food or donor..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Localities</option>
            <option value="Sholinganallur">Sholinganallur</option>
            <option value="Semmancheri">Semmancheri</option>
            <option value="Thoraipakkam">Thoraipakkam</option>
            <option value="Velachery">Velachery</option>
            <option value="Adyar">Adyar</option>
            <option value="Tambaram">Tambaram</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Categories (Veg & Non-Veg)</option>
            <option value="VEG">Pure Veg Only</option>
            <option value="NON_VEG">Non-Veg Only</option>
          </select>

          <div className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-xl bg-slate-50">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              Within {maxRadius} km
            </span>
            <input
              type="range"
              min={2}
              max={25}
              value={maxRadius}
              onChange={(e) => setMaxRadius(e.target.value)}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        {filteredListings.length === 0 ? (
          <EmptyState
            title="No matching food donations nearby"
            description="Try increasing your radius filter or switching locality to 'All Localities'."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredListings.map((item) => (
              <FoodCard
                key={item.id}
                listing={item}
                onViewHistory={setSelectedHistory}
                onAction={item.status === 'AVAILABLE' ? setRequestModalItem : null}
                actionLabel={
                  item.status === 'AVAILABLE' ? 'Request Donation' : 'Requested'
                }
                actionDisabled={item.status !== 'AVAILABLE'}
              />
            ))}
          </div>
        )}
      </main>

      {/* REQUEST & VOLUNTEER MATCHING MODAL */}
      {requestModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Assign Nearby Volunteer & Request
              </h3>
              <button
                type="button"
                onClick={() => setRequestModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <p className="font-bold">{requestModalItem.title}</p>
              <p className="mt-0.5">
                {requestModalItem.quantity_servings} servings • Pickup at{' '}
                {requestModalItem.locality}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Select Registered Volunteer (Within 8 km of Donor or NGO) *
              </label>

              {loadingVolunteers ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  Finding nearby available volunteers...
                </div>
              ) : nearbyVolunteers.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  No registered volunteers are currently available within 8 km of the Donor or NGO location.
                </div>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                  {nearbyVolunteers.map((vol) => {
                    const isSelected = selectedVolunteer?.id === vol.id;
                    return (
                      <button
                        type="button"
                        key={vol.id}
                        onClick={() => setSelectedVolunteer(vol)}
                        className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600'
                            : 'border-slate-200 hover:border-emerald-300 bg-white'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            {vol.name}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {vol.locality} • {vol.nearest_km} km from {vol.nearest_to}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          {vol.mobile_number || 'No phone'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Pickup Plan & Notes *
              </label>
              <textarea
                rows={2}
                required
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="e.g., Arriving in 20 mins with insulated containers."
                className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRequestModalItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedVolunteer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                Confirm Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FINAL REPORT & VOLUNTEER RATING MODAL */}
      {reportItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Final Report & Rate Volunteer
              </h3>
              <button
                type="button"
                onClick={() => setReportItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIssueType('NO_ISSUE')}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition inline-flex items-center justify-center gap-1.5 ${
                  issueType === 'NO_ISSUE'
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                No Issues
              </button>
              <button
                type="button"
                onClick={() => setIssueType('COMPLAINT')}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition inline-flex items-center justify-center gap-1.5 ${
                  issueType === 'COMPLAINT'
                    ? 'bg-rose-50 border-rose-600 text-rose-700'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                Report Issue
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Rate Volunteer Delivery (1–5 Stars)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={`w-7 h-7 transition ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Message to Donor / Complaint Details
              </label>
              <textarea
                rows={3}
                required={issueType === 'COMPLAINT'}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder={
                  issueType === 'COMPLAINT'
                    ? 'Describe the issue with food quality or delivery...'
                    : 'e.g., Food received safely in good condition. Thank you!'
                }
                className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReportItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 shadow-sm"
              >
                {submittingReport ? 'Sending...' : 'Submit Report & Rating'}
              </button>
            </div>
          </form>
        </div>
      )}

      <TimelineModal
        listing={selectedHistory}
        onClose={() => setSelectedHistory(null)}
      />
    </div>
  );
}