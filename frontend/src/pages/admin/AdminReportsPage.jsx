import { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Store,
  Bell,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../../lib/api';
import { NAMA_BULAN, formatRupiah, formatWaktu } from '../../lib/format';

export default function AdminReportsPage() {
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => now.toISOString().slice(0, 10));

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({
        bulan: String(bulan),
        tahun: String(tahun),
        start_date: startDate,
        end_date: endDate,
      });
      const res = await apiFetch(`/admin/reports/overview?${p.toString()}`);
      setReport(res);
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun, startDate, endDate]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const runExport = async (key, endpoint, fallbackName) => {
    setBusyKey(key);
    setError('');
    try {
      await apiDownload(endpoint, fallbackName);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
          Pusat Pelaporan, Settlement Kantin & Ekspor Data
        </h1>
        <p className="text-sm text-slate-500">
          Unduh laporan rekapitulasi SPP, tunggakan, arus kas kantin dalam format Excel/CSV, PDF, dan arsip ZIP kuitansi bulanan.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Bagian 1: Ekspor SPP & Arsip ZIP Kuitansi Bulanan (FR-14) */}
      <div className="rounded-2xl bg-white p-6 border border-sage-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              1. Rekapitulasi Pembayaran SPP, Tunggakan & Arsip Kuitansi
            </h2>
            <p className="text-xs text-slate-500">
              Pilih bulan dan tahun laporan SPP yang ingin dianalisis atau diunduh.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={bulan}
              onChange={(e) => setBulan(Number(e.target.value))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
            >
              {NAMA_BULAN.slice(1).map((nm, idx) => (
                <option key={nm} value={idx + 1}>
                  {nm}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-sage-50/70 p-3.5 border border-sage-100">
            <div className="text-xs text-slate-500">Total SPP Lunas</div>
            <div className="text-lg font-bold text-emerald-700 mt-0.5">
              {formatRupiah(report?.periode_spp?.total_lunas ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500">
              {report?.periode_spp?.count_lunas ?? 0} Kuitansi Terbit
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/60 p-3.5 border border-rose-100">
            <div className="text-xs text-slate-500">Total Tunggakan</div>
            <div className="text-lg font-bold text-rose-600 mt-0.5">
              {formatRupiah(report?.periode_spp?.total_tunggakan ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500">
              {report?.periode_spp?.count_unpaid ?? 0} Santri Menunggak
            </div>
          </div>
          <div className="rounded-xl bg-calm-50/60 p-3.5 border border-calm-100">
            <div className="text-xs text-slate-500">Target Tagihan</div>
            <div className="text-lg font-bold text-calm-700 mt-0.5">
              {formatRupiah(report?.periode_spp?.total_tagihan ?? 0)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={busyKey !== ''}
            onClick={() =>
              runExport(
                'spp-csv',
                `/admin/reports/spp/export-csv?bulan=${bulan}&tahun=${tahun}`,
                `Rekap_SPP_${tahun}_${bulan}.csv`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sage-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{busyKey === 'spp-csv' ? 'Menyiapkan CSV...' : 'Unduh Excel / CSV SPP'}</span>
          </button>

          <button
            type="button"
            disabled={busyKey !== ''}
            onClick={() =>
              runExport(
                'spp-pdf',
                `/admin/reports/spp/export-pdf?bulan=${bulan}&tahun=${tahun}`,
                `Rekap_SPP_${tahun}_${bulan}.pdf`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-calm-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-calm-700 disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            <span>{busyKey === 'spp-pdf' ? 'Menyiapkan PDF...' : 'Unduh Laporan PDF SPP'}</span>
          </button>

          <button
            type="button"
            disabled={busyKey !== ''}
            onClick={() =>
              runExport(
                'spp-zip',
                `/admin/reports/spp/export-zip?bulan=${bulan}&tahun=${tahun}`,
                `Arsip_Kuitansi_SPP_${tahun}_${bulan}.zip`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-sage-300 bg-sage-50 px-4 py-2.5 text-xs font-bold text-sage-800 hover:bg-sage-100 disabled:opacity-50"
          >
            <FolderArchive className="h-4 w-4" />
            <span>
              {busyKey === 'spp-zip' ? 'Membuat ZIP...' : 'Unduh Arsip ZIP Kuitansi Bulanan'}
            </span>
          </button>
        </div>
      </div>

      {/* Bagian 2: Arus Kas Kantin & Rekonsiliasi Pencairan Tenant */}
      <div className="rounded-2xl bg-white p-6 border border-sage-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              2. Laporan Arus Kas Kantin/Koperasi & Settlement Pencairan Dana
            </h2>
            <p className="text-xs text-slate-500">
              Rekonsiliasi transaksi belanja cashless santri per unit usaha kantin & koperasi.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 font-medium"
            />
            <span className="text-slate-400">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 font-medium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(report?.periode_pos?.settlement_per_tenant || []).map((t) => (
            <div
              key={t.tenant_id}
              className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">{t.nama_tenant}</div>
                  <div className="text-xs text-slate-500">
                    Pengelola: {t.pemilik || '-'} • {t.jumlah_transaksi} Transaksi
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-400">Hak Settlement</div>
                <div className="text-base font-bold text-sage-700">
                  {formatRupiah(t.total_settlement)}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busyKey !== ''}
            onClick={() =>
              runExport(
                'pos-csv',
                `/admin/reports/pos/export-csv?start_date=${startDate}&end_date=${endDate}`,
                `Arus_Kas_Kantin_${startDate}_${endDate}.csv`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sage-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{busyKey === 'pos-csv' ? 'Menyiapkan CSV...' : 'Unduh Excel / CSV Arus Kas Kantin'}</span>
          </button>

          <button
            type="button"
            disabled={busyKey !== ''}
            onClick={() =>
              runExport(
                'pos-pdf',
                `/admin/reports/pos/export-pdf?start_date=${startDate}&end_date=${endDate}`,
                `Arus_Kas_Kantin_${startDate}_${endDate}.pdf`
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-calm-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-calm-700 disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            <span>{busyKey === 'pos-pdf' ? 'Menyiapkan PDF...' : 'Unduh PDF Arus Kas Kantin'}</span>
          </button>
        </div>
      </div>

      {/* Bagian 3: Log Pengiriman Notifikasi WhatsApp / Telegram */}
      <div className="rounded-2xl bg-white p-6 border border-sage-100 space-y-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-sage-600" />
          <h2 className="text-base font-bold text-slate-800">
            Log Pengiriman Notifikasi Otomatis (WhatsApp / Telegram)
          </h2>
        </div>
        {loading ? (
          <div className="py-6 text-center text-xs text-slate-400">Memuat log notifikasi...</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {(report?.recent_notifications || []).map((n) => (
              <div key={n.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-800">
                    {n.judul}{' '}
                    <span className="font-normal text-slate-500">
                      → {n.wali?.name} ({n.recipient})
                    </span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{n.pesan}</div>
                </div>
                <div className="text-[11px] text-slate-400 shrink-0">{formatWaktu(n.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
