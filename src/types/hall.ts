export type UserRole = 'admin' | 'customer';

export type HallStatus = 'available' | 'maintenance' | 'retired';

export type BookingStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export type MaintenanceStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';

export type DataSourceMode = 'demo' | 'firebase';

export interface UserRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  organization?: string;
  role: UserRole;
  status: 'active' | 'suspended';
  createdAt: string;
  source: DataSourceMode;
}

export interface CommunityHall {
  id: string;
  name: string;
  wing: string;
  capacity: number;
  dailyRate: number;
  hourlyRate: number;
  areaSqFt: number;
  description: string;
  facilities: string[];
  imageUrl: string;
  status: HallStatus;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
  source: DataSourceMode;
}

export interface BookingRecord {
  id: string;
  referenceCode: string;
  hallId: string;
  hallName: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  organization?: string;
  eventTitle: string;
  eventType: string;
  eventDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  guestCount: number;
  totalAmount: number;
  status: BookingStatus;
  notes?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  source: DataSourceMode;
}

export interface MaintenanceRecord {
  id: string;
  hallId: string;
  hallName: string;
  title: string;
  category: 'HVAC & Mechanical' | 'Electrical & Lighting' | 'Deep Cleaning' | 'AV Calibration' | 'Structural';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  assignedTeam: string;
  notes?: string;
  status: MaintenanceStatus;
  createdAt: string;
  source: DataSourceMode;
}

export interface ConflictItem {
  type: 'booking' | 'maintenance';
  id: string;
  title: string;
  detail: string;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflicts: ConflictItem[];
}

export const FIELD_LIMITS = {
  HALL_NAME_MAX: 90,
  EVENT_TITLE_MAX: 120,
  NOTES_MAX: 600,
  PHONE_MAX: 24,
  NAME_MAX: 80,
} as const;
