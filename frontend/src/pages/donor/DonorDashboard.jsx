import { useState, useEffect } from 'react';
import { Plus, Check, X, UtensilsCrossed, ShieldCheck, KeyRound } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import SafetyBanner from '../../components/common/SafetyBanner';
import EmptyState from '../../components/common/EmptyState';
import FoodCard from '../../components/listings/FoodCard';
import TimelineModal from '../../components/listings/TimelineModal';
import { useAuth } from '../../context/AuthContext';
import axiosClient from '../../api/axiosClient';

const INITIAL_DEMO_LISTINGS = [
  {
    id: 101,
    title: 'Veg Meals & Sambar Rice (Event Surplus)',
    donor_name: 'Sangeetha Veg Kitchen',
    food_type: 'VEG',
    quantity_servings: 45,
    prepared_at: new Date(Date.now() - 45 * 60000).toISOString(),
    consume_by_deadline: new Date(Date.now() + 3.5 * 3600000).toISOString(),
    locality: 'Sholinganallur',
    pickup_address: 'No. 14, OMR Main Road, Near Toll Plaza',
    status: 'REQUESTED',
    pending_request: {
      id: 501,
      ngo_name: 'Helping Hands NGO',
      request_note: 'Volunteer: Arun | Phone: 9876543210 | Note: Arriving in 25 mins.',
    },
    history: [
      {
        id: 1,
        new_status: 'AVAILABLE',
        remarks: 'Published 45 servings with hygiene verification.',
        changed_by_name: 'Sangeetha Veg Kitchen',
        changed_at: new Date(Date.now() - 40 * 60000).toISOString(),
      },
    ],
  },
];

