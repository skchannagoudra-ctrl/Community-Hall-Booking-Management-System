import { ArrowRight, Calendar, Clock, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { TODAY_ISO } from '../../data/demoData';
import { formatCurrency } from '../../utils/bookingLogic';
import { HallImage } from '../HallImage';
import { StatusLabel } from '../StatusLabel';

interface CustomerHallsViewProps {
  onSelectHallToBook: (hallId: string, preferredDate?: string) => void;
}

export function CustomerHallsView({ onSelectHallToBook }: CustomerHallsViewProps) {
  const { halls, isHallUnderMaintenanceOnDate } = useHallSystem();

  const [searchQuery, setSearchQuery] = useState('');
  const [capacityFilter, setCapacityFilter] = useState<'all' | 'small' | 'medium' | 'large'>('all');
  const [checkDate, setCheckDate] = useState<string>(TODAY_ISO);

  const filteredHalls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return halls.filter((hall) => {
      if (hall.status === 'retired') return false;
      if (capacityFilter === 'small' && hall.capacity > 80) return false;
      if (capacityFilter === 'medium' && (hall.capacity <= 80 || hall.capacity > 200))
        return false;
      if (capacityFilter === 'large' && hall.capacity <= 200) return false;
      if (!q) return true;
      return (
        hall.name.toLowerCase().includes(q) ||
        hall.description.toLowerCase().includes(q) ||
        hall.facilities.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [halls, searchQuery, capacityFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
          <div className="flex-1 min-w-[220px] max-w-sm">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Search Venue or Facility
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Auditorium, catering kitchen, projection..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Target Event Date
            </label>
            <input
              type="date"
              min={TODAY_ISO}
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {([
            { id: 'all', label: 'Any Size' },
            { id: 'small', label: 'Up to 80' },
            { id: 'medium', label: '81–200' },
            { id: 'large', label: '200+' },
          ] as const).map((tier) => (
            <button
              key={tier.id}
              type="button"
              onClick={() => setCapacityFilter(tier.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                capacityFilter === tier.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tier.label}
            </button>
          ))}
        </div>
      </div>

      {filteredHalls.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No halls match your capacity or search criteria
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust the guest size tier or search keywords to browse all community venues.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredHalls.map((hall) => {
            const maintOnTarget = isHallUnderMaintenanceOnDate(hall.id, checkDate);
            const displayStatus = maintOnTarget ? 'maintenance' : hall.status;

            return (
              <article
                key={hall.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  <HallImage
                    src={hall.imageUrl}
                    alt={`${hall.name} interior view`}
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
                      <StatusLabel status={displayStatus} />
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {hall.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 pt-1 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Up to {hall.capacity} guests
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {hall.openTime}–{hall.closeTime}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      {hall.facilities.join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div className="tabular-nums">
                      <span className="text-base font-semibold text-slate-900">
                        {formatCurrency(hall.hourlyRate)}
                      </span>
                      <span className="text-xs text-slate-500">
                        /hr · {formatCurrency(hall.dailyRate)} day cap
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectHallToBook(hall.id, checkDate)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Check & Book</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
