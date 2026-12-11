import {
  BookingRecord,
  CommunityHall,
  ConflictItem,
  ConflictResult,
  MaintenanceRecord,
} from '../types/hall';

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  const b2 = parseTimeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

export function isDateInRange(
  targetDate: string,
  startDate: string,
  endDate: string
): boolean {
  return targetDate >= startDate && targetDate <= endDate;
}

export function checkAvailabilityConflicts(params: {
  hallId: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  bookings: BookingRecord[];
  maintenance: MaintenanceRecord[];
  excludeBookingId?: string;
}): ConflictResult {
  const {
    hallId,
    eventDate,
    startTime,
    endTime,
    bookings,
    maintenance,
    excludeBookingId,
  } = params;

  const conflicts: ConflictItem[] = [];

  for (const mnt of maintenance) {
    if (
      mnt.hallId === hallId &&
      mnt.status !== 'Cancelled' &&
      mnt.status !== 'Completed' &&
      isDateInRange(eventDate, mnt.startDate, mnt.endDate)
    ) {
      conflicts.push({
        type: 'maintenance',
        id: mnt.id,
        title: mnt.title,
        detail: `Scheduled maintenance (${mnt.startDate} to ${mnt.endDate})`,
      });
    }
  }

  for (const bk of bookings) {
    if (
      bk.id !== excludeBookingId &&
      bk.hallId === hallId &&
      bk.status === 'Approved' &&
      bk.eventDate === eventDate &&
      timesOverlap(startTime, endTime, bk.startTime, bk.endTime)
    ) {
      conflicts.push({
        type: 'booking',
        id: bk.id,
        title: `${bk.referenceCode} — ${bk.eventTitle}`,
        detail: `Confirmed booking from ${bk.startTime} to ${bk.endTime}`,
      });
    }
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

export function calculateBookingTotal(
  hall: CommunityHall,
  startTime: string,
  endTime: string
): number {
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (endMins <= startMins) return 0;
  const hours = (endMins - startMins) / 60;
  const hourlyCost = Math.round(hours * hall.hourlyRate);
  // Full-day bookings (7+ hours) are capped at the hall's daily rate
  return Math.min(hourlyCost, hall.dailyRate);
}

export function validateBookingInput(params: {
  hall: CommunityHall;
  eventDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  eventTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  todayIso: string;
}): string | null {
  const {
    hall,
    eventDate,
    startTime,
    endTime,
    guestCount,
    eventTitle,
    customerName,
    customerEmail,
    customerPhone,
    todayIso,
  } = params;

  if (!eventTitle.trim()) return 'Please provide an event title.';
  if (!customerName.trim()) return 'Please provide a primary contact name.';
  if (!customerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return 'Please provide a valid contact email address.';
  }
  if (!customerPhone.trim() || customerPhone.trim().length < 7) {
    return 'Please provide a valid contact phone number.';
  }
  if (!eventDate) return 'Please select an event date.';
  if (eventDate < todayIso) {
    return 'Event date cannot be in the past.';
  }
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (endMins <= startMins) {
    return 'End time must be later than start time.';
  }
  if (endMins - startMins < 60) {
    return 'Minimum booking duration is 1 hour.';
  }
  const openMins = parseTimeToMinutes(hall.openTime);
  const closeMins = parseTimeToMinutes(hall.closeTime);
  if (startMins < openMins || endMins > closeMins) {
    return `Selected time must fall within hall operating hours (${hall.openTime}–${hall.closeTime}).`;
  }
  if (!Number.isFinite(guestCount) || guestCount < 1) {
    return 'Expected guests must be at least 1.';
  }
  if (guestCount > hall.capacity) {
    return `Guest count (${guestCount}) exceeds ${hall.name} maximum capacity (${hall.capacity}).`;
  }
  return null;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
