import { AlertTriangle, Check, Eye, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { BookingRecord, BookingStatus } from '../../types/hall';
import { formatCurrency, formatShortDate } from '../../utils/bookingLogic';
import { StatusLabel } from '../StatusLabel';

export function AdminBookingsView() {
  const {
    halls,
    bookings,
    updateBookingStatus,
    getConflictsForSlot,
  } = useHallSystem();

  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [hallFilter, setHallFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [adminNoteDraft, setAdminNoteDraft] = useState('');

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (hallFilter !== 'all' && b.hallId !== hallFilter) return false;
        if (!q) return true;
        return (
          b.referenceCode.toLowerCase().includes(q) ||
          b.eventTitle.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.hallName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  }, [bookings, statusFilter, hallFilter, searchQuery]);

  const countsByStatus = useMemo(() => {
    const counts = { All: bookings.length, Pending: 0, Approved: 0, Rejected: 0, Cancelled: 0 };
    for (const b of bookings) {
      counts[b.status] += 1;
    }
    return counts;
  }, [bookings]);

  const openInspector = (booking: BookingRecord) => {
    setSelectedBooking(booking);
    setAdminNoteDraft(booking.adminNote || '');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab} ({countsByStatus[tab]})
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference, event, customer..."
              className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            aria-label="Filter by hall"
            value={hallFilter}
            onChange={(e) => setHallFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All Halls</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredBookings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No booking records match your filters
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try switching status tabs or clearing the hall search filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Reference</th>
                  <th className="py-3 px-4">Event & Customer</th>
                  <th className="py-3 px-4">Community Hall</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date & Time</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Guests</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Charge</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredBookings.map((bk) => {
                  const conflict =
                    bk.status === 'Pending'
                      ? getConflictsForSlot({
                          hallId: bk.hallId,
                          eventDate: bk.eventDate,
                          startTime: bk.startTime,
                          endTime: bk.endTime,
                          excludeBookingId: bk.id,
                        })
                      : { hasConflict: false, conflicts: [] };

                  return (
                    <tr key={bk.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                          {bk.referenceCode}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top min-w-[200px]">
                        <p className="font-medium text-slate-900 text-sm leading-snug">
                          {bk.eventTitle}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {bk.customerName} · {bk.eventType}
                        </p>
                        {conflict.hasConflict && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-red-700">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>Conflict: {conflict.conflicts[0].detail}</span>
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-slate-700 min-w-[160px]">
                        {bk.hallName}
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        <div>{formatShortDate(bk.eventDate)}</div>
                        <div className="text-slate-500">
                          {bk.startTime}–{bk.endTime}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right text-xs font-mono text-slate-700 tabular-nums">
                        {bk.guestCount}
                      </td>
                      <td className="py-3 px-4 align-top text-right text-xs font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrency(bk.totalAmount)}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusLabel status={bk.status} />
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {bk.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                title="Approve booking"
                                onClick={() =>
                                  updateBookingStatus(
                                    bk.id,
                                    'Approved',
                                    'Approved by administration.'
                                  )
                                }
                                className="p-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Reject booking"
                                onClick={() =>
                                  updateBookingStatus(
                                    bk.id,
                                    'Rejected',
                                    'Rejected by administration.'
                                  )
                                }
                                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            title="Inspect booking details"
                            onClick={() => openInspector(bk)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-detail-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {selectedBooking.referenceCode}
                </p>
                <h3 id="booking-detail-title" className="text-base font-semibold text-slate-900 mt-0.5">
                  {selectedBooking.eventTitle}
                </h3>
              </div>
              <StatusLabel status={selectedBooking.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Community Hall</p>
                <p className="font-medium text-slate-900 mt-0.5">{selectedBooking.hallName}</p>
              </div>
              <div>
                <p className="text-slate-500">Event Type</p>
                <p className="font-medium text-slate-900 mt-0.5">{selectedBooking.eventType}</p>
              </div>
              <div>
                <p className="text-slate-500">Date & Time</p>
                <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatShortDate(selectedBooking.eventDate)} · {selectedBooking.startTime}–
                  {selectedBooking.endTime}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Attendance & Charge</p>
                <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {selectedBooking.guestCount} guests · {formatCurrency(selectedBooking.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Customer Contact</p>
                <p className="font-medium text-slate-900 mt-0.5">{selectedBooking.customerName}</p>
                <p className="text-slate-600">{selectedBooking.customerEmail}</p>
                <p className="text-slate-600 tabular-nums">{selectedBooking.customerPhone}</p>
              </div>
              <div>
                <p className="text-slate-500">Organization</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {selectedBooking.organization || 'Individual / Private'}
                </p>
              </div>
            </div>

            {selectedBooking.notes && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-800 mb-1">Customer Notes</p>
                <p>{selectedBooking.notes}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="admin-note-field"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Administrative Decision Note
              </label>
              <textarea
                id="admin-note-field"
                rows={2}
                value={adminNoteDraft}
                onChange={(e) => setAdminNoteDraft(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2">
                {selectedBooking.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateBookingStatus(
                          selectedBooking.id,
                          'Approved',
                          adminNoteDraft
                        );
                        if (res.ok) setSelectedBooking(null);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                    >
                      Approve Request
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateBookingStatus(
                          selectedBooking.id,
                          'Rejected',
                          adminNoteDraft
                        );
                        setSelectedBooking(null);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                    >
                      Reject Request
                    </button>
                  </>
                )}
                {selectedBooking.status === 'Approved' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateBookingStatus(
                        selectedBooking.id,
                        'Cancelled',
                        adminNoteDraft || 'Cancelled by administrator.'
                      );
                      setSelectedBooking(null);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 ml-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
