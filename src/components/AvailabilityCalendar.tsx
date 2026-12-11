import { Calendar, ChevronLeft, ChevronRight, Clock, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TODAY_ISO } from '../data/demoData';
import { BookingRecord, CommunityHall, MaintenanceRecord } from '../types/hall';
import { isDateInRange } from '../utils/bookingLogic';
import { StatusLabel } from './StatusLabel';

interface AvailabilityCalendarProps {
  halls: CommunityHall[];
  bookings: BookingRecord[];
  maintenance: MaintenanceRecord[];
  selectedHallId: string;
  onSelectHallId?: (hallId: string) => void;
  allowAllHalls?: boolean;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onQuickAction?: (isoDate: string, hallId: string) => void;
  quickActionLabel?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AvailabilityCalendar({
  halls,
  bookings,
  maintenance,
  selectedHallId,
  onSelectHallId,
  allowAllHalls = false,
  selectedDate,
  onSelectDate,
  onQuickAction,
  quickActionLabel,
}: AvailabilityCalendarProps) {
  const initialDate = useMemo(() => {
    const [y, m] = (selectedDate || TODAY_ISO).split('-').map(Number);
    return { year: y || 2026, month: (m || 1) - 1 };
  }, []);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ iso: string | null; dayNumber: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ iso: null, dayNumber: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const m = String(viewMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      cells.push({ iso: `${viewYear}-${m}-${dayStr}`, dayNumber: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const matchesHall = (hallId: string) =>
    selectedHallId === 'all' || hallId === selectedHallId;

  const daySummaryMap = useMemo(() => {
    const map = new Map<
      string,
      { approved: number; pending: number; maintenanceCount: number }
    >();

    for (const cell of calendarDays) {
      if (!cell.iso) continue;
      const iso = cell.iso;
      const approved = bookings.filter(
        (b) => matchesHall(b.hallId) && b.eventDate === iso && b.status === 'Approved'
      ).length;
      const pending = bookings.filter(
        (b) => matchesHall(b.hallId) && b.eventDate === iso && b.status === 'Pending'
      ).length;
      const maintenanceCount = maintenance.filter(
        (m) =>
          matchesHall(m.hallId) &&
          m.status !== 'Cancelled' &&
          m.status !== 'Completed' &&
          isDateInRange(iso, m.startDate, m.endDate)
      ).length;
      map.set(iso, { approved, pending, maintenanceCount });
    }
    return map;
  }, [calendarDays, bookings, maintenance, selectedHallId]);

  const selectedDayBookings = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            matchesHall(b.hallId) &&
            b.eventDate === selectedDate &&
            b.status !== 'Cancelled' &&
            b.status !== 'Rejected'
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [bookings, selectedHallId, selectedDate]
  );

  const selectedDayMaintenance = useMemo(
    () =>
      maintenance.filter(
        (m) =>
          matchesHall(m.hallId) &&
          m.status !== 'Cancelled' &&
          m.status !== 'Completed' &&
          isDateInRange(selectedDate, m.startDate, m.endDate)
      ),
    [maintenance, selectedHallId, selectedDate]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
      <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h3 className="text-base font-semibold text-slate-900 min-w-[140px] text-center">
              {monthLabel}
            </h3>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {onSelectHallId && (
            <div className="flex items-center gap-2">
              <label htmlFor="calendar-hall-filter" className="text-xs font-medium text-slate-600">
                Hall:
              </label>
              <select
                id="calendar-hall-filter"
                value={selectedHallId}
                onChange={(e) => onSelectHallId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {allowAllHalls && <option value="all">All Community Halls</option>}
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-xs font-semibold text-slate-500"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
          {calendarDays.map((cell, idx) => {
            if (!cell.iso || cell.dayNumber === null) {
              return <div key={`empty-${idx}`} className="min-h-[88px] bg-slate-50/40" />;
            }

            const summary = daySummaryMap.get(cell.iso) ?? {
              approved: 0,
              pending: 0,
              maintenanceCount: 0,
            };
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === TODAY_ISO;
            const isPast = cell.iso < TODAY_ISO;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => onSelectDate(cell.iso!)}
                className={`min-h-[88px] p-2 text-left flex flex-col justify-between transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-600'
                    : isPast
                    ? 'bg-slate-50/50 hover:bg-slate-100/70'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                      isToday
                        ? 'bg-slate-900 text-white'
                        : isSelected
                        ? 'text-blue-700'
                        : isPast
                        ? 'text-slate-400'
                        : 'text-slate-800'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                </div>

                <div className="space-y-1 w-full mt-1">
                  {summary.maintenanceCount > 0 && (
                    <div className="flex items-center gap-1 rounded bg-amber-100/90 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 truncate">
                      <Wrench className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">Maint. ({summary.maintenanceCount})</span>
                    </div>
                  )}
                  {summary.approved > 0 && (
                    <div className="rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-medium text-white truncate tabular-nums">
                      {summary.approved} Confirmed
                    </div>
                  )}
                  {summary.pending > 0 && (
                    <div className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[11px] font-medium text-blue-800 truncate tabular-nums">
                      {summary.pending} Pending
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-5 px-5 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-900 inline-block" />
            <span>Confirmed Booking</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-100 border border-blue-400 inline-block" />
            <span>Pending Request</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-200 border border-amber-500 inline-block" />
            <span>Scheduled Maintenance</span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Selected Date Inspector</p>
            <h4 className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
              <span>{selectedDate}</span>
            </h4>
          </div>
          {onQuickAction && quickActionLabel && (
            <button
              type="button"
              onClick={() =>
                onQuickAction(
                  selectedDate,
                  selectedHallId === 'all' ? halls[0]?.id || '' : selectedHallId
                )
              }
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              {quickActionLabel}
            </button>
          )}
        </div>

        {selectedDayMaintenance.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-800">
              Maintenance Closures ({selectedDayMaintenance.length})
            </p>
            {selectedDayMaintenance.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-950">{m.hallName}</span>
                  <StatusLabel status={m.status} />
                </div>
                <p className="text-xs text-amber-900">{m.title}</p>
                <p className="text-[11px] text-amber-800 tabular-nums">
                  {m.startDate} to {m.endDate} · {m.assignedTeam}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Scheduled Events ({selectedDayBookings.length})
          </p>
          {selectedDayBookings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
              <p className="text-xs font-medium text-slate-700">
                No active bookings on {selectedDate}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {selectedDayMaintenance.length > 0
                  ? 'Hall has scheduled maintenance on this date.'
                  : 'Time slots are open within hall operating hours.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedDayBookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-slate-200 p-3 space-y-1.5 bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {b.referenceCode}
                    </span>
                    <StatusLabel status={b.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-snug">
                    {b.eventTitle}
                  </p>
                  <p className="text-xs text-slate-600">{b.hallName}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums pt-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {b.startTime}–{b.endTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{b.guestCount} guests</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
