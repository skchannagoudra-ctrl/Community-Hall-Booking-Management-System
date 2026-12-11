import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  Clock,
  Wrench,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { TODAY_ISO } from '../../data/demoData';
import { BookingRecord } from '../../types/hall';
import { formatCurrency, formatShortDate, isDateInRange } from '../../utils/bookingLogic';
import { StatusLabel } from '../StatusLabel';

interface AdminOverviewProps {
  onNavigate: (tab: string) => void;
}

export function AdminOverview({ onNavigate }: AdminOverviewProps) {
  const {
    halls,
    bookings,
    maintenance,
    updateBookingStatus,
    getConflictsForSlot,
  } = useHallSystem();

  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const metrics = useMemo(() => {
    const totalHalls = halls.filter((h) => h.status !== 'retired').length;
    const maintenanceTodayIds = new Set(
      maintenance
        .filter(
          (m) =>
            m.status !== 'Completed' &&
            m.status !== 'Cancelled' &&
            isDateInRange(TODAY_ISO, m.startDate, m.endDate)
        )
        .map((m) => m.hallId)
    );
    halls.forEach((h) => {
      if (h.status === 'maintenance') maintenanceTodayIds.add(h.id);
    });

    const occupiedTodayIds = new Set(
      bookings
        .filter((b) => b.status === 'Approved' && b.eventDate === TODAY_ISO)
        .map((b) => b.hallId)
    );

    const unavailableCount = new Set([
      ...maintenanceTodayIds,
      ...occupiedTodayIds,
    ]).size;
    const availableToday = Math.max(0, totalHalls - unavailableCount);
    const pendingRequests = bookings.filter((b) => b.status === 'Pending');
    const confirmedRevenue = bookings
      .filter((b) => b.status === 'Approved')
      .reduce((acc, b) => acc + b.totalAmount, 0);

    return {
      totalHalls,
      availableToday,
      occupiedToday: occupiedTodayIds.size,
      maintenanceCount: maintenanceTodayIds.size,
      pendingRequests,
      confirmedRevenue,
    };
  }, [halls, bookings, maintenance]);

  const hallUtilization = useMemo(() => {
    return halls.map((hall) => {
      const hallBookings = bookings.filter(
        (b) => b.hallId === hall.id && b.status === 'Approved'
      );
      const revenue = hallBookings.reduce((sum, b) => sum + b.totalAmount, 0);
      return {
        hall,
        count: hallBookings.length,
        revenue,
      };
    });
  }, [halls, bookings]);

  const maxHallRevenue = Math.max(
    1,
    ...hallUtilization.map((item) => item.revenue)
  );

  const activeMaintenance = useMemo(
    () =>
      maintenance.filter(
        (m) => m.status === 'In Progress' || m.status === 'Scheduled'
      ),
    [maintenance]
  );

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    await updateBookingStatus(
      rejectTarget.id,
      'Rejected',
      rejectReason.trim() || 'Declined by venue administration.'
    );
    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Community Halls</span>
            <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalHalls}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.maintenanceCount} in maintenance today
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Available Today</span>
            <CalendarCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">
            {metrics.availableToday}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Open for same-day scheduling
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Occupied Today</span>
            <Clock className="h-4 w-4 text-blue-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">
            {metrics.occupiedToday}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Confirmed revenue {formatCurrency(metrics.confirmedRevenue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pending Requests</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">
            {metrics.pendingRequests.length}
          </p>
          <p className="mt-1 text-xs text-amber-700">
            Awaiting administrative decision
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Pending Booking Requests
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatic overlap check validates every approval against confirmed events and maintenance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>View All Bookings</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {metrics.pendingRequests.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-800">
                All booking requests have been reviewed
              </p>
              <p className="text-xs text-slate-500 mt-1">
                New customer requests will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {metrics.pendingRequests.map((req) => {
                const conflict = getConflictsForSlot({
                  hallId: req.hallId,
                  eventDate: req.eventDate,
                  startTime: req.startTime,
                  endTime: req.endTime,
                  excludeBookingId: req.id,
                });

                return (
                  <div
                    key={req.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono font-medium text-slate-700">
                          {req.referenceCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{req.eventType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(req.eventDate)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {req.startTime}–{req.endTime}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900 truncate">
                        {req.eventTitle}
                      </h4>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {req.hallName} · {req.customerName} ({req.guestCount} guests) ·{' '}
                        {formatCurrency(req.totalAmount)}
                      </p>
                      {conflict.hasConflict && (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-red-50 border border-red-200 px-2.5 py-1 text-xs text-red-800">
                          <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                          <span>
                            Conflict: {conflict.conflicts[0].detail}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateBookingStatus(
                            req.id,
                            'Approved',
                            'Approved by venue administrator.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectReason('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Revenue by Hall
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Full Report
              </button>
            </div>
            <div className="space-y-3.5">
              {hallUtilization.map(({ hall, count, revenue }) => {
                const pct = Math.round((revenue / maxHallRevenue) * 100);
                return (
                  <div key={hall.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800 truncate">
                        {hall.name}
                      </span>
                      <span className="font-mono text-slate-700 tabular-nums shrink-0">
                        {formatCurrency(revenue)} ({count})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Wrench className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>Maintenance Windows</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Manage
              </button>
            </div>
            {activeMaintenance.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active or upcoming maintenance blocks scheduled.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeMaintenance.slice(0, 3).map((mnt) => (
                  <div
                    key={mnt.id}
                    className="rounded-lg border border-slate-200 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {mnt.hallName}
                      </span>
                      <StatusLabel status={mnt.status} />
                    </div>
                    <p className="text-xs text-slate-600 truncate">{mnt.title}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {mnt.startDate} to {mnt.endDate}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
        >
          <form
            onSubmit={handleConfirmReject}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 id="reject-modal-title" className="text-base font-semibold text-slate-900">
              Reject Booking Request
            </h3>
            <p className="text-xs text-slate-600">
              Provide a reason for rejecting{' '}
              <span className="font-semibold text-slate-900">
                {rejectTarget.referenceCode} — {rejectTarget.eventTitle}
              </span>
              .
            </p>
            <div>
              <label
                htmlFor="reject-reason-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Administrator Note
              </label>
              <textarea
                id="reject-reason-input"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Requested hall is reserved for maintenance or capacity conflict."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
