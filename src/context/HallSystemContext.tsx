import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEMO_BOOKINGS,
  DEMO_HALLS,
  DEMO_MAINTENANCE,
  DEMO_USERS,
  TODAY_ISO,
} from '../data/demoData';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  BookingRecord,
  BookingStatus,
  CommunityHall,
  ConflictResult,
  DataSourceMode,
  FIELD_LIMITS,
  MaintenanceRecord,
  MaintenanceStatus,
  UserRecord,
  UserRole,
} from '../types/hall';
import {
  calculateBookingTotal,
  checkAvailabilityConflicts,
  isDateInRange,
  validateBookingInput,
} from '../utils/bookingLogic';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

export interface NewBookingInput {
  hallId: string;
  eventTitle: string;
  eventType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  organization?: string;
  notes?: string;
}

export interface NewHallInput {
  name: string;
  wing: string;
  capacity: number;
  dailyRate: number;
  hourlyRate: number;
  areaSqFt: number;
  description: string;
  facilities: string[];
  openTime: string;
  closeTime: string;
  imageUrl?: string;
}

export interface NewMaintenanceInput {
  hallId: string;
  title: string;
  category: MaintenanceRecord['category'];
  startDate: string;
  endDate: string;
  assignedTeam: string;
  notes?: string;
}

interface ActionResult {
  ok: boolean;
  message: string;
  booking?: BookingRecord;
}

interface HallSlotProjection {
  bookingId: string;
  hallId: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
}

interface HallSystemContextValue {
  dataMode: DataSourceMode;
  firebaseConfigured: boolean;
  geminiConfigured: boolean;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  isFirebaseAdmin: boolean;
  isSeedingFirestore: boolean;
  firestoreHasHalls: boolean;
  isLoading: boolean;
  loadError: string | null;
  activeRole: UserRole;
  currentUser: UserRecord;
  setActiveRole: (role: UserRole) => void;
  setDataModePreference: (mode: DataSourceMode) => void;
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
  seedFirestoreSampleData: () => Promise<ActionResult>;
  switchDemoCustomer: (uid: string) => void;
  registerCustomerProfile: (input: {
    displayName: string;
    email: string;
    phone: string;
    organization?: string;
  }) => ActionResult;
  halls: CommunityHall[];
  bookings: BookingRecord[];
  calendarBookings: BookingRecord[];
  maintenance: MaintenanceRecord[];
  users: UserRecord[];
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (tone: ToastNotice['tone'], title: string, message: string) => void;
  isHallUnderMaintenanceOnDate: (hallId: string, isoDate: string) => boolean;
  getConflictsForSlot: (params: {
    hallId: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    excludeBookingId?: string;
  }) => ConflictResult;
  submitBookingRequest: (input: NewBookingInput) => Promise<ActionResult>;
  updateBookingStatus: (
    bookingId: string,
    nextStatus: BookingStatus,
    adminNote?: string
  ) => Promise<ActionResult>;
  cancelCustomerBooking: (bookingId: string) => Promise<ActionResult>;
  saveHall: (input: NewHallInput, editingId?: string) => Promise<ActionResult>;
  toggleHallStatus: (hallId: string) => Promise<ActionResult>;
  scheduleMaintenance: (input: NewMaintenanceInput) => Promise<ActionResult>;
  updateMaintenanceStatus: (
    maintenanceId: string,
    nextStatus: MaintenanceStatus
  ) => Promise<ActionResult>;
  toggleUserRole: (uid: string) => Promise<ActionResult>;
  toggleUserStatus: (uid: string) => Promise<ActionResult>;
  resetDemoSession: () => void;
}

const HallSystemContext = createContext<HallSystemContextValue | null>(null);

function tsToIsoDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value.length >= 10) {
    return value.slice(0, 10);
  }
  return TODAY_ISO;
}

