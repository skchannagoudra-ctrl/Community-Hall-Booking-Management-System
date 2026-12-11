import {
  AlertCircle,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AvailabilityCalendar } from './components/AvailabilityCalendar';
import { AdminBookingsView } from './components/admin/AdminBookingsView';
import { AdminHallsView } from './components/admin/AdminHallsView';
import { AdminMaintenanceView } from './components/admin/AdminMaintenanceView';
import { AdminOverview } from './components/admin/AdminOverview';
import { AdminReportsView } from './components/admin/AdminReportsView';
import { AdminUsersView } from './components/admin/AdminUsersView';
import { CustomerBookingFlow } from './components/customer/CustomerBookingFlow';
import { CustomerBookingsView } from './components/customer/CustomerBookingsView';
import { CustomerHallsView } from './components/customer/CustomerHallsView';
import { HallSystemProvider, useHallSystem } from './context/HallSystemContext';
import { TODAY_ISO } from './data/demoData';

type AdminTab =
  | 'dashboard'
  | 'halls'
  | 'bookings'
  | 'calendar'
  | 'maintenance'
  | 'users'
  | 'reports';

type CustomerTab = 'customer-halls' | 'customer-book' | 'customer-bookings';

const ADMIN_NAV: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'halls', label: 'Community Halls', icon: Building2 },
  { id: 'bookings', label: 'Booking Requests', icon: ClipboardList },
  { id: 'calendar', label: 'Booking Calendar', icon: CalendarDays },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

const CUSTOMER_NAV: Array<{
  id: CustomerTab;
  label: string;
  icon: typeof Building2;
}> = [
  { id: 'customer-halls', label: 'Browse Halls', icon: Building2 },
  { id: 'customer-book', label: 'Book a Hall', icon: CalendarDays },
  { id: 'customer-bookings', label: 'My Bookings', icon: ClipboardList },
];