export default function DonorDashboard() {
  const { user } = useAuth();
  const isDemo = Boolean(user?.isDemo);

  const [listings, setListings] = useState(isDemo ? INITIAL_DEMO_LISTINGS : []);
  const [showForm, setShowForm] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [toast, setToast] = useState('');

  const [form, setForm] = useState({
    title: '',
    food_type: 'VEG',
    quantity_servings: 25,
    hours_valid: 4,
    locality: user?.locality || 'Sholinganallur',
    pickup_address: '',
    safety_verified: false,
  });

  const triggerToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    if (isDemo) {
      setListings(INITIAL_DEMO_LISTINGS);
      return;
    }

    axiosClient
      .get('/listings/my')
      .then((res) => {
        setListings(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        setListings([]);
      });
  }, [isDemo]);

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!form.safety_verified) return;

    const now = new Date();
    const deadline = new Date(now.getTime() + Number(form.hours_valid) * 3600000);

    const payload = {
      title: form.title,
      donor_name: user?.organization_name || user?.name || 'Partner Donor',
      food_type: form.food_type,
      quantity_servings: Number(form.quantity_servings),
      hours_valid: Number(form.hours_valid),
      prepared_at: now.toISOString(),
      consume_by_deadline: deadline.toISOString(),
      locality: form.locality,
      pickup_address: form.pickup_address,
    };

    if (isDemo) {
      const demoItem = {
        id: Date.now(),
        ...payload,
        status: 'AVAILABLE',
        history: [
          {
            id: 1,
            new_status: 'AVAILABLE',
            remarks: 'Demo Mode: Surplus food published with safety declaration.',
            changed_by_name: user?.name || 'Donor',
            changed_at: now.toISOString(),
          },
        ],
      };
      setListings([demoItem, ...listings]);
    } else {
      try {
        const res = await axiosClient.post('/listings', payload);
        setListings([res.data, ...listings]);
      } catch (err) {
        triggerToast(
          err.response?.data?.message || 'Failed to publish listing to server.'
        );
        return;
      }
    }

    setForm({
      title: '',
      food_type: 'VEG',
      quantity_servings: 25,
      hours_valid: 4,
      locality: user?.locality || 'Sholinganallur',
      pickup_address: '',
      safety_verified: false,
    });
    setShowForm(false);
    triggerToast('Surplus food listing published successfully!');
  };

  const handleRequestDecision = async (listing, decision) => {
    const newStatus = decision === 'ACCEPT' ? 'ACCEPTED' : 'AVAILABLE';
    let pickupOtp = listing.pickup_otp || '4829';

    if (!isDemo && listing.pending_request?.id) {
      try {
        const res = await axiosClient.patch(
          `/listings/requests/${listing.pending_request.id}/respond`,
          { decision }
        );
        if (res.data?.pickup_otp) {
          pickupOtp = res.data.pickup_otp;
        }
      } catch (err) {
        triggerToast(err.response?.data?.message || 'Failed to update request.');
        return;
      }
    }

    const remark =
      decision === 'ACCEPT'
        ? `Accepted request from ${listing.pending_request?.ngo_name}. Share Pickup OTP: ${pickupOtp} with volunteer.`
        : `Rejected request from ${listing.pending_request?.ngo_name}. Re-opened for other NGOs.`;

    setListings((prev) =>
      prev.map((item) =>
        item.id === listing.id
          ? {
              ...item,
              status: newStatus,
              pickup_otp: decision === 'ACCEPT' ? pickupOtp : item.pickup_otp,
              pending_request: null,
              history: [
                ...(item.history || []),
                {
                  id: Date.now(),
                  new_status: newStatus,
                  remarks: remark,
                  changed_by_name: user?.name || 'Donor',
                  changed_at: new Date().toISOString(),
                },
              ],
            }
          : item
      )
    );
    triggerToast(
      decision === 'ACCEPT'
        ? `Approved! Share Pickup OTP: ${pickupOtp} with the volunteer.`
        : 'Request declined; listing is available again.'
    );
  };

  const handleWithdraw = (listing) => {
    setListings((prev) =>
      prev.map((item) =>
        item.id === listing.id
          ? {
              ...item,
              status: 'CANCELLED',
              history: [
                ...(item.history || []),
                {
                  id: Date.now(),
                  new_status: 'CANCELLED',
                  remarks: 'Listing withdrawn by donor before collection.',
                  changed_by_name: user?.name || 'Donor',
                  changed_at: new Date().toISOString(),
                },
              ],
            }
          : item
      )
    );
    triggerToast('Listing withdrawn.');
  };

  const pendingApprovals = listings.filter(
    (l) => l.status === 'REQUESTED' && l.pending_request
  );

  const acceptedWithOtp = listings.filter(
    (l) =>
      ['ACCEPTED', 'RIDE_STARTED', 'REACHED_LOCATION'].includes(l.status) &&
      l.pickup_otp
  );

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

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Donor Dashboard</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Publish surplus prepared meals and coordinate verified NGO pickups
            </p>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Close Form' : 'Publish Surplus Food'}
          </button>
        </div>

        <SafetyBanner compact />

        {showForm && (
          <form
            onSubmit={handlePublish}
            className="bg-white p-6 rounded-2xl border border-emerald-200 shadow-sm space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-emerald-600" />
              New Surplus Food Listing
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Food Description / Items *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Steamed Rice, Dal Tadka & Veg Sabzi"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Food Category *
                </label>
                <select
                  value={form.food_type}
                  onChange={(e) => setForm({ ...form, food_type: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="VEG">Pure Veg</option>
                  <option value="NON_VEG">Non-Veg</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Quantity (Approx. Servings) *
                </label>
                <input
                  type="number"
                  min={5}
                  max={1000}
                  required
                  value={form.quantity_servings}
                  onChange={(e) =>
                    setForm({ ...form, quantity_servings: e.target.value })
                  }
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Consume-By Window (Hours) *
                </label>
                <select
                  value={form.hours_valid}
                  onChange={(e) => setForm({ ...form, hours_valid: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value={2}>Within 2 Hours (Urgent)</option>
                  <option value={4}>Within 4 Hours</option>
                  <option value={6}>Within 6 Hours</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Locality *
                </label>
                <select
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="Sholinganallur">Sholinganallur</option>
                  <option value="Semmancheri">Semmancheri</option>
                  <option value="Thoraipakkam">Thoraipakkam</option>
                  <option value="Velachery">Velachery</option>
                  <option value="Adyar">Adyar</option>
                  <option value="Tambaram">Tambaram</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Exact Pickup Address & Landmark *
                </label>
                <input
                  type="text"
                  required
                  value={form.pickup_address}
                  onChange={(e) =>
                    setForm({ ...form, pickup_address: e.target.value })
                  }
                  placeholder="Building name, street, landmark for volunteer pickup"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={form.safety_verified}
                onChange={(e) =>
                  setForm({ ...form, safety_verified: e.target.checked })
                }
                className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                I confirm this food is freshly prepared, hygienically stored, and
                suitable for consumption.
              </span>
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
              >
                Publish Donation
              </button>
            </div>
          </form>
        )}

        {pendingApprovals.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-700">
              Action Required — Pending NGO Requests ({pendingApprovals.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="bg-white p-5 rounded-2xl border-2 border-amber-300 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                        Request from {item.pending_request.ngo_name}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-2">
                      {item.title} ({item.quantity_servings} servings)
                    </h3>
                    <p className="text-xs text-slate-700 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      {item.pending_request.request_note || item.pending_request.note}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => handleRequestDecision(item, 'ACCEPT')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition"
                    >
                      <Check className="w-4 h-4" />
                      Accept & Assign Pickup
                    </button>
                    <button
                      onClick={() => handleRequestDecision(item, 'REJECT')}
                      className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {acceptedWithOtp.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-700">
              Active Pickup Handover — Share OTP With Volunteer
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {acceptedWithOtp.map((item) => (
                <div
                  key={`otp-${item.id}`}
                  className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Ask the arriving volunteer to enter this Pickup OTP:
                    </p>
                  </div>
                  <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-emerald-300 shadow-sm">
                    <KeyRound className="w-4 h-4 text-emerald-600" />
                    <span className="text-lg font-mono font-bold tracking-widest text-emerald-700">
                      {item.pickup_otp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
            Your Food Listings ({listings.length})
          </h2>

          {listings.length === 0 ? (
            <EmptyState
              title="No surplus food published yet"
              description="Click 'Publish Surplus Food' above to list extra prepared meals for nearby NGOs."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((item) => {
                const ngoReport = (item.history || []).find((h) =>
                  (h.remarks || '').startsWith('NGO Report:')
                );
                return (
                  <div key={item.id} className="space-y-2">
                    <FoodCard
                      listing={item}
                      onViewHistory={setSelectedHistory}
                      secondaryAction={
                        item.status === 'AVAILABLE' ? handleWithdraw : null
                      }
                      secondaryLabel={
                        item.status === 'AVAILABLE' ? 'Withdraw' : null
                      }
                    />
                    {ngoReport && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                        <p className="font-bold">NGO Final Report</p>
                        <p className="mt-0.5">
                          {ngoReport.remarks.replace('NGO Report: ', '')}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <TimelineModal
        listing={selectedHistory}
        onClose={() => setSelectedHistory(null)}
      />
    </div>
  );
}