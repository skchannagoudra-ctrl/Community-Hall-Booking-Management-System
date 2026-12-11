import {
  Calendar,
  Edit3,
  Plus,
  Search,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { NewHallInput, useHallSystem } from '../../context/HallSystemContext';
import { CommunityHall } from '../../types/hall';
import { formatCurrency } from '../../utils/bookingLogic';
import { HallImage } from '../HallImage';
import { StatusLabel } from '../StatusLabel';

interface AdminHallsViewProps {
  onOpenCalendarForHall: (hallId: string) => void;
}

const EMPTY_FORM: NewHallInput = {
  name: '',
  wing: '',
  capacity: 120,
  dailyRate: 900,
  hourlyRate: 140,
  areaSqFt: 2200,
  description: '',
  facilities: ['Wi-Fi', 'Audio System', 'Wheelchair Access'],
  openTime: '08:00',
  closeTime: '22:00',
};

export function AdminHallsView({ onOpenCalendarForHall }: AdminHallsViewProps) {
  const { halls, saveHall, toggleHallStatus } = useHallSystem();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'maintenance'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHallId, setEditingHallId] = useState<string | undefined>(undefined);
  const [formState, setFormState] = useState<NewHallInput>(EMPTY_FORM);
  const [facilitiesText, setFacilitiesText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredHalls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return halls.filter((hall) => {
      if (statusFilter !== 'all' && hall.status !== statusFilter) return false;
      if (!q) return true;
      return (
        hall.name.toLowerCase().includes(q) ||
        hall.wing.toLowerCase().includes(q) ||
        hall.facilities.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [halls, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setEditingHallId(undefined);
    setFormState(EMPTY_FORM);
    setFacilitiesText(EMPTY_FORM.facilities.join(', '));
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (hall: CommunityHall) => {
    setEditingHallId(hall.id);
    setFormState({
      name: hall.name,
      wing: hall.wing,
      capacity: hall.capacity,
      dailyRate: hall.dailyRate,
      hourlyRate: hall.hourlyRate,
      areaSqFt: hall.areaSqFt,
      description: hall.description,
      facilities: hall.facilities,
      openTime: hall.openTime,
      closeTime: hall.closeTime,
      imageUrl: hall.imageUrl,
    });
    setFacilitiesText(hall.facilities.join(', '));
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedFacilities = facilitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const res = await saveHall(
      { ...formState, facilities: parsedFacilities },
      editingHallId
    );
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search halls, wings, or facilities..."
              className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'available', 'maintenance'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all'
                  ? 'All Halls'
                  : tab === 'available'
                  ? 'Available'
                  : 'Maintenance'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Community Hall</span>
        </button>
      </div>

      {filteredHalls.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No community halls match your current filter
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Clear the search filter or add a new hall to your venue portfolio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredHalls.map((hall) => (
            <article
              key={hall.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                <HallImage
                  src={hall.imageUrl}
                  alt={`${hall.name} architectural interior`}
                  hallName={hall.name}
                  className="w-full h-full"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 leading-snug">
                        {hall.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">{hall.wing}</p>
                    </div>
                    <StatusLabel status={hall.status} />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {hall.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 pt-1 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {hall.capacity} guests
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{hall.areaSqFt.toLocaleString()} sq ft</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(hall.dailyRate)}/day
                    </span>
                    <span className="text-slate-500">
                      ({formatCurrency(hall.hourlyRate)}/hr)
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 pt-1">
                    {hall.facilities.slice(0, 4).join(' · ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditModal(hall)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHallStatus(hall.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>
                      {hall.status === 'available' ? 'Set Maintenance' : 'Set Available'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCalendarForHall(hall.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 ml-auto whitespace-nowrap"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Schedule</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hall-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 id="hall-modal-title" className="text-base font-semibold text-slate-900">
                {editingHallId ? 'Edit Community Hall' : 'Add New Community Hall'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hall Name
                </label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., North Atrium Forum"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Wing & Floor Location
                </label>
                <input
                  type="text"
                  required
                  value={formState.wing}
                  onChange={(e) => setFormState({ ...formState, wing: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., North Wing · Level 2"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Guest Capacity
                </label>
                <input
                  type="number"
                  min={10}
                  max={2000}
                  required
                  value={formState.capacity}
                  onChange={(e) =>
                    setFormState({ ...formState, capacity: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Area (sq ft)
                </label>
                <input
                  type="number"
                  min={200}
                  required
                  value={formState.areaSqFt}
                  onChange={(e) =>
                    setFormState({ ...formState, areaSqFt: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Daily Rate (USD)
                </label>
                <input
                  type="number"
                  min={50}
                  required
                  value={formState.dailyRate}
                  onChange={(e) =>
                    setFormState({ ...formState, dailyRate: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hourly Rate (USD)
                </label>
                <input
                  type="number"
                  min={20}
                  required
                  value={formState.hourlyRate}
                  onChange={(e) =>
                    setFormState({ ...formState, hourlyRate: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opens At
                </label>
                <input
                  type="time"
                  required
                  value={formState.openTime}
                  onChange={(e) => setFormState({ ...formState, openTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Closes At
                </label>
                <input
                  type="time"
                  required
                  value={formState.closeTime}
                  onChange={(e) => setFormState({ ...formState, closeTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Facilities (comma separated)
                </label>
                <input
                  type="text"
                  value={facilitiesText}
                  onChange={(e) => setFacilitiesText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="4K Projection, Catering Kitchen, Wheelchair Elevator"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState({ ...formState, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="Describe layout, acoustics, and ideal event formats..."
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                {editingHallId ? 'Save Changes' : 'Create Hall'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