function WorkspaceShell() {
  const {
    dataMode,
    firebaseUser,
    isFirebaseAdmin,
    isSeedingFirestore,
    firestoreHasHalls,
    isLoading,
    loadError,
    activeRole,
    setActiveRole,
    setDataModePreference,
    signInWithGoogle,
    signOutFirebase,
    seedFirestoreSampleData,
    currentUser,
    halls,
    bookings,
    calendarBookings,
    maintenance,
    toasts,
    dismissToast,
    resetDemoSession,
  } = useHallSystem();

  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [customerTab, setCustomerTab] = useState<CustomerTab>('customer-halls');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [calendarHallId, setCalendarHallId] = useState<string>('all');
  const [calendarDate, setCalendarDate] = useState<string>(TODAY_ISO);
  const [preselectedMaintDate, setPreselectedMaintDate] = useState<string>(TODAY_ISO);
  const [preselectedMaintHallId, setPreselectedMaintHallId] = useState<string>('');

  const [bookingHallId, setBookingHallId] = useState<string>(halls[0]?.id || '');
  const [bookingDate, setBookingDate] = useState<string>(TODAY_ISO);

  const pendingCount = bookings.filter((b) => b.status === 'Pending').length;

  const effectiveRole =
    dataMode === 'firebase' && !isFirebaseAdmin ? 'customer' : activeRole;

  const switchRole = (role: 'admin' | 'customer') => {
    setActiveRole(role);
    setMobileMenuOpen(false);
  };

  const activeTitle =
    effectiveRole === 'admin'
      ? ADMIN_NAV.find((n) => n.id === adminTab)?.label ?? 'Dashboard'
      : CUSTOMER_NAV.find((n) => n.id === customerTab)?.label ?? 'Browse Halls';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0A192F] text-slate-100 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap">
                CivicHall Manager
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden p-1 rounded text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3 border-b border-slate-800/80 space-y-2">
            {(dataMode === 'demo' || isFirebaseAdmin) && (
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900/80 p-1">
                <button
                  type="button"
                  onClick={() => switchRole('admin')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    effectiveRole === 'admin'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Admin Console
                </button>
                <button
                  type="button"
                  onClick={() => switchRole('customer')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    effectiveRole === 'customer'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Customer Portal
                </button>
              </div>
            )}

            {firebaseUser && (
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900/80 p-1">
                <button
                  type="button"
                  onClick={() => setDataModePreference('firebase')}
                  className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    dataMode === 'firebase'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Live Firestore
                </button>
                <button
                  type="button"
                  onClick={() => setDataModePreference('demo')}
                  className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    dataMode === 'demo'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Demo Preview
                </button>
              </div>
            )}
          </div>

          <nav className="p-3 space-y-1" aria-label="Primary navigation">
            {effectiveRole === 'admin'
              ? ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = adminTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAdminTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white/10 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'bookings' && pendingCount > 0 && (
                        <span className="text-[11px] font-mono font-semibold bg-amber-500/20 text-amber-200 px-1.5 py-0.5 rounded tabular-nums">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  );
                })
              : CUSTOMER_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = customerTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCustomerTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white/10 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center gap-2.5">
            <UserCircle2 className="h-8 w-8 text-blue-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {currentUser.displayName}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {effectiveRole === 'admin' ? 'Venue Administrator' : 'Community Customer'}
              </p>
            </div>
          </div>

          {firebaseUser ? (
            <button
              type="button"
              onClick={signOutFirebase}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In with Google</span>
            </button>
          )}

          {dataMode === 'demo' && (
            <button
              type="button"
              onClick={resetDemoSession}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
                <span>Community Hall Booking & Management System</span>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-slate-800 truncate">{activeTitle}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {activeTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`hidden md:flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                dataMode === 'firebase'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {dataMode === 'firebase' ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Database className="h-3.5 w-3.5 text-amber-700" />
              )}
              <span>
                {dataMode === 'firebase'
                  ? 'Live Cloud Firestore'
                  : 'Demo Mode · Local Sample Data'}
              </span>
            </div>

            {!firebaseUser && (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 text-blue-600" />
                <span>Google Sign-In</span>
              </button>
            )}

            {effectiveRole === 'admin' ? (
              <button
                type="button"
                onClick={() => {
                  setActiveRole('customer');
                  setCustomerTab('customer-book');
                }}
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                New Customer Booking
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCustomerTab('customer-book')}
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Request Booking
              </button>
            )}
          </div>
        </header>

        {dataMode === 'demo' && (
          <div className="bg-blue-50/80 border-b border-blue-200/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-950">
            <p>
              <span className="font-semibold">Demonstration Dataset Active:</span>{' '}
              Changes here stay in your browser session. Sign in with Google to use live Cloud Firestore persistence.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="font-semibold text-blue-700 hover:text-blue-900 underline whitespace-nowrap"
            >
              Connect with Google Sign-In
            </button>
          </div>
        )}

        {dataMode === 'firebase' && isFirebaseAdmin && !firestoreHasHalls && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
            <p>
              <span className="font-semibold">Cloud Firestore Connected:</span>{' '}
              Your live `halls` collection is currently empty. Initialize the 5 sample community halls and maintenance windows now.
            </p>
            <button
              type="button"
              disabled={isSeedingFirestore}
              onClick={seedFirestoreSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-medium hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {isSeedingFirestore
                  ? 'Seeding Firestore...'
                  : 'Seed 5 Sample Halls to Firestore'}
              </span>
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
            </div>
          ) : loadError ? (
            <div className="bg-white border border-red-200 rounded-xl p-6 flex items-start gap-3 text-sm text-red-900">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-semibold">Application Server Connection Error</h2>
                <p className="text-xs text-red-700 mt-1">{loadError}</p>
              </div>
            </div>
          ) : effectiveRole === 'admin' ? (
            <>
              {adminTab === 'dashboard' && (
                <AdminOverview onNavigate={(tab) => setAdminTab(tab as AdminTab)} />
              )}
              {adminTab === 'halls' && (
                <AdminHallsView
                  onOpenCalendarForHall={(hallId) => {
                    setCalendarHallId(hallId);
                    setAdminTab('calendar');
                  }}
                />
              )}
              {adminTab === 'bookings' && <AdminBookingsView />}
              {adminTab === 'calendar' && (
                <AvailabilityCalendar
                  halls={halls}
                  bookings={calendarBookings}
                  maintenance={maintenance}
                  selectedHallId={calendarHallId}
                  onSelectHallId={setCalendarHallId}
                  allowAllHalls
                  selectedDate={calendarDate}
                  onSelectDate={setCalendarDate}
                  quickActionLabel="Schedule Maintenance"
                  onQuickAction={(iso, hallId) => {
                    setPreselectedMaintDate(iso);
                    setPreselectedMaintHallId(hallId);
                    setAdminTab('maintenance');
                  }}
                />
              )}
              {adminTab === 'maintenance' && (
                <AdminMaintenanceView
                  preselectedDate={preselectedMaintDate}
                  preselectedHallId={preselectedMaintHallId}
                />
              )}
              {adminTab === 'users' && <AdminUsersView />}
              {adminTab === 'reports' && <AdminReportsView />}
            </>
          ) : (
            <>
              {customerTab === 'customer-halls' && (
                <CustomerHallsView
                  onSelectHallToBook={(hallId, preferredDate) => {
                    setBookingHallId(hallId);
                    if (preferredDate) setBookingDate(preferredDate);
                    setCustomerTab('customer-book');
                  }}
                />
              )}
              {customerTab === 'customer-book' && (
                <CustomerBookingFlow
                  initialHallId={bookingHallId}
                  initialDate={bookingDate}
                  onViewMyBookings={() => setCustomerTab('customer-bookings')}
                />
              )}
              {customerTab === 'customer-bookings' && (
                <CustomerBookingsView
                  onNewBooking={() => setCustomerTab('customer-halls')}
                />
              )}
            </>
          )}
        </main>
      </div>

      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-xl border p-4 shadow-lg bg-white flex items-start justify-between gap-3 ${
                toast.tone === 'error'
                  ? 'border-red-200'
                  : toast.tone === 'success'
                  ? 'border-emerald-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {toast.tone === 'error' ? (
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    {toast.title}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {toast.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 text-slate-400 hover:text-slate-600 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <HallSystemProvider>
      <WorkspaceShell />
    </HallSystemProvider>
  );
}
