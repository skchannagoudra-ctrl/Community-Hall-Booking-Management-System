import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import {
  formatCurrency,
  parseTimeToMinutes,
  timesOverlap,
} from '../../utils/bookingLogic';

export function AdminReportsView() {
  const { halls, bookings, maintenance, getConflictsForSlot, pushToast } =
    useHallSystem();

  const [selectedHallId, setSelectedHallId] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (selectedHallId !== 'all' && b.hallId !== selectedHallId) return false;
      if (dateFrom && b.eventDate < dateFrom) return false;
      if (dateTo && b.eventDate > dateTo) return false;
      return true;
    });
  }, [bookings, selectedHallId, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const approved = filteredBookings.filter((b) => b.status === 'Approved');
    const pending = filteredBookings.filter((b) => b.status === 'Pending');
    const rejectedOrCancelled = filteredBookings.filter(
      (b) => b.status === 'Rejected' || b.status === 'Cancelled'
    );

    const confirmedRevenue = approved.reduce((s, b) => s + b.totalAmount, 0);
    const totalHours = approved.reduce((s, b) => {
      const mins =
        parseTimeToMinutes(b.endTime) - parseTimeToMinutes(b.startTime);
      return s + Math.max(0, mins / 60);
    }, 0);
    const avgGuests = approved.length
      ? Math.round(
          approved.reduce((s, b) => s + b.guestCount, 0) / approved.length
        )
      : 0;
    const decided = approved.length + rejectedOrCancelled.length;
    const approvalRate = decided ? Math.round((approved.length / decided) * 100) : 0;

    return {
      totalCount: filteredBookings.length,
      approvedCount: approved.length,
      pendingCount: pending.length,
      confirmedRevenue,
      totalHours: totalHours.toFixed(1),
      avgGuests,
      approvalRate,
    };
  }, [filteredBookings]);

  const perHallStats = useMemo(() => {
    const targetHalls =
      selectedHallId === 'all'
        ? halls
        : halls.filter((h) => h.id === selectedHallId);

    return targetHalls.map((hall) => {
      const hallBookings = filteredBookings.filter((b) => b.hallId === hall.id);
      const approved = hallBookings.filter((b) => b.status === 'Approved');
      const revenue = approved.reduce((s, b) => s + b.totalAmount, 0);
      const hours = approved.reduce((s, b) => {
        return (
          s +
          Math.max(
            0,
            (parseTimeToMinutes(b.endTime) - parseTimeToMinutes(b.startTime)) /
              60
          )
        );
      }, 0);
      const maintCount = maintenance.filter(
        (m) => m.hallId === hall.id && m.status !== 'Cancelled'
      ).length;
      const avgCapUse = approved.length
        ? Math.round(
            (approved.reduce((s, b) => s + b.guestCount, 0) /
              approved.length /
              hall.capacity) *
              100
          )
        : 0;

      return {
        hall,
        totalRequests: hallBookings.length,
        confirmedCount: approved.length,
        hours: hours.toFixed(1),
        revenue,
        maintCount,
        avgCapUse,
      };
    });
  }, [halls, filteredBookings, maintenance, selectedHallId]);

  const scheduleDiagnostics = useMemo(() => {
    const pendingList = filteredBookings.filter((b) => b.status === 'Pending');
    const items: Array<{ id: string; title: string; detail: string }> = [];

    for (let i = 0; i < pendingList.length; i++) {
      const a = pendingList[i];
      const hardConflict = getConflictsForSlot({
        hallId: a.hallId,
        eventDate: a.eventDate,
        startTime: a.startTime,
        endTime: a.endTime,
        excludeBookingId: a.id,
      });
      if (hardConflict.hasConflict) {
        items.push({
          id: `hard-${a.id}`,
          title: `${a.referenceCode} conflicts with confirmed/maintenance slot`,
          detail: `${a.hallName} on ${a.eventDate} (${a.startTime}–${a.endTime}): ${hardConflict.conflicts[0].detail}`,
        });
      }

      for (let j = i + 1; j < pendingList.length; j++) {
        const b = pendingList[j];
        if (
          a.hallId === b.hallId &&
          a.eventDate === b.eventDate &&
          timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)
        ) {
          items.push({
            id: `pending-${a.id}-${b.id}`,
            title: `Competing Pending Requests: ${a.referenceCode} & ${b.referenceCode}`,
            detail: `Both request ${a.hallName} on ${a.eventDate} (${a.startTime}–${a.endTime} vs ${b.startTime}–${b.endTime}). Approving one will block the other.`,
          });
        }
      }
    }

    return items;
  }, [filteredBookings, getConflictsForSlot]);

  const handleExportCsv = async () => {
    if (filteredBookings.length === 0) {
      pushToast(
        'info',
        'No rows to export',
        'Adjust filters to include booking records.'
      );
      return;
    }
    setIsExporting(true);
    try {
      const res = await fetch('/api/reports/csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: filteredBookings.map((b) => ({
            referenceCode: b.referenceCode,
            hallName: b.hallName,
            eventTitle: b.eventTitle,
            eventType: b.eventType,
            customerName: b.customerName,
            eventDate: b.eventDate,
            timeSlot: `${b.startTime}-${b.endTime}`,
            guestCount: b.guestCount,
            totalAmount: b.totalAmount,
            status: b.status,
          })),
        }),
      });
      if (!res.ok) throw new Error('Failed to generate CSV report');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'community-hall-bookings-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast(
        'success',
        'CSV Report Downloaded',
        `Exported ${filteredBookings.length} booking records.`
      );
    } catch (err) {
      pushToast(
        'error',
        'CSV export failed',
        err instanceof Error ? err.message : 'Unable to export CSV'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Community Hall
            </label>
            <select
              value={selectedHallId}
              onChange={(e) => setSelectedHallId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Community Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          {(selectedHallId !== 'all' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSelectedHallId('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={isExporting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>{isExporting ? 'Exporting...' : 'Export CSV Report'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Confirmed Revenue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(summary.confirmedRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {summary.approvedCount} approved bookings
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Approval Rate</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.approvalRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.pendingCount} requests still pending
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Booked Venue Hours</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.totalHours} hrs
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Total requests in period: {summary.totalCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Avg. Event Attendance</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.avgGuests} guests
          </p>
          <p className="mt-1 text-xs text-slate-500">Confirmed events average</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-blue-600" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">
            Hall Utilization & Revenue Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Community Hall</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Requests</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Confirmed</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Hours</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Avg Cap. Fill</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Maint. Blocks</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {perHallStats.map((row) => (
                <tr key={row.hall.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {row.hall.name}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.totalRequests}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.confirmedCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.hours}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.avgCapUse}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.maintCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(row.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Schedule Conflict & Overlap Audit
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Live check across pending booking requests, confirmed events, and active maintenance windows.
          </p>
        </div>

        {scheduleDiagnostics.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              No competing or conflicting booking requests detected in the selected filter window.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {scheduleDiagnostics.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 flex items-start gap-2.5"
              >
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-amber-950">
                    {item.title}
                  </p>
                  <p className="text-xs text-amber-900 mt-0.5">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
