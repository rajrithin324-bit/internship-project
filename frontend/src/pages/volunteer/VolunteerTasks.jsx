import { useState } from 'react';
import { BarChart3, Utensils, Building2, CheckCircle2, Search } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import StatusBadge from '../../components/common/StatusBadge';
import SafetyBanner from '../../components/common/SafetyBanner';

const ADMIN_RECORDS = [
  {
    id: 101,
    title: 'Veg Meals & Sambar Rice',
    donor: 'Sangeetha Veg Kitchen',
    ngo: 'Helping Hands NGO',
    servings: 45,
    locality: 'Sholinganallur',
    status: 'DISTRIBUTED',
  },
  {
    id: 102,
    title: 'Chicken Biryani & Raita',
    donor: 'TechPark Cafeteria',
    ngo: 'Anbu Illam Trust',
    servings: 55,
    locality: 'Thoraipakkam',
    status: 'COLLECTED',
  },
  {
    id: 103,
    title: 'Curd Rice & Lemon Rice Packs',
    donor: 'St. Joseph College Canteen',
    ngo: 'Awaiting NGO Request',
    servings: 80,
    locality: 'Sholinganallur',
    status: 'AVAILABLE',
  },
  {
    id: 104,
    title: 'Idli & Sambar Breakfast Batch',
    donor: 'A2B Adyar Kitchen',
    ngo: 'Hope Foundation',
    servings: 40,
    locality: 'Adyar',
    status: 'REQUESTED',
  },
];

export default function AdminOverview() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = ADMIN_RECORDS.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchQuery =
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.donor.toLowerCase().includes(search.toLowerCase()) ||
      r.locality.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchQuery;
  });

  const stats = [
    { label: 'Total Meals Listed', value: '220', icon: Utensils, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Active Listings', value: '4', icon: BarChart3, color: 'text-blue-600 bg-blue-50' },
    { label: 'Partner NGOs', value: '12', icon: Building2, color: 'text-amber-600 bg-amber-50' },
    { label: 'Successfully Distributed', value: '1,480', icon: CheckCircle2, color: 'text-teal-600 bg-teal-50' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Platform Administrator Overview
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor surplus food listings, NGO matching, and end-to-end distribution transparency
          </p>
        </div>

        {/* KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4"
            >
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${s.color}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">{s.label}</p>
                <p className="text-2xl font-bold text-slate-900">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        <SafetyBanner compact />

        {/* Data Table with Search & Status Filter */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by food, donor, or locality..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="REQUESTED">Requested</option>
              <option value="COLLECTED">Collected</option>
              <option value="DISTRIBUTED">Distributed</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Surplus Food</th>
                  <th className="py-3 px-4">Donor</th>
                  <th className="py-3 px-4">Assigned NGO</th>
                  <th className="py-3 px-4">Servings</th>
                  <th className="py-3 px-4">Locality</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">#{row.id}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.title}</td>
                    <td className="py-3 px-4 text-slate-600">{row.donor}</td>
                    <td className="py-3 px-4 text-slate-600">{row.ngo}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{row.servings}</td>
                    <td className="py-3 px-4 text-slate-600">{row.locality}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
