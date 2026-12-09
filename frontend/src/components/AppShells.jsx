import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Store,
  CalendarDays,
  CreditCard,
  FileBarChart2,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../lib/format';
import ConfirmModal from './ConfirmModal';

const ADMIN_NAV = [
  { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/admin/santri', label: 'Data Santri & Kartu', icon: Users },
  { to: '/admin/akademik-master', label: 'Kelas & Asrama', icon: BookOpen },
  { to: '/admin/jadwal', label: 'Jadwal Kegiatan', icon: CalendarDays },
  { to: '/admin/keuangan', label: 'Tagihan SPP & Dompet', icon: CreditCard },
  { to: '/admin/laporan', label: 'Laporan & Ekspor', icon: FileBarChart2 },
  { to: '/admin/pengguna', label: 'Pengguna & Kantin', icon: Store },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setLogoutModal(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[#F6F9F7]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-sage-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-sage-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800 leading-none">SIM-Santri</div>
              <div className="text-[11px] text-sage-700 font-medium mt-0.5">Panel Tata Usaha</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-sage-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-sage-50 hover:text-sage-800'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sage-100">
          <div className="rounded-xl bg-sage-50/70 p-3 mb-2">
            <div className="text-sm font-semibold text-slate-800 truncate">{user?.name}</div>
            <div className="text-xs text-slate-500 truncate">{user?.phone || user?.email}</div>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModal(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-100 transition"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-white/90 backdrop-blur-xs border-b border-sage-100 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500">
              {ROLE_LABELS[user?.role] || 'Administrator'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-sage-700 bg-sage-50 px-3 py-1.5 rounded-full border border-sage-200">
            <UserCheck className="h-3.5 w-3.5" />
            <span>Sesi Aktif</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ConfirmModal
        open={logoutModal}
        variant="primary"
        title="Konfirmasi Keluar"
        description="Apakah Anda yakin ingin keluar dari sesi SIM-Santri? Anda perlu masuk kembali untuk mengelola data pesantren."
        confirmLabel="Ya, Keluar Sekarang"
        loading={loggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutModal(false)}
      />
    </div>
  );
}

export function MobileRoleLayout({ title, subtitle, children }) {
  const { user, logout, waliSantris, selectedSantri, selectChild } = useAuth();
  const navigate = useNavigate();
  const [logoutModal, setLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setLogoutModal(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F6F9F7] pb-10">
      <header className="bg-sage-600 text-white pt-5 pb-6 px-4 shadow-sm">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-sage-100">
                {ROLE_LABELS[user?.role]} • {user?.name}
              </div>
              <h1 className="text-lg font-bold tracking-tight mt-0.5">{title}</h1>
              {subtitle && <p className="text-xs text-sage-100 mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={() => setLogoutModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold text-white transition"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>

          {user?.role === 'wali_santri' && waliSantris.length > 0 && (
            <div className="mt-4">
              <div className="text-[11px] uppercase tracking-wider text-sage-100 mb-1.5 font-medium">
                Pilih Profil Anak ({waliSantris.length} Santri Terhubung)
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {waliSantris.map((s) => {
                  const active = selectedSantri?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => selectChild(s.id)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-left transition border ${
                        active
                          ? 'bg-white text-sage-800 border-white shadow-sm font-semibold'
                          : 'bg-sage-700/60 text-sage-50 border-sage-500/50 hover:bg-sage-700'
                      }`}
                    >
                      <div className="text-xs leading-tight">{s.nama_lengkap}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-calm-600' : 'text-sage-200'
                        }`}
                      >
                        NIS {s.nis} • {s.kelas?.nama || 'Tanpa Kelas'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 -mt-3">{children}</main>

      <ConfirmModal
        open={logoutModal}
        variant="primary"
        title="Konfirmasi Keluar"
        description="Apakah Anda yakin ingin keluar dari aplikasi SIM-Santri?"
        confirmLabel="Ya, Keluar"
        loading={loggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutModal(false)}
      />
    </div>
  );
}