export function HallSystemProvider({ children }: { children: React.ReactNode }) {
  const [firebaseConfigured, setFirebaseConfigured] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [dataModePreference, setDataModePreference] = useState<DataSourceMode>('demo');
  const [isSeedingFirestore, setIsSeedingFirestore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Demo state
  const [demoHalls, setDemoHalls] = useState<CommunityHall[]>(DEMO_HALLS);
  const [demoBookings, setDemoBookings] = useState<BookingRecord[]>(DEMO_BOOKINGS);
  const [demoMaintenance, setDemoMaintenance] =
    useState<MaintenanceRecord[]>(DEMO_MAINTENANCE);
  const [demoUsers, setDemoUsers] = useState<UserRecord[]>(DEMO_USERS);

  // Live Firestore state
  const [fsHalls, setFsHalls] = useState<CommunityHall[]>([]);
  const [fsBookings, setFsBookings] = useState<BookingRecord[]>([]);
  const [fsSlots, setFsSlots] = useState<HallSlotProjection[]>([]);
  const [fsMaintenance, setFsMaintenance] = useState<MaintenanceRecord[]>([]);
  const [fsUsers, setFsUsers] = useState<UserRecord[]>([]);

  const [activeRole, setActiveRole] = useState<UserRole>('admin');
  const [activeCustomerUid, setActiveCustomerUid] = useState<string>('demo-cust-01');
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const pushToast = useCallback(
    (tone: ToastNotice['tone'], title: string, message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, tone, title, message }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  // Check backend health & test Firestore connectivity
  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const [healthRes] = await Promise.all([
          fetch('/api/health'),
          testFirestoreConnection(),
        ]);
        if (!healthRes.ok) throw new Error('Unable to reach application server');
        const json = (await healthRes.json()) as {
          firebaseConfigured?: boolean;
          geminiConfigured?: boolean;
        };
        if (!active) return;
        setFirebaseConfigured(Boolean(json.firebaseConfigured));
        setGeminiConfigured(Boolean(json.geminiConfigured));
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Server health verification failed'
        );
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        setIsLoading(false);
        return;
      }

      try {
        const isBootstrapAdmin =
          Boolean(user.emailVerified) &&
          user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

        let adminDocExists = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          adminDocExists = adminSnap.exists();
        } catch {
          adminDocExists = false;
        }

        const adminRole = isBootstrapAdmin || adminDocExists;
        setIsFirebaseAdmin(adminRole);
        setDataModePreference('firebase');
        setActiveRole(adminRole ? 'admin' : 'customer');

        // Ensure user profile & isolated private contact record exist
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const safeName = (user.displayName || user.email || 'Community User').slice(
            0,
            FIELD_LIMITS.NAME_MAX
          );
          await setDoc(userRef, {
            uid: user.uid,
            displayName: safeName,
            role: adminRole ? 'admin' : 'customer',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', user.uid, 'private', 'contact'), {
            email: (user.email || 'unknown@example.com').slice(0, 160),
            phone: (user.phoneNumber || '+1 (555) 000-0000').slice(0, FIELD_LIMITS.PHONE_MAX),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Auth initialization warning:', err);
      } finally {
        setAuthReady(true);
        setIsLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const dataMode: DataSourceMode =
    firebaseConfigured && firebaseUser && dataModePreference === 'firebase'
      ? 'firebase'
      : 'demo';

  // Fetch public/scoped Firestore data when authenticated & in firebase mode
  const refreshFirestoreCatalog = useCallback(async () => {
    if (!authReady || !firebaseUser || dataMode !== 'firebase') return;

    try {
      const hallsQ = isFirebaseAdmin
        ? query(collection(db, 'halls'), limit(50))
        : query(
            collection(db, 'halls'),
            where('status', 'in', ['available', 'maintenance']),
            limit(50)
          );
      const hallsSnap = await getDocs(hallsQ);
      setFsHalls(
        hallsSnap.docs.map((d) => ({
          ...(d.data() as Omit<CommunityHall, 'id' | 'source'>),
          id: d.id,
          source: 'firebase',
        }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'halls');
    }

    try {
      const maintQ = isFirebaseAdmin
        ? query(collection(db, 'maintenance'), limit(50))
        : query(
            collection(db, 'maintenance'),
            where('status', 'in', ['Scheduled', 'In Progress']),
            limit(50)
          );
      const maintSnap = await getDocs(maintQ);
      setFsMaintenance(
        maintSnap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Omit<MaintenanceRecord, 'id' | 'createdAt' | 'source'>),
            id: d.id,
            createdAt: tsToIsoDate(data.createdAt),
            source: 'firebase',
          };
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'maintenance');
    }

    try {
      const slotsQ = query(
        collection(db, 'hallSlots'),
        where('status', 'in', ['Pending', 'Approved']),
        limit(200)
      );
      const slotsSnap = await getDocs(slotsQ);
      setFsSlots(
        slotsSnap.docs.map((d) => d.data() as HallSlotProjection)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'hallSlots');
    }

    if (isFirebaseAdmin) {
      try {
        const usersSnap = await getDocs(query(collection(db, 'users'), limit(50)));
        const loadedUsers: UserRecord[] = await Promise.all(
          usersSnap.docs.map(async (uDoc) => {
            const uData = uDoc.data();
            let email = '';
            let phone = '';
            try {
              const privSnap = await getDoc(
                doc(db, 'users', uDoc.id, 'private', 'contact')
              );
              if (privSnap.exists()) {
                email = String(privSnap.data().email || '');
                phone = String(privSnap.data().phone || '');
              }
            } catch {
              // ignore if contact doc not created yet
            }
            return {
              uid: uDoc.id,
              displayName: String(uData.displayName || 'User'),
              email,
              phone,
              organization: uData.organization ? String(uData.organization) : undefined,
              role: uData.role === 'admin' ? 'admin' : 'customer',
              status: uData.status === 'suspended' ? 'suspended' : 'active',
              createdAt: tsToIsoDate(uData.createdAt),
              source: 'firebase',
            };
          })
        );
        setFsUsers(loadedUsers);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    }
  }, [authReady, firebaseUser, dataMode, isFirebaseAdmin]);

  useEffect(() => {
    refreshFirestoreCatalog();
  }, [refreshFirestoreCatalog]);

  // Live listener for scoped bookings (Admin: all <= 100; Customer: customerId == uid)
  useEffect(() => {
    if (!authReady || !firebaseUser || dataMode !== 'firebase') return;

    const uid = firebaseUser.uid;
    const bookingsQuery = isFirebaseAdmin
      ? query(collection(db, 'bookings'), limit(100))
      : query(
          collection(db, 'bookings'),
          where('customerId', '==', uid),
          limit(50)
        );

    const unsubscribe = onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const list: BookingRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Omit<BookingRecord, 'id' | 'createdAt' | 'updatedAt' | 'source'>),
            id: d.id,
            createdAt: tsToIsoDate(data.createdAt),
            updatedAt: tsToIsoDate(data.updatedAt),
            source: 'firebase',
          };
        });
        setFsBookings(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'bookings');
      }
    );

    return unsubscribe;
  }, [authReady, firebaseUser, dataMode, isFirebaseAdmin]);

  const halls = dataMode === 'firebase' ? fsHalls : demoHalls;
  const bookings = dataMode === 'firebase' ? fsBookings : demoBookings;
  const maintenance = dataMode === 'firebase' ? fsMaintenance : demoMaintenance;
  const users = dataMode === 'firebase' ? fsUsers : demoUsers;

  // Calendar bookings merges PII-free hallSlots so customers see all reserved slots
  const calendarBookings = useMemo(() => {
    if (dataMode === 'demo' || isFirebaseAdmin) return bookings;
    const ownIds = new Set(bookings.map((b) => b.id));
    const hallMap = new Map(halls.map((h) => [h.id, h.name]));
    const slotPlaceholders: BookingRecord[] = fsSlots
      .filter((s) => !ownIds.has(s.bookingId))
      .map((s) => ({
        id: s.bookingId,
        referenceCode: 'RESERVED',
        hallId: s.hallId,
        hallName: hallMap.get(s.hallId) || 'Community Hall',
        customerId: 'protected',
        customerName: 'Reserved',
        customerEmail: '',
        customerPhone: '',
        eventTitle:
          s.status === 'Approved' ? 'Confirmed Reservation' : 'Pending Hold',
        eventType: 'Scheduled Event',
        eventDate: s.eventDate,
        startTime: s.startTime,
        endTime: s.endTime,
        guestCount: 0,
        totalAmount: 0,
        status: s.status,
        createdAt: s.eventDate,
        updatedAt: s.eventDate,
        source: 'firebase',
      }));
    return [...bookings, ...slotPlaceholders];
  }, [dataMode, isFirebaseAdmin, bookings, fsSlots, halls]);

  const currentUser = useMemo<UserRecord>(() => {
    if (dataMode === 'firebase' && firebaseUser) {
      const matched = fsUsers.find((u) => u.uid === firebaseUser.uid);
      if (matched) return matched;
      return {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || firebaseUser.email || 'Signed-in User',
        email: firebaseUser.email || '',
        phone: firebaseUser.phoneNumber || '+1 (555) 000-0000',
        role: isFirebaseAdmin ? 'admin' : 'customer',
        status: 'active',
        createdAt: TODAY_ISO,
        source: 'firebase',
      };
    }

    if (activeRole === 'admin') {
      return demoUsers.find((u) => u.role === 'admin') ?? demoUsers[0];
    }
    return (
      demoUsers.find((u) => u.uid === activeCustomerUid) ??
      demoUsers.find((u) => u.role === 'customer') ??
      demoUsers[0]
    );
  }, [
    dataMode,
    firebaseUser,
    fsUsers,
    isFirebaseAdmin,
    activeRole,
    demoUsers,
    activeCustomerUid,
  ]);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setDataModePreference('firebase');
      pushToast(
        'success',
        'Signed in with Google',
        'Connected to live Cloud Firestore database.'
      );
    } catch (err) {
      pushToast(
        'error',
        'Google Sign-In failed',
        err instanceof Error ? err.message : 'Unable to complete sign-in.'
      );
    }
  };

  const signOutFirebase = async () => {
    await signOut(auth);
    setFsBookings([]);
    setFsUsers([]);
    setDataModePreference('demo');
    pushToast('info', 'Signed out', 'Switched back to Demo Preview mode.');
  };

  const seedFirestoreSampleData = async (): Promise<ActionResult> => {
    if (!firebaseUser || !isFirebaseAdmin) {
      const msg = 'Admin Google sign-in is required to seed Firestore venues.';
      pushToast('error', 'Admin access required', msg);
      return { ok: false, message: msg };
    }

    setIsSeedingFirestore(true);
    try {
      const batch = writeBatch(db);
      for (const hall of DEMO_HALLS) {
        const hallRef = doc(db, 'halls', hall.id);
        batch.set(hallRef, {
          id: hall.id,
          name: hall.name.slice(0, FIELD_LIMITS.HALL_NAME_MAX),
          wing: hall.wing.slice(0, 90),
          capacity: Math.round(hall.capacity),
          dailyRate: hall.dailyRate,
          hourlyRate: hall.hourlyRate,
          areaSqFt: Math.round(hall.areaSqFt),
          description: hall.description.slice(0, 800),
          facilities: hall.facilities.slice(0, 12),
          imageUrl: hall.imageUrl.slice(0, 300),
          status: hall.status,
          openTime: hall.openTime,
          closeTime: hall.closeTime,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const mnt of DEMO_MAINTENANCE.slice(0, 3)) {
        const mntRef = doc(db, 'maintenance', mnt.id);
        batch.set(mntRef, {
          id: mnt.id,
          hallId: mnt.hallId,
          hallName: mnt.hallName,
          title: mnt.title.slice(0, 120),
          category: mnt.category,
          startDate: mnt.startDate,
          endDate: mnt.endDate,
          assignedTeam: mnt.assignedTeam.slice(0, 80),
          ...(mnt.notes ? { notes: mnt.notes.slice(0, 600) } : {}),
          status: mnt.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await refreshFirestoreCatalog();
      pushToast(
        'success',
        'Sample venues saved to Firestore',
        'Initialized 5 community halls and 3 maintenance records in Cloud Firestore.'
      );
      return { ok: true, message: 'Sample halls seeded to Firestore.' };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'halls');
    } finally {
      setIsSeedingFirestore(false);
    }
  };

  const isHallUnderMaintenanceOnDate = (hallId: string, isoDate: string): boolean => {
    const hall = halls.find((h) => h.id === hallId);
    if (hall?.status === 'maintenance' && isoDate === TODAY_ISO) return true;
    return maintenance.some(
      (m) =>
        m.hallId === hallId &&
        m.status !== 'Cancelled' &&
        m.status !== 'Completed' &&
        isDateInRange(isoDate, m.startDate, m.endDate)
    );
  };

  const getConflictsForSlot = (params: {
    hallId: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    excludeBookingId?: string;
  }): ConflictResult => {
    return checkAvailabilityConflicts({
      ...params,
      bookings: calendarBookings,
      maintenance,
    });
  };

  const submitBookingRequest = async (
    input: NewBookingInput
  ): Promise<ActionResult> => {
    const hall = halls.find((h) => h.id === input.hallId);
    if (!hall) {
      return { ok: false, message: 'Selected community hall was not found.' };
    }
    if (hall.status === 'retired') {
      return { ok: false, message: `${hall.name} is currently retired from bookings.` };
    }

    const validationError = validateBookingInput({
      hall,
      eventDate: input.eventDate,
      startTime: input.startTime,
      endTime: input.endTime,
      guestCount: input.guestCount,
      eventTitle: input.eventTitle,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      todayIso: TODAY_ISO,
    });
    if (validationError) {
      pushToast('error', 'Booking validation error', validationError);
      return { ok: false, message: validationError };
    }

    const conflictCheck = getConflictsForSlot({
      hallId: hall.id,
      eventDate: input.eventDate,
      startTime: input.startTime,
      endTime: input.endTime,
    });

    if (conflictCheck.hasConflict) {
      const summary = conflictCheck.conflicts.map((c) => c.detail).join('; ');
      const msg = `Selected date/time conflicts with: ${summary}`;
      pushToast('error', 'Schedule conflict detected', msg);
      return { ok: false, message: msg };
    }

    const totalAmount = calculateBookingTotal(hall, input.startTime, input.endTime);
    const bookingId = `bk-${Date.now()}`;
    const refCode = `CHB-2026-${String(Date.now()).slice(-4)}`;

    const sanitizedOrg = input.organization?.trim().slice(0, 120);
    const sanitizedNotes = input.notes?.trim().slice(0, FIELD_LIMITS.NOTES_MAX);

    if (dataMode === 'firebase') {
      if (!firebaseUser) {
        const msg = 'Please sign in with Google before submitting a persisted booking.';
        pushToast('error', 'Sign-in required', msg);
        return { ok: false, message: msg };
      }

      try {
        const batch = writeBatch(db);
        const bookingRef = doc(db, 'bookings', bookingId);
        const slotRef = doc(db, 'hallSlots', bookingId);

        batch.set(bookingRef, {
          id: bookingId,
          referenceCode: refCode,
          hallId: hall.id,
          hallName: hall.name.slice(0, FIELD_LIMITS.HALL_NAME_MAX),
          customerId: firebaseUser.uid,
          customerName: input.customerName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
          customerEmail: input.customerEmail.trim().slice(0, 160),
          customerPhone: input.customerPhone.trim().slice(0, FIELD_LIMITS.PHONE_MAX),
          ...(sanitizedOrg ? { organization: sanitizedOrg } : {}),
          eventTitle: input.eventTitle.trim().slice(0, FIELD_LIMITS.EVENT_TITLE_MAX),
          eventType: input.eventType.slice(0, 60),
          eventDate: input.eventDate,
          startTime: input.startTime,
          endTime: input.endTime,
          guestCount: Math.round(input.guestCount),
          totalAmount,
          status: 'Pending',
          ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(slotRef, {
          bookingId,
          hallId: hall.id,
          eventDate: input.eventDate,
          startTime: input.startTime,
          endTime: input.endTime,
          status: 'Pending',
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        await refreshFirestoreCatalog();

        const created: BookingRecord = {
          id: bookingId,
          referenceCode: refCode,
          hallId: hall.id,
          hallName: hall.name,
          customerId: firebaseUser.uid,
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim(),
          customerPhone: input.customerPhone.trim(),
          organization: sanitizedOrg,
          eventTitle: input.eventTitle.trim(),
          eventType: input.eventType,
          eventDate: input.eventDate,
          startTime: input.startTime,
          endTime: input.endTime,
          guestCount: Math.round(input.guestCount),
          totalAmount,
          status: 'Pending',
          notes: sanitizedNotes,
          createdAt: TODAY_ISO,
          updatedAt: TODAY_ISO,
          source: 'firebase',
        };

        pushToast(
          'success',
          `Request ${refCode} saved to Cloud Firestore`,
          `Pending admin review for ${hall.name}.`
        );
        return { ok: true, message: `Saved booking ${refCode}.`, booking: created };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `bookings/${bookingId}`);
      }
    }

    const demoBooking: BookingRecord = {
      id: bookingId,
      referenceCode: refCode,
      hallId: hall.id,
      hallName: hall.name,
      customerId: currentUser.uid,
      customerName: input.customerName.trim(),
      customerEmail: input.customerEmail.trim(),
      customerPhone: input.customerPhone.trim(),
      organization: sanitizedOrg,
      eventTitle: input.eventTitle.trim(),
      eventType: input.eventType,
      eventDate: input.eventDate,
      startTime: input.startTime,
      endTime: input.endTime,
      guestCount: Math.round(input.guestCount),
      totalAmount,
      status: 'Pending',
      notes: sanitizedNotes,
      createdAt: TODAY_ISO,
      updatedAt: TODAY_ISO,
      source: 'demo',
    };

    setDemoBookings((prev) => [demoBooking, ...prev]);
    pushToast(
      'success',
      `Request ${refCode} created (Demo Session)`,
      `Sign in with Google to save bookings to Cloud Firestore.`
    );
    return {
      ok: true,
      message: `Booking request ${refCode} created in Demo Session.`,
      booking: demoBooking,
    };
  };

  const updateBookingStatus = async (
    bookingId: string,
    nextStatus: BookingStatus,
    adminNote?: string
  ): Promise<ActionResult> => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) {
      return { ok: false, message: 'Booking record not found.' };
    }

    if (nextStatus === 'Approved') {
      const conflictCheck = getConflictsForSlot({
        hallId: target.hallId,
        eventDate: target.eventDate,
        startTime: target.startTime,
        endTime: target.endTime,
        excludeBookingId: target.id,
      });

      if (conflictCheck.hasConflict) {
        const first = conflictCheck.conflicts[0];
        const msg = `Cannot approve ${target.referenceCode}: overlaps with ${first.title} (${first.detail}).`;
        pushToast('error', 'Approval blocked by conflict', msg);
        return { ok: false, message: msg };
      }
    }

    const sanitizedNote = adminNote?.trim().slice(0, FIELD_LIMITS.NOTES_MAX);

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        const msg = 'Admin authentication required to modify booking status.';
        pushToast('error', 'Unauthorized', msg);
        return { ok: false, message: msg };
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'bookings', bookingId), {
          status: nextStatus,
          ...(sanitizedNote ? { adminNote: sanitizedNote } : {}),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'hallSlots', bookingId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await refreshFirestoreCatalog();
        pushToast(
          'success',
          `Booking ${nextStatus}`,
          `${target.referenceCode} updated in Cloud Firestore.`
        );
        return { ok: true, message: `Booking ${target.referenceCode} marked ${nextStatus}.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    }

    setDemoBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: nextStatus,
              adminNote: sanitizedNote || b.adminNote,
              updatedAt: TODAY_ISO,
            }
          : b
      )
    );
    pushToast(
      'success',
      `Booking ${nextStatus} (Demo Session)`,
      `${target.referenceCode} marked as ${nextStatus}.`
    );
    return { ok: true, message: `Booking ${target.referenceCode} marked as ${nextStatus}.` };
  };

  const cancelCustomerBooking = async (bookingId: string): Promise<ActionResult> => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) {
      return { ok: false, message: 'Booking not found.' };
    }
    if (target.status !== 'Pending') {
      const msg = 'Only pending booking requests can be cancelled directly.';
      pushToast('error', 'Cancellation unavailable', msg);
      return { ok: false, message: msg };
    }

    if (dataMode === 'firebase') {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'bookings', bookingId), {
          status: 'Cancelled',
          adminNote: 'Cancelled by customer prior to approval.',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'hallSlots', bookingId), {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await refreshFirestoreCatalog();
        pushToast(
          'info',
          'Booking request cancelled',
          `${target.referenceCode} cancelled in Cloud Firestore.`
        );
        return { ok: true, message: `${target.referenceCode} cancelled.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    }

    setDemoBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'Cancelled',
              adminNote: 'Cancelled by customer prior to approval.',
              updatedAt: TODAY_ISO,
            }
          : b
      )
    );
    pushToast(
      'info',
      'Booking request cancelled (Demo Session)',
      `${target.referenceCode} has been cancelled.`
    );
    return { ok: true, message: `${target.referenceCode} cancelled.` };
  };

  const saveHall = async (
    input: NewHallInput,
    editingId?: string
  ): Promise<ActionResult> => {
    if (!input.name.trim() || !input.wing.trim()) {
      return { ok: false, message: 'Hall name and wing/location are required.' };
    }
    if (input.capacity < 1 || input.dailyRate < 1 || input.hourlyRate < 1) {
      return { ok: false, message: 'Capacity and rates must be positive numbers.' };
    }

    const payload = {
      name: input.name.trim().slice(0, FIELD_LIMITS.HALL_NAME_MAX),
      wing: input.wing.trim().slice(0, 90),
      capacity: Math.round(input.capacity),
      dailyRate: Number(input.dailyRate),
      hourlyRate: Number(input.hourlyRate),
      areaSqFt: Math.round(input.areaSqFt || 1500),
      description: input.description.trim().slice(0, 800),
      facilities: (input.facilities.length ? input.facilities : ['Wi-Fi', 'Climate Control'])
        .slice(0, 12)
        .map((f) => f.slice(0, 80)),
      imageUrl: (input.imageUrl || DEMO_HALLS[0].imageUrl).slice(0, 300),
      openTime: input.openTime || '08:00',
      closeTime: input.closeTime || '22:00',
    };

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      const hallId = editingId || `hall-${Date.now()}`;
      try {
        if (editingId) {
          await updateDoc(doc(db, 'halls', hallId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'halls', hallId), {
            id: hallId,
            ...payload,
            status: 'available',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await refreshFirestoreCatalog();
        pushToast(
          'success',
          editingId ? 'Hall updated in Firestore' : 'Hall added to Firestore',
          `${payload.name} saved.`
        );
        return { ok: true, message: `${payload.name} saved.` };
      } catch (err) {
        handleFirestoreError(
          err,
          editingId ? OperationType.UPDATE : OperationType.CREATE,
          `halls/${hallId}`
        );
      }
    }

    if (editingId) {
      setDemoHalls((prev) =>
        prev.map((h) => (h.id === editingId ? { ...h, ...payload } : h))
      );
      pushToast('success', 'Hall updated (Demo Session)', `${payload.name} saved.`);
      return { ok: true, message: `${payload.name} updated.` };
    }

    const created: CommunityHall = {
      id: `hall-${Date.now()}`,
      ...payload,
      status: 'available',
      source: 'demo',
    };
    setDemoHalls((prev) => [...prev, created]);
    pushToast('success', 'Community hall added (Demo Session)', `${created.name} added.`);
    return { ok: true, message: `${created.name} added.` };
  };

  const toggleHallStatus = async (hallId: string): Promise<ActionResult> => {
    const hall = halls.find((h) => h.id === hallId);
    if (!hall) return { ok: false, message: 'Hall not found.' };
    const nextStatus = hall.status === 'available' ? 'maintenance' : 'available';

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      try {
        await updateDoc(doc(db, 'halls', hallId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await refreshFirestoreCatalog();
        pushToast(
          'info',
          'Hall status updated in Firestore',
          `${hall.name} is now ${nextStatus === 'available' ? 'Available' : 'Under Maintenance'}.`
        );
        return { ok: true, message: `Hall status updated to ${nextStatus}.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `halls/${hallId}`);
      }
    }

    setDemoHalls((prev) =>
      prev.map((h) => (h.id === hallId ? { ...h, status: nextStatus } : h))
    );
    pushToast(
      'info',
      'Hall status updated (Demo Session)',
      `${hall.name} is now ${nextStatus === 'available' ? 'Available' : 'Under Maintenance'}.`
    );
    return { ok: true, message: `Hall status updated to ${nextStatus}.` };
  };

  const scheduleMaintenance = async (
    input: NewMaintenanceInput
  ): Promise<ActionResult> => {
    const hall = halls.find((h) => h.id === input.hallId);
    if (!hall) return { ok: false, message: 'Hall not found.' };
    if (!input.title.trim()) {
      return { ok: false, message: 'Maintenance title is required.' };
    }
    if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
      return { ok: false, message: 'End date must be on or after start date.' };
    }

    const overlappingApproved = calendarBookings.filter(
      (b) =>
        b.hallId === hall.id &&
        b.status === 'Approved' &&
        isDateInRange(b.eventDate, input.startDate, input.endDate)
    );

    if (overlappingApproved.length > 0) {
      const refs = overlappingApproved.map((b) => b.referenceCode).join(', ');
      const msg = `Cannot schedule maintenance: ${hall.name} already has approved bookings (${refs}) in this date range.`;
      pushToast('error', 'Maintenance date conflict', msg);
      return { ok: false, message: msg };
    }

    const isActiveToday = isDateInRange(TODAY_ISO, input.startDate, input.endDate);
    const nextStatus: MaintenanceStatus = isActiveToday ? 'In Progress' : 'Scheduled';
    const maintId = `mnt-${Date.now()}`;
    const sanitizedNotes = input.notes?.trim().slice(0, FIELD_LIMITS.NOTES_MAX);

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      try {
        await setDoc(doc(db, 'maintenance', maintId), {
          id: maintId,
          hallId: hall.id,
          hallName: hall.name.slice(0, FIELD_LIMITS.HALL_NAME_MAX),
          title: input.title.trim().slice(0, 120),
          category: input.category,
          startDate: input.startDate,
          endDate: input.endDate,
          assignedTeam: (input.assignedTeam.trim() || 'Facilities Team').slice(0, 80),
          ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
          status: nextStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isActiveToday) {
          await updateDoc(doc(db, 'halls', hall.id), {
            status: 'maintenance',
            updatedAt: serverTimestamp(),
          });
        }
        await refreshFirestoreCatalog();
        pushToast(
          'success',
          'Maintenance saved to Firestore',
          `${hall.name} marked unavailable from ${input.startDate} to ${input.endDate}.`
        );
        return { ok: true, message: 'Maintenance scheduled.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `maintenance/${maintId}`);
      }
    }

    const created: MaintenanceRecord = {
      id: maintId,
      hallId: hall.id,
      hallName: hall.name,
      title: input.title.trim(),
      category: input.category,
      startDate: input.startDate,
      endDate: input.endDate,
      assignedTeam: input.assignedTeam.trim() || 'Facilities Team',
      notes: sanitizedNotes,
      status: nextStatus,
      createdAt: TODAY_ISO,
      source: 'demo',
    };

    setDemoMaintenance((prev) => [created, ...prev]);
    if (isActiveToday) {
      setDemoHalls((prev) =>
        prev.map((h) => (h.id === hall.id ? { ...h, status: 'maintenance' } : h))
      );
    }

    pushToast(
      'success',
      'Maintenance scheduled (Demo Session)',
      `${hall.name} marked unavailable from ${input.startDate} to ${input.endDate}.`
    );
    return { ok: true, message: 'Maintenance block scheduled.' };
  };

  const updateMaintenanceStatus = async (
    maintenanceId: string,
    nextStatus: MaintenanceStatus
  ): Promise<ActionResult> => {
    const item = maintenance.find((m) => m.id === maintenanceId);
    if (!item) return { ok: false, message: 'Maintenance record not found.' };

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      try {
        await updateDoc(doc(db, 'maintenance', maintenanceId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await refreshFirestoreCatalog();
        pushToast(
          'info',
          `Maintenance ${nextStatus}`,
          `${item.title} updated in Cloud Firestore.`
        );
        return { ok: true, message: `Maintenance updated to ${nextStatus}.` };
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `maintenance/${maintenanceId}`
        );
      }
    }

    const updatedList = demoMaintenance.map((m) =>
      m.id === maintenanceId ? { ...m, status: nextStatus } : m
    );
    setDemoMaintenance(updatedList);

    const stillActiveToday = updatedList.some(
      (m) =>
        m.hallId === item.hallId &&
        m.status !== 'Completed' &&
        m.status !== 'Cancelled' &&
        isDateInRange(TODAY_ISO, m.startDate, m.endDate)
    );

    if (
      !stillActiveToday &&
      (nextStatus === 'Completed' || nextStatus === 'Cancelled')
    ) {
      setDemoHalls((prev) =>
        prev.map((h) =>
          h.id === item.hallId && h.status === 'maintenance'
            ? { ...h, status: 'available' }
            : h
        )
      );
    }

    pushToast(
      'info',
      `Maintenance ${nextStatus} (Demo Session)`,
      `${item.title} updated to ${nextStatus}.`
    );
    return { ok: true, message: `Maintenance updated to ${nextStatus}.` };
  };

  const toggleUserRole = async (uid: string): Promise<ActionResult> => {
    const target = users.find((u) => u.uid === uid);
    if (!target) return { ok: false, message: 'User not found.' };
    const nextRole: UserRole = target.role === 'admin' ? 'customer' : 'admin';

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid), {
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
        if (nextRole === 'admin') {
          batch.set(doc(db, 'admins', uid), {
            uid,
            email: target.email || 'admin@civiccenter.org',
            grantedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.delete(doc(db, 'admins', uid));
        }
        await batch.commit();
        await refreshFirestoreCatalog();
        pushToast(
          'info',
          'User role updated in Firestore',
          `${target.displayName} is now ${nextRole}.`
        );
        return { ok: true, message: 'User role updated.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    }

    setDemoUsers((prev) =>
      prev.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u))
    );
    pushToast(
      'info',
      'User role updated (Demo Session)',
      `${target.displayName} is now assigned the ${nextRole} role.`
    );
    return { ok: true, message: 'User role updated.' };
  };

  const toggleUserStatus = async (uid: string): Promise<ActionResult> => {
    const target = users.find((u) => u.uid === uid);
    if (!target) return { ok: false, message: 'User not found.' };
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';

    if (dataMode === 'firebase') {
      if (!firebaseUser || !isFirebaseAdmin) {
        return { ok: false, message: 'Admin privileges required.' };
      }
      try {
        await updateDoc(doc(db, 'users', uid), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await refreshFirestoreCatalog();
        pushToast(
          'info',
          'User status updated in Firestore',
          `${target.displayName} is now ${nextStatus}.`
        );
        return { ok: true, message: 'Account status updated.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    }

    setDemoUsers((prev) =>
      prev.map((u) => (u.uid === uid ? { ...u, status: nextStatus } : u))
    );
    pushToast(
      'info',
      'Account status updated (Demo Session)',
      `${target.displayName} is now ${nextStatus}.`
    );
    return { ok: true, message: 'Account status updated.' };
  };

  const switchDemoCustomer = (uid: string) => {
    setActiveCustomerUid(uid);
  };

  const registerCustomerProfile = (input: {
    displayName: string;
    email: string;
    phone: string;
    organization?: string;
  }): ActionResult => {
    if (!input.displayName.trim() || !input.email.trim()) {
      return { ok: false, message: 'Name and email are required.' };
    }
    const existing = demoUsers.find(
      (u) => u.email.toLowerCase() === input.email.trim().toLowerCase()
    );
    if (existing) {
      setActiveCustomerUid(existing.uid);
      setActiveRole('customer');
      pushToast(
        'info',
        'Signed in to existing profile',
        `Welcome back, ${existing.displayName}.`
      );
      return { ok: true, message: 'Signed in to existing profile.' };
    }

    const newUser: UserRecord = {
      uid: `demo-cust-${Date.now()}`,
      displayName: input.displayName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim() || '+1 (555) 019-2000',
      organization: input.organization?.trim() || undefined,
      role: 'customer',
      status: 'active',
      createdAt: TODAY_ISO,
      source: 'demo',
    };
    setDemoUsers((prev) => [...prev, newUser]);
    setActiveCustomerUid(newUser.uid);
    setActiveRole('customer');
    pushToast(
      'success',
      'Customer account registered (Demo Session)',
      `Signed in as ${newUser.displayName}.`
    );
    return { ok: true, message: 'Account created in Demo Session.' };
  };

  const resetDemoSession = () => {
    setDemoHalls(DEMO_HALLS);
    setDemoBookings(DEMO_BOOKINGS);
    setDemoMaintenance(DEMO_MAINTENANCE);
    setDemoUsers(DEMO_USERS);
    pushToast(
      'info',
      'Demo dataset reset',
      'Restored initial sample halls, bookings, and maintenance records.'
    );
  };

  return (
    <HallSystemContext.Provider
      value={{
        dataMode,
        firebaseConfigured,
        geminiConfigured,
        authReady,
        firebaseUser,
        isFirebaseAdmin,
        isSeedingFirestore,
        firestoreHasHalls: fsHalls.length > 0,
        isLoading,
        loadError,
        activeRole,
        currentUser,
        setActiveRole,
        setDataModePreference,
        signInWithGoogle,
        signOutFirebase,
        seedFirestoreSampleData,
        switchDemoCustomer,
        registerCustomerProfile,
        halls,
        bookings,
        calendarBookings,
        maintenance,
        users,
        toasts,
        dismissToast,
        pushToast,
        isHallUnderMaintenanceOnDate,
        getConflictsForSlot,
        submitBookingRequest,
        updateBookingStatus,
        cancelCustomerBooking,
        saveHall,
        toggleHallStatus,
        scheduleMaintenance,
        updateMaintenanceStatus,
        toggleUserRole,
        toggleUserStatus,
        resetDemoSession,
      }}
    >
      {children}
    </HallSystemContext.Provider>
  );
}

export function useHallSystem() {
  const ctx = useContext(HallSystemContext);
  if (!ctx) {
    throw new Error('useHallSystem must be used inside HallSystemProvider');
  }
  return ctx;
}
