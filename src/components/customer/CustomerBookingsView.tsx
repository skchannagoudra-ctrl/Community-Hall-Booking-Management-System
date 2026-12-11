import { Plus, UserPlus, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { BookingStatus } from '../../types/hall';
import { formatCurrency, formatShortDate } from '../../utils/bookingLogic';
import { StatusLabel } from '../StatusLabel';

interface CustomerBookingsViewProps {
  onNewBooking: () => void;
}

export function CustomerBookingsView({ onNewBooking }: CustomerBookingsViewProps) {
  const {
    bookings,
    users,
    currentUser,
    switchDemoCustomer,
    registerCustomerProfile,
    cancelCustomerBooking,
    dataMode,
  } = useHallSystem();

  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [showRegister, setShowRegister] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regOrg, setRegOrg] = useState('');

  const customerAccounts = useMemo(
    () => users.filter((u) => u.role === 'customer'),
    [users]
  );

  const myBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        if (b.customerId !== currentUser.uid) return false;
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  }, [bookings, currentUser.uid, statusFilter]);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const res = registerCustomerProfile({
      displayName: regName,
      email: regEmail,
      phone: regPhone,
      organization: regOrg,
    });
    if (res.ok) {
      setShowRegister(false);
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegOrg('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Active Customer Account {dataMode === 'demo' ? '(Demo Profile)' : ''}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-slate-900">
              {currentUser.displayName}
            </h3>
            <span className="text-xs text-slate-500">
              {currentUser.email} · {currentUser.organization || 'Community Member'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dataMode === 'demo' && (
            <select
              aria-label="Switch demo customer profile"
              value={currentUser.uid}
              onChange={(e) => switchDemoCustomer(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {customerAccounts.map((u) => (
                <option key={u.uid} value={u.uid}>
                  Profile: {u.displayName}
                </option>
              ))}
            </select>
          )}

          {dataMode === 'demo' && (
            <button
              type="button"
              onClick={() => setShowRegister((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register / Switch</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewBooking}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Booking Request</span>
          </button>
        </div>
      </div>

      {showRegister && (
        <form
          onSubmit={handleRegister}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Register Customer Profile {dataMode === 'demo' ? '(Demo Session)' : ''}
            </h4>
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="email"
              required
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Email Address"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="tel"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Phone Number"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
            <input
              type="text"
              value={regOrg}
              onChange={(e) => setRegOrg(e.target.value)}
              placeholder="Organization (Optional)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              Create & Sign In
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'] as const).map(
          (tab) => (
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
              {tab}
            </button>
          )
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {myBookings.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              No bookings found for this filter
            </p>
            <p className="text-xs text-slate-500">
              Browse available community halls to submit your first event reservation request.
            </p>
            <button
              type="button"
              onClick={onNewBooking}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              Browse Community Halls
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {myBookings.map((bk) => (
              <div
                key={bk.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono font-medium text-slate-800">
                      {bk.referenceCode}
                    </span>
                    <StatusLabel status={bk.status} />
                    <span>
                      {formatShortDate(bk.eventDate)} · {bk.startTime}–{bk.endTime}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {bk.eventTitle}
                  </h4>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {bk.hallName} · {bk.eventType} · {bk.guestCount} guests ·{' '}
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(bk.totalAmount)}
                    </span>
                  </p>
                  {bk.adminNote && (
                    <p className="text-xs text-slate-500 pt-0.5">
                      Admin note: {bk.adminNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {bk.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => cancelCustomerBooking(bk.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 whitespace-nowrap"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel Request</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
