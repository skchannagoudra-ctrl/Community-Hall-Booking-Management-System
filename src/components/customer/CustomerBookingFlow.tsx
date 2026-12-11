import { AlertTriangle, CheckCircle2, Clock, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { TODAY_ISO } from '../../data/demoData';
import { BookingRecord } from '../../types/hall';
import { calculateBookingTotal, formatCurrency } from '../../utils/bookingLogic';
import { AvailabilityCalendar } from '../AvailabilityCalendar';
import { HallImage } from '../HallImage';
import { StatusLabel } from '../StatusLabel';

interface CustomerBookingFlowProps {
  initialHallId?: string;
  initialDate?: string;
  onViewMyBookings: () => void;
}

const EVENT_TYPES = [
  'Community Town Hall',
  'Corporate Conference',
  'Wedding / Reception',
  'Cultural Performance',
  'Workshop / Seminar',
  'Charity Gala',
];

export function CustomerBookingFlow({
  initialHallId,
  initialDate,
  onViewMyBookings,
}: CustomerBookingFlowProps) {
  const {
    halls,
    calendarBookings,
    maintenance,
    currentUser,
    getConflictsForSlot,
    submitBookingRequest,
  } = useHallSystem();

  const [hallId, setHallId] = useState(initialHallId || halls[0]?.id || '');
  const [eventDate, setEventDate] = useState(initialDate || TODAY_ISO);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('14:00');
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);
  const [guestCount, setGuestCount] = useState(50);
  const [customerName, setCustomerName] = useState(currentUser.displayName);
  const [customerEmail, setCustomerEmail] = useState(currentUser.email);
  const [customerPhone, setCustomerPhone] = useState(currentUser.phone);
  const [organization, setOrganization] = useState(currentUser.organization || '');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedBooking, setSubmittedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (initialHallId) setHallId(initialHallId);
  }, [initialHallId]);

  useEffect(() => {
    if (initialDate) setEventDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    setCustomerName(currentUser.displayName);
    setCustomerEmail(currentUser.email);
    setCustomerPhone(currentUser.phone);
    setOrganization(currentUser.organization || '');
  }, [currentUser]);

  const selectedHall = useMemo(
    () => halls.find((h) => h.id === hallId) ?? halls[0],
    [halls, hallId]
  );

  const estimatedTotal = useMemo(() => {
    if (!selectedHall) return 0;
    return calculateBookingTotal(selectedHall, startTime, endTime);
  }, [selectedHall, startTime, endTime]);

  const liveConflict = useMemo(() => {
    if (!selectedHall || !eventDate) return { hasConflict: false, conflicts: [] };
    return getConflictsForSlot({
      hallId: selectedHall.id,
      eventDate,
      startTime,
      endTime,
    });
  }, [selectedHall, eventDate, startTime, endTime, getConflictsForSlot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedHall) return;

    const res = await submitBookingRequest({
      hallId: selectedHall.id,
      eventTitle,
      eventType,
      eventDate,
      startTime,
      endTime,
      guestCount,
      customerName,
      customerEmail,
      customerPhone,
      organization,
      notes,
    });

    if (!res.ok) {
      setFormError(res.message);
      return;
    }

    if (res.booking) {
      setSubmittedBooking(res.booking);
      setEventTitle('');
      setNotes('');
    }
  };

  if (!selectedHall) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm font-semibold text-slate-900">No community halls available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-3 items-stretch">
        <div className="aspect-[4/3] lg:aspect-auto lg:h-full bg-slate-100">
          <HallImage
            src={selectedHall.imageUrl}
            alt={selectedHall.name}
            hallName={selectedHall.name}
            className="w-full h-full"
          />
        </div>
        <div className="lg:col-span-2 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="hall-switcher"
                  className="block text-xs font-medium text-slate-500 mb-1"
                >
                  Selected Venue
                </label>
                <select
                  id="hall-switcher"
                  value={selectedHall.id}
                  onChange={(e) => {
                    setHallId(e.target.value);
                    setSubmittedBooking(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <StatusLabel status={selectedHall.status} />
            </div>

            <p className="text-xs text-slate-500">{selectedHall.wing}</p>
            <p className="text-sm text-slate-700 leading-relaxed">
              {selectedHall.description}
            </p>
            <p className="text-xs text-slate-500 pt-1">
              Facilities: {selectedHall.facilities.join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs tabular-nums">
            <div>
              <p className="text-slate-500">Max Capacity</p>
              <p className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                {selectedHall.capacity} guests
              </p>
            </div>
            <div>
              <p className="text-slate-500">Operating Hours</p>
              <p className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {selectedHall.openTime}–{selectedHall.closeTime}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Hourly Rate</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {formatCurrency(selectedHall.hourlyRate)}/hr
              </p>
            </div>
            <div>
              <p className="text-slate-500">Daily Cap Rate</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {formatCurrency(selectedHall.dailyRate)}/day
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        <div className="xl:col-span-3">
          <AvailabilityCalendar
            halls={halls}
            bookings={calendarBookings}
            maintenance={maintenance}
            selectedHallId={selectedHall.id}
            selectedDate={eventDate}
            onSelectDate={(iso) => {
              setEventDate(iso);
              setSubmittedBooking(null);
            }}
          />
        </div>

        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {submittedBooking ? (
            <div className="space-y-4 py-2">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Booking Request Submitted
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Reference{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {submittedBooking.referenceCode}
                    </span>{' '}
                    is now pending review by hall administration.
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Venue</span>
                  <span className="font-medium text-slate-900">
                    {submittedBooking.hallName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Time</span>
                  <span className="font-medium text-slate-900">
                    {submittedBooking.eventDate} · {submittedBooking.startTime}–
                    {submittedBooking.endTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated Rental</span>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(submittedBooking.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onViewMyBookings}
                  className="flex-1 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                >
                  Track Request Status
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedBooking(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  New Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Submit Booking Request
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select an open date on the calendar and specify your event details.
                </p>
              </div>

              {liveConflict.hasConflict && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800">
                  <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Selected slot is unavailable</p>
                    <p className="mt-0.5">
                      {liveConflict.conflicts.map((c) => c.detail).join(' · ')}
                    </p>
                  </div>
                </div>
              )}

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Event Title
                  </label>
                  <input
                    type="text"
                    required
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="e.g., District Civic Budget Forum"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Event Type
                    </label>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Expected Guests (max {selectedHall.capacity})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedHall.capacity}
                      required
                      value={guestCount}
                      onChange={(e) => setGuestCount(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Event Date
                    </label>
                    <input
                      type="date"
                      min={TODAY_ISO}
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Organization (Optional)
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Setup & AV Requirements
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Seating layout, microphones, catering prep access..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-600">Estimated Rental Charge</span>
                <span className="text-base font-semibold text-slate-900">
                  {formatCurrency(estimatedTotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={liveConflict.hasConflict}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                Submit Booking Request
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
