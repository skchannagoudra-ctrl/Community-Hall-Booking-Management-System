import { Search, Shield, UserCheck, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useHallSystem } from '../../context/HallSystemContext';
import { UserRole } from '../../types/hall';
import { formatShortDate } from '../../utils/bookingLogic';

export function AdminUsersView() {
  const { users, bookings, currentUser, toggleUserRole, toggleUserStatus } =
    useHallSystem();

  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.organization || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const bookingCountForUser = (uid: string) =>
    bookings.filter((b) => b.customerId === uid).length;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['all', 'admin', 'customer'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRoleFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all' ? 'All Accounts' : tab === 'admin' ? 'Admins' : 'Customers'}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, organization..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No user accounts match your filter
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User & Organization</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Bookings</th>
                  <th className="py-3 px-4 whitespace-nowrap">Joined</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === currentUser.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-medium text-slate-900">{u.displayName}</p>
                        <p className="text-xs text-slate-500">
                          {u.organization || 'Individual Member'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                        <div>{u.email}</div>
                        <div className="text-slate-500 tabular-nums">{u.phone}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium border ${
                            u.role === 'admin'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <Shield className="h-3 w-3" aria-hidden="true" />
                          <span>{u.role === 'admin' ? 'Admin' : 'Customer'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-700 tabular-nums">
                        {bookingCountForUser(u.uid)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium border ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-red-50 text-red-800 border-red-200'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <UserCheck className="h-3 w-3" />
                          ) : (
                            <UserX className="h-3 w-3" />
                          )}
                          <span>{u.status === 'active' ? 'Active' : 'Suspended'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => toggleUserRole(u.uid)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {u.role === 'admin' ? 'Make Customer' : 'Make Admin'}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => toggleUserStatus(u.uid)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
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
    </div>
  );
}
