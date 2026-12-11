import { CheckCircle2, Plus, Wrench, X, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NewMaintenanceInput, useHallSystem } from '../../context/HallSystemContext';
import { TODAY_ISO } from '../../data/demoData';
import { MaintenanceRecord } from '../../types/hall';
import { formatShortDate } from '../../utils/bookingLogic';
import { StatusLabel } from '../StatusLabel';

interface AdminMaintenanceViewProps {
  preselectedDate?: string;
  preselectedHallId?: string;
}

export function AdminMaintenanceView({
  preselectedDate,
  preselectedHallId,
}: AdminMaintenanceViewProps) {
  const { halls, maintenance, scheduleMaintenance, updateMaintenanceStatus } =
    useHallSystem();

  const [statusFilter, setStatusFilter] = useState<
    'All' | MaintenanceRecord['status']
  >('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState<NewMaintenanceInput>({
    hallId: preselectedHallId || halls[0]?.id || '',
    title: '',
    category: 'HVAC & Mechanical',
    startDate: preselectedDate || TODAY_ISO,
    endDate: preselectedDate || TODAY_ISO,
    assignedTeam: 'Civic Facilities Team',
    notes: '',
  });

  const filteredMaintenance = useMemo(() => {
    return maintenance
      .filter((m) => statusFilter === 'All' || m.status === statusFilter)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [maintenance, statusFilter]);

  const openScheduleModal = () => {
    setForm({
      hallId: preselectedHallId || halls[0]?.id || '',
      title: '',
      category: 'HVAC & Mechanical',
      startDate: preselectedDate || TODAY_ISO,
      endDate: preselectedDate || TODAY_ISO,
      assignedTeam: 'Civic Facilities Team',
      notes: '',
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await scheduleMaintenance(form);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', 'In Progress', 'Scheduled', 'Completed', 'Cancelled'] as const).map(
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

        <button
          type="button"
          onClick={openScheduleModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule Maintenance</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredMaintenance.length === 0 ? (
          <div className="p-10 text-center">
            <Wrench className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">
              No maintenance records in this category
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Schedule a maintenance window to automatically block conflicting hall bookings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Community Hall</th>
                  <th className="py-3 px-4">Work Order & Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Closure Dates</th>
                  <th className="py-3 px-4">Assigned Team</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredMaintenance.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-medium text-slate-900 text-xs min-w-[170px]">
                      {m.hallName}
                    </td>
                    <td className="py-3.5 px-4 align-top min-w-[230px]">
                      <p className="text-sm font-medium text-slate-900">{m.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.category}
                        {m.notes ? ` · ${m.notes}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatShortDate(m.startDate)} – {formatShortDate(m.endDate)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                      {m.assignedTeam}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <StatusLabel status={m.status} />
                    </td>
                    <td className="py-3.5 px-4 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(m.status === 'Scheduled' || m.status === 'In Progress') && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateMaintenanceStatus(m.id, 'Completed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Complete</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => updateMaintenanceStatus(m.id, 'Cancelled')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-100 whitespace-nowrap"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Cancel</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maint-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 id="maint-modal-title" className="text-base font-semibold text-slate-900">
                Schedule Hall Maintenance
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Community Hall
                </label>
                <select
                  value={form.hallId}
                  onChange={(e) => setForm({ ...form, hallId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Maintenance Work Order Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Main Stage Electrical Inspection"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as MaintenanceRecord['category'],
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="HVAC & Mechanical">HVAC & Mechanical</option>
                    <option value="Electrical & Lighting">Electrical & Lighting</option>
                    <option value="Deep Cleaning">Deep Cleaning</option>
                    <option value="AV Calibration">AV Calibration</option>
                    <option value="Structural">Structural</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Team / Vendor
                  </label>
                  <input
                    type="text"
                    required
                    value={form.assignedTeam}
                    onChange={(e) =>
                      setForm({ ...form, assignedTeam: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) =>
                      setForm({ ...form, startDate: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Scope & Safety Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Hall will be locked from new bookings during this period..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Confirm Schedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
