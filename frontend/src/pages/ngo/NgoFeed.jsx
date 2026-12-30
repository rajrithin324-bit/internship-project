import { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, ShieldCheck, Send, X } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import SafetyBanner from '../../components/common/SafetyBanner';
import EmptyState from '../../components/common/EmptyState';
import FoodCard from '../../components/listings/FoodCard';
import TimelineModal from '../../components/listings/TimelineModal';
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
  {
    id: 202,
    title: 'Chicken Biryani & Raita (Corporate Lunch Surplus)',
    donor_name: 'TechPark Cafeteria',
    food_type: 'NON_VEG',
    quantity_servings: 55,
    prepared_at: new Date(Date.now() - 50 * 60000).toISOString(),
    consume_by_deadline: new Date(Date.now() + 1.5 * 3600000).toISOString(),
    locality: 'Thoraipakkam',
    pickup_address: 'Tower B Food Court, Okkiyam Thoraipakkam',
    distance_km: 1.4,
    status: 'AVAILABLE',
    history: [
      {
        id: 1,
        new_status: 'AVAILABLE',
        remarks: '55 sealed biryani containers ready for immediate pickup.',
        changed_by_name: 'TechPark Cafeteria',
        changed_at: new Date(Date.now() - 45 * 60000).toISOString(),
      },
    ],
  },
  {
    id: 203,
    title: 'Idli, Sambar & Coconut Chutney (Breakfast Batch)',
    donor_name: 'A2B Adyar Kitchen',
    food_type: 'VEG',
    quantity_servings: 40,
    prepared_at: new Date(Date.now() - 60 * 60000).toISOString(),
    consume_by_deadline: new Date(Date.now() + 4 * 3600000).toISOString(),
    locality: 'Adyar',
    pickup_address: 'LB Road, Near Adyar Depot',
    distance_km: 7.8,
    status: 'AVAILABLE',
    history: [
      {
        id: 1,
        new_status: 'AVAILABLE',
        remarks: 'Fresh morning surplus verified for hygiene.',
        changed_by_name: 'A2B Kitchen Manager',
        changed_at: new Date(Date.now() - 55 * 60000).toISOString(),
      },
    ],
  },
];

export default function NgoFeed() {
  const { user } = useAuth();
  const isDemo = Boolean(user?.isDemo);

  const [listings, setListings] = useState(isDemo ? SAMPLE_AVAILABLE_FOOD : []);
  const [search, setSearch] = useState('');
  const [localityFilter, setLocalityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [maxRadius, setMaxRadius] = useState(10);
  const [requestModalItem, setRequestModalItem] = useState(null);
  const [requestNote, setRequestNote] = useState('');
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [toast, setToast] = useState('');

  const triggerToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    if (isDemo) {
      setListings(SAMPLE_AVAILABLE_FOOD);
      return;
    }

    axiosClient
      .get('/listings/available')
      .then((res) => {
        setListings(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        setListings([]);
      });
  }, [isDemo]);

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
    if (!requestModalItem) return;

    if (!isDemo) {
      try {
        await axiosClient.post(`/listings/${requestModalItem.id}/request`, {
          request_note: requestNote,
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
                  remarks: `Donation requested by ${user?.organization_name || 'NGO'}: "${requestNote}"`,
                  changed_by_name: user?.name || 'NGO Coordinator',
                  changed_at: new Date().toISOString(),
                },
              ],
            }
          : item
      )
    );

    setRequestModalItem(null);
    setRequestNote('');
    triggerToast('Donation request sent to donor! Awaiting confirmation.');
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
            Browse verified surplus meals nearby, filter by consume-by window, and request pickup
          </p>
        </div>

        <SafetyBanner compact />

        {/* Search & Radius/Locality Filters Bar */}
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
            <option value="Thoraipakkam">Thoraipakkam</option>
            <option value="Velachery">Velachery</option>
            <option value="Adyar">Adyar</option>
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
              max={20}
              value={maxRadius}
              onChange={(e) => setMaxRadius(e.target.value)}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Results Grid */}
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
                onAction={
                  item.status === 'AVAILABLE' ? setRequestModalItem : null
                }
                actionLabel={
                  item.status === 'AVAILABLE' ? 'Request Donation' : 'Requested'
                }
                actionDisabled={item.status !== 'AVAILABLE'}
              />
            ))}
          </div>
        )}
      </main>

      {/* Request Donation Confirmation Modal */}
      {requestModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Request Surplus Donation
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

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Pickup Plan & Beneficiary Details *
              </label>
              <textarea
                rows={3}
                required
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="e.g., Volunteer arriving in 20 mins with insulated containers for 50 shelter residents."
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                Confirm Request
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