import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, BookOpen, Home, Wallet, Store, Trash2, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatRupiah } from '../../lib/format';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/admin/summary')
      .then((res) => setStats(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-28 rounded-2xl bg-white border border-sage-100 animate-pulse" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Total Santri Aktif',
      value: stats?.total_santri ?? 0,
      sub: `${stats?.santri_putra ?? 0} Putra • ${stats?.santri_putri ?? 0} Putri`,
      icon: Users,
      color: 'bg-sage-100 text-sage-700',
    },
    {
      label: 'Total Saldo Dompet Santri',
      value: formatRupiah(stats?.total_saldo_wallet ?? 0),
      sub: 'Dana mengendap cashless',
      icon: Wallet,
      color: 'bg-calm-100 text-calm-700',
    },
    {
      label: 'Kelas & Program Aktif',
      value: stats?.total_kelas ?? 0,
      sub: 'Kitab, Tahfidz & Sekolah Formal',
      icon: BookOpen,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Kamar / Asrama',
      value: stats?.total_kamar ?? 0,
      sub: `Kapasitas total ${stats?.total_kapasitas_kamar ?? 0} santri`,
      icon: Home,
      color: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Unit Kantin & Koperasi',
      value: stats?.total_kantin ?? 0,
      sub: `${stats?.total_wali ?? 0} Akun Wali • ${stats?.total_ustadz ?? 0} Ustadz`,
      icon: Store,
      color: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Arsip Soft Delete',
      value: stats?.total_trashed_santri ?? 0,
      sub: 'Data santri dinonaktifkan (riwayat aman)',
      icon: Trash2,
      color: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Ringkasan Pesantren</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Pantau data master santri, asrama, dompet digital, dan akun pengguna secara real-time.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl bg-white p-5 border border-sage-100 shadow-2xs flex items-start justify-between gap-4"
            >
              <div>
                <div className="text-xs font-medium text-slate-500">{c.label}</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">{c.value}</div>
                <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
              </div>
              <div className={`p-3 rounded-xl ${c.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Daftar Santri Terbaru</h2>
            <p className="text-xs text-slate-500">Data santri beserta kelas, asrama, dan saldo dompet</p>
          </div>
          <Link
            to="/admin/santri"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-700 hover:text-sage-800"
          >
            <span>Kelola Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                <th className="py-2.5 pr-4">NIS & Nama</th>
                <th className="py-2.5 px-4">Kelas / Kamar</th>
                <th className="py-2.5 px-4">Wali Terhubung</th>
                <th className="py-2.5 pl-4 text-right">Saldo Dompet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(stats?.recent_santris || []).map((s) => (
                <tr key={s.id} className="hover:bg-sage-50/40">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-800">{s.nama_lengkap}</div>
                    <div className="text-xs text-slate-500">NIS: {s.nis} • Kartu: {s.card_uid || '-'}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-slate-700">{s.kelas?.nama || '-'}</div>
                    <div className="text-xs text-slate-500">
                      {s.kamar ? `${s.kamar.nama_asrama} (${s.kamar.nomor_kamar})` : '-'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {(s.walis || []).map((w) => (
                        <span
                          key={w.id}
                          className="inline-flex items-center rounded-lg bg-calm-50 px-2 py-0.5 text-xs font-medium text-calm-700"
                        >
                          {w.name}
                        </span>
                      ))}
                      {(!s.walis || s.walis.length === 0) && (
                        <span className="text-xs text-slate-400">Belum ditautkan</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pl-4 text-right font-semibold text-sage-700">
                    {formatRupiah(s.wallet?.saldo ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
