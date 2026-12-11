import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MinusCircle,
  Wrench,
  XCircle,
} from 'lucide-react';
import { BookingStatus, HallStatus, MaintenanceStatus } from '../types/hall';

interface StatusLabelProps {
  status: BookingStatus | HallStatus | MaintenanceStatus;
}

export function StatusLabel({ status }: StatusLabelProps) {
  switch (status) {
    case 'Approved':
    case 'available':
    case 'Completed': {
      const label = status === 'available' ? 'Available' : status;
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-200 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }
    case 'Pending':
    case 'Scheduled':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 border border-amber-200 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'maintenance':
    case 'In Progress': {
      const label = status === 'maintenance' ? 'Under Maintenance' : status;
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 border border-amber-200 whitespace-nowrap shrink-0">
          <Wrench className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 border border-red-200 whitespace-nowrap shrink-0">
          <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Cancelled':
    case 'retired': {
      const label = status === 'retired' ? 'Retired' : status;
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200 whitespace-nowrap shrink-0">
          <MinusCircle className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200 whitespace-nowrap shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
}
