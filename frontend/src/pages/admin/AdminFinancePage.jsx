import { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  Download,
  CheckCircle2,
  Banknote,
  Wallet,
  X,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../../lib/api';
import { NAMA_BULAN, formatRupiah } from '../../lib/format';

export default function AdminFinancePage() {
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState('');
  const [sppData, setSppData] = useState({ summary: {}, data: [] });
  const [santris, setSantris] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [generating, setGenerating] = useState(false);

  // Cash Top-up TU Modal
  const [topupModal, setTopupModal] = useState(false);
  const [topupSantriId, setTopupSantriId] = useState('');
  const [topupNominal, setTopupNominal] = useState(50000);
  const [topupKet, setTopupKet] = useState('');
  const [savingTopup, setSavingTopup] = useState(false);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ bulan: String(bulan), tahun: String(tahun) });
      if (statusFilter) p.set('status', statusFilter);
      const [sppRes, santriRes] = await Promise.all([
        apiFetch(`/admin/finance/spp?${p.toString()}`),
        apiFetch('/admin/santris'),
      ]);
      setSppData(sppRes);
      const sList = santriRes.data || [];
      setSantris(sList);
      if (sList.length > 0 && !topupSantriId) {
        setTopupSantriId(String(sList[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [bulan, tahun, statusFilter, topupSantriId]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleGenerateMonthly = async () => {
    setGenerating(true);
    setFeedback('');
    try {
      const res = await apiFetch('/admin/finance/spp/generate', {
        method: 'POST',
        body: { bulan: Number(bulan), tahun: Number(tahun) },
      });
      setFeedback(res.message);
      loadFinance();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handlePayCash = async (inv) => {
    setFeedback('');
    try {
      const res = await apiFetch(`/admin/finance/spp/${inv.id}/pay-cash`, { method: 'POST' });
      setFeedback(res.message);
      loadFinance();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleDownloadReceipt = async (inv) => {
    try {
      await apiDownload(`/spp/${inv.id}/receipt-pdf`, `${inv.receipt_number || inv.nomor_tagihan}.pdf`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleCashTopup = async (e) => {
    e.preventDefault();
    if (!topupSantriId) return;
    setSavingTopup(true);
    setFeedback('');
    try {
      const res = await apiFetch(`/admin/finance/wallets/${topupSantriId}/topup-cash`, {
        method: 'POST',
        body: {
          nominal: Number(topupNominal),
          keterangan: topupKet || undefined,
        },
      });
      setTopupModal(false);
      setTopupKet('');
      setFeedback(res.message);
      loadFinance();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSavingTopup(false);
    }
  };

  const sum = sppData.summary || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
            Manajemen Tagihan SPP & Loket Keuangan TU
          </h1>
          <p className="text-sm text-slate-500">
            Tagihan SPP otomatis tanggal 1, rekonsiliasi pelunasan QRIS/VA, serta layanan loket tunai TU.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTopupModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-calm-200 bg-calm-50 px-3.5 py-2.5 text-xs font-bold text-calm-700 hover:bg-calm-100"
          >
            <Wallet className="h-4 w-4" />
            <span>Top-Up Tunai Dompet</span>
          </button>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateMonthly}
            className="inline-flex items-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sage-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            <span>Generate Tagihan {NAMA_BULAN[bulan]}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-sage-100">
          <div className="text-xs text-slate-500">Total Tagihan Periode Ini</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">
            {formatRupiah(sum.total_tagihan ?? 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {(sum.jumlah_lunas ?? 0) + (sum.jumlah_belum_lunas ?? 0)} Tagihan Santri
          </div>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-sage-100">
          <div className="text-xs text-emerald-700 font-medium">SPP Terbayar (Lunas)</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {formatRupiah(sum.total_lunas ?? 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">{sum.jumlah_lunas ?? 0} Santri Lunas</div>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-sage-100">
          <div className="text-xs text-rose-600 font-medium">Sisa Tunggakan SPP</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {formatRupiah(sum.total_tunggakan ?? 0)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {sum.jumlah_belum_lunas ?? 0} Santri Belum Lunas
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-sage-100">
        <select
          value={bulan}
          onChange={(e) => setBulan(Number(e.target.value))}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white font-medium"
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
          className="w-28 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">Semua Status</option>
          <option value="unpaid">Belum Lunas (Tunggakan)</option>
          <option value="paid">Sudah Lunas</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">No. Tagihan</th>
                <th className="py-3 px-4">Santri & Kelas</th>
                <th className="py-3 px-4 text-right">Nominal</th>
                <th className="py-3 px-4">Status & Metode</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Memuat data tagihan SPP...
                  </td>
                </tr>
              ) : (sppData.data || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Belum ada tagihan SPP untuk periode ini. Klik "Generate Tagihan" di kanan atas.
                  </td>
                </tr>
              ) : (
                (sppData.data || []).map((inv) => {
                  const isPaid = inv.status === 'paid';
                  return (
                    <tr key={inv.id} className="hover:bg-sage-50/30">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-700">
                          {inv.nomor_tagihan}
                        </div>
                        <div className="text-xs text-slate-400">
                          {NAMA_BULAN[inv.bulan]} {inv.tahun}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{inv.santri?.nama_lengkap}</div>
                        <div className="text-xs text-slate-500">
                          NIS {inv.santri?.nis} • {inv.kelas?.nama}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-800">
                        {formatRupiah(inv.nominal)}
                      </td>
                      <td className="py-3.5 px-4">
                        {isPaid ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> LUNAS
                            </span>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {inv.metode_bayar} • {inv.receipt_number}
                            </div>
                          </div>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                            BELUM LUNAS
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isPaid ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(inv)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-calm-50 px-3 py-1.5 text-xs font-semibold text-calm-700 hover:bg-calm-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Kuitansi PDF</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePayCash(inv)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-sage-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sage-700"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            <span>Terima Tunai TU</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {topupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-800">
                Top-Up Tunai Dompet Santri (Loket TU)
              </h3>
              <button onClick={() => setTopupModal(false)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCashTopup} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Santri *</label>
                <select
                  required
                  value={topupSantriId}
                  onChange={(e) => setTopupSantriId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                >
                  {santris.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_lengkap} (Saldo: {formatRupiah(s.wallet?.saldo ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nominal Top-Up (Minimal Rp 10.000) *
                </label>
                <input
                  type="number"
                  required
                  min={10000}
                  step={1000}
                  value={topupNominal}
                  onChange={(e) => setTopupNominal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Catatan Kuitansi / Penyetor
                </label>
                <input
                  value={topupKet}
                  onChange={(e) => setTopupKet(e.target.value)}
                  placeholder="Contoh: Titipan tunai kunjungan orang tua"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTopupModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTopup}
                  className="rounded-xl bg-sage-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sage-700"
                >
                  {savingTopup ? 'Memproses...' : 'Tambah Saldo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
