import { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  ShieldAlert,
  CheckCircle2,
  QrCode,
  Sliders,
  PlusCircle,
  FileText,
  Download,
  Calendar,
  Bell,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  CreditCard,
} from 'lucide-react';
import { MobileRoleLayout } from '../components/AppShells';
import { useAuth } from '../context/AuthContext';
import { apiDownload, apiFetch } from '../lib/api';
import { NAMA_BULAN, formatRupiah, formatTanggal, formatWaktu } from '../lib/format';

const CHANNELS = [
  { id: 'QRIS', label: 'QRIS Instan (Semua E-Wallet & M-Banking)' },
  { id: 'VA_BSI', label: 'Virtual Account Bank Syariah Indonesia (BSI)' },
  { id: 'VA_BRI', label: 'Virtual Account BRI' },
  { id: 'VA_MANDIRI', label: 'Virtual Account Mandiri' },
];

export default function WaliPortalPage() {
  const { selectedSantri, refreshProfile } = useAuth();
  const [tab, setTab] = useState('dompet');
  const [dash, setDash] = useState(null);
  const [loading, setLoading] = useState(false);

  // Limit & Card controls
  const [limitInput, setLimitInput] = useState(15000);
  const [savingSetting, setSavingSetting] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Top-up modal (FR-10)
  const [topupModal, setTopupModal] = useState(false);
  const [topupNominal, setTopupNominal] = useState(25000);
  const [topupChannel, setTopupChannel] = useState('QRIS');
  const [creatingOrder, setCreatingOrder] = useState(false);

  // SPP Checkout modal (FR-08)
  const [sppTarget, setSppTarget] = useState(null);
  const [sppChannel, setSppChannel] = useState('QRIS');

  // Active Payment Instruction & Webhook Simulation modal
  const [activeOrder, setActiveOrder] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadChildDashboard = useCallback(async () => {
    if (!selectedSantri) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/wali/santris/${selectedSantri.id}/dashboard`);
      setDash(res);
      setLimitInput(Number(res.wallet_stats?.limit_harian ?? 15000));
    } finally {
      setLoading(false);
    }
  }, [selectedSantri]);

  useEffect(() => {
    setFeedback('');
    loadChildDashboard();
  }, [loadChildDashboard]);

  const handleSaveCardControls = async (newStatus = null) => {
    if (!selectedSantri) return;
    setSavingSetting(true);
    setFeedback('');
    try {
      await apiFetch(`/wali/santris/${selectedSantri.id}/card-settings`, {
        method: 'PUT',
        body: {
          limit_harian: Number(limitInput),
          card_status: newStatus || dash?.santri?.card_status || selectedSantri.card_status,
        },
      });
      await Promise.all([refreshProfile(), loadChildDashboard()]);
      setFeedback('Pengaturan limit harian & status kartu berhasil disimpan.');
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSavingSetting(false);
    }
  };

  const handleCreateTopup = async (e) => {
    e.preventDefault();
    if (!selectedSantri) return;
    setCreatingOrder(true);
    setFeedback('');
    try {
      const res = await apiFetch(`/wali/santris/${selectedSantri.id}/topup`, {
        method: 'POST',
        body: {
          nominal: Number(topupNominal),
          payment_channel: topupChannel,
        },
      });
      setTopupModal(false);
      setActiveOrder(res.order);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleCreateSppOrder = async (e) => {
    e.preventDefault();
    if (!sppTarget) return;
    setCreatingOrder(true);
    try {
      const res = await apiFetch(`/wali/spp/${sppTarget.id}/checkout`, {
        method: 'POST',
        body: { payment_channel: sppChannel },
      });
      setSppTarget(null);
      setActiveOrder(res.order);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleSimulateWebhookSuccess = async () => {
    if (!activeOrder) return;
    setSimulating(true);
    try {
      const res = await apiFetch(`/wali/payment-orders/${activeOrder.external_id}/simulate-pay`, {
        method: 'POST',
      });
      setActiveOrder(null);
      setFeedback(res.message);
      await Promise.all([refreshProfile(), loadChildDashboard()]);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSimulating(false);
    }
  };

  const handleDownloadPdf = async (invoice) => {
    setDownloadingId(invoice.id);
    try {
      await apiDownload(`/spp/${invoice.id}/receipt-pdf`, `${invoice.receipt_number || 'Kuitansi-SPP'}.pdf`);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  if (!selectedSantri) {
    return (
      <MobileRoleLayout title="Portal Wali Santri" subtitle="Monitoring Putra-Putri Anda">
        <div className="rounded-2xl bg-white p-6 text-center border border-sage-100">
          <p className="text-sm text-slate-600">
            Akun Anda belum terhubung dengan data santri. Silakan hubungi Tata Usaha Pesantren.
          </p>
        </div>
      </MobileRoleLayout>
    );
  }

  const santri = dash?.santri || selectedSantri;
  const walletStats = dash?.wallet_stats || {
    saldo: santri.wallet?.saldo ?? 0,
    limit_harian: santri.wallet?.limit_harian ?? 15000,
    spent_today: 0,
    remaining_daily_quota: 15000,
  };
  const isCardActive = santri.card_status === 'active';
  const unpaidSppCount = (dash?.spp_invoices || []).filter((i) => i.status === 'unpaid').length;

  return (
    <MobileRoleLayout
      title="Portal Monitoring Wali Santri"
      subtitle="Pantau kehadiran, tagihan SPP & uang jajan secara real-time"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1.5 border border-sage-100 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('dompet')}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
              tab === 'dompet' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Wallet className="h-4 w-4" />
            <span>Uang Jajan</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('spp')}
            className={`relative flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
              tab === 'spp' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Tagihan SPP</span>
            {unpaidSppCount > 0 && (
              <span className="absolute top-1.5 right-2.5 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('akademik')}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
              tab === 'akademik' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>Akademik</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('notifikasi')}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
              tab === 'notifikasi' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Bell className="h-4 w-4" />
            <span>Info WA/TG</span>
          </button>
        </div>

        {feedback && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            {feedback}
          </div>
        )}

        {loading && !dash && (
          <div className="h-36 rounded-2xl bg-white border border-sage-100 animate-pulse" />
        )}

        {tab === 'dompet' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-5 border border-sage-100 shadow-2xs space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-400">Saldo Uang Jajan Tersedia</div>
                  <div className="text-2xl font-bold text-sage-700 mt-0.5">
                    {formatRupiah(walletStats.saldo)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTopupModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sage-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sage-700 transition"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Top-Up Saldo</span>
                </button>
              </div>

              <div className="rounded-xl bg-sage-50/70 p-3 border border-sage-100 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Belanja Kantin Hari Ini</span>
                  <span className="font-bold text-slate-800">{formatRupiah(walletStats.spent_today)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Sisa Kuota Harian</span>
                  <span className="font-bold text-calm-700">
                    {formatRupiah(walletStats.remaining_daily_quota ?? 0)}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 font-mono">
                  <QrCode className="h-4 w-4 text-calm-600" />
                  <span>{santri.card_uid || '-'}</span>
                </div>
                {isCardActive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Kartu Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700 font-semibold">
                    <ShieldAlert className="h-3.5 w-3.5" /> Diblokir Sementara
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Sliders className="h-4 w-4 text-sage-600" />
                <span>Atur Limit Belanja Harian & Keamanan Kartu</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold"
                />
                <button
                  type="button"
                  disabled={savingSetting}
                  onClick={() => handleSaveCardControls()}
                  className="rounded-xl bg-sage-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sage-700"
                >
                  Simpan Limit
                </button>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">Kartu hilang atau ingin dibekukan sementara?</span>
                <button
                  type="button"
                  disabled={savingSetting}
                  onClick={() => handleSaveCardControls(isCardActive ? 'blocked_parent' : 'active')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    isCardActive
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {isCardActive ? 'Blokir Kartu' : 'Aktifkan Kartu'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <h2 className="text-sm font-bold text-slate-800">
                Rincian Mutasi Uang Jajan & Top-Up (Real-time)
              </h2>
              <div className="divide-y divide-slate-100">
                {(dash?.wallet_ledgers || []).length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Belum ada riwayat mutasi dompet.
                  </div>
                ) : (
                  (dash?.wallet_ledgers || []).map((l) => {
                    const isCredit = l.direction === 'credit';
                    return (
                      <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`mt-0.5 p-1.5 rounded-lg ${
                              isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-slate-800">
                              {l.keterangan || l.category}
                            </div>
                            <div className="text-[11px] text-slate-400">{formatWaktu(l.created_at)}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              isCredit ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {isCredit ? '+' : '-'}
                            {formatRupiah(l.nominal)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Sisa: {formatRupiah(l.saldo_sesudah)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'spp' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl bg-white p-4 border border-sage-100">
              <div className="text-sm font-bold text-slate-800">Tagihan Iuran / SPP Bulanan</div>
              <p className="text-xs text-slate-500 mt-0.5">
                {santri.kelas?.nama || '-'} • Pembayaran online terverifikasi otomatis via QRIS & Virtual Account.
              </p>
            </div>

            {(dash?.spp_invoices || []).length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-xs text-slate-400 border border-sage-100">
                Belum ada tagihan SPP yang diterbitkan.
              </div>
            ) : (
              (dash?.spp_invoices || []).map((inv) => {
                const isPaid = inv.status === 'paid';
                return (
                  <div
                    key={inv.id}
                    className="rounded-2xl bg-white p-5 border border-sage-100 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-800">
                          SPP {NAMA_BULAN[inv.bulan]} {inv.tahun}
                        </div>
                        <div className="text-xs font-mono text-slate-400">{inv.nomor_tagihan}</div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {isPaid ? 'LUNAS' : 'BELUM LUNAS'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <div className="text-xs text-slate-400">Nominal Tagihan</div>
                        <div className="text-lg font-bold text-slate-800">{formatRupiah(inv.nominal)}</div>
                      </div>

                      {isPaid ? (
                        <button
                          type="button"
                          disabled={downloadingId === inv.id}
                          onClick={() => handleDownloadPdf(inv)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-calm-50 border border-calm-200 px-3.5 py-2 text-xs font-semibold text-calm-700 hover:bg-calm-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{downloadingId === inv.id ? 'Mengunduh...' : 'Unduh Kuitansi PDF'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSppTarget(inv)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-sage-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sage-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>Bayar Sekarang</span>
                        </button>
                      )}
                    </div>

                    {isPaid && (
                      <div className="text-[11px] text-slate-400">
                        Metode: {inv.metode_bayar} • No. Kuitansi: {inv.receipt_number}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'akademik' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">
                    Kehadiran Bulan {dash?.attendance_summary?.bulan} {dash?.attendance_summary?.tahun}
                  </div>
                  <div className="text-2xl font-bold text-sage-700">
                    {dash?.attendance_summary?.persentase_hadir ?? 100}% Hadir
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500">
                  Total {dash?.attendance_summary?.total_sesi ?? 0} Sesi
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-xl bg-emerald-50 p-2">
                  <div className="font-bold text-emerald-700">{dash?.attendance_summary?.hadir ?? 0}</div>
                  <div className="text-[10px] text-emerald-600">Hadir</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2">
                  <div className="font-bold text-amber-700">{dash?.attendance_summary?.sakit ?? 0}</div>
                  <div className="text-[10px] text-amber-600">Sakit</div>
                </div>
                <div className="rounded-xl bg-calm-50 p-2">
                  <div className="font-bold text-calm-700">{dash?.attendance_summary?.izin ?? 0}</div>
                  <div className="text-[10px] text-calm-600">Izin</div>
                </div>
                <div className="rounded-xl bg-rose-50 p-2">
                  <div className="font-bold text-rose-700">{dash?.attendance_summary?.alfa ?? 0}</div>
                  <div className="text-[10px] text-rose-600">Alfa</div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <h2 className="text-sm font-bold text-slate-800">
                Jadwal Kegiatan Hari Ini ({dash?.hari_ini || '-'})
              </h2>
              {(dash?.jadwal_hari_ini || []).length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada jadwal khusus yang tercatat hari ini.</p>
              ) : (
                <div className="space-y-2.5">
                  {dash.jadwal_hari_ini.map((j) => (
                    <div key={j.id} className="rounded-xl bg-sage-50/60 p-3 border border-sage-100">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-sage-800">
                          {j.jam_mulai} – {j.jam_selesai} WIB
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-calm-700 border border-sage-100">
                          {j.kategori}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-800 mt-1">{j.mata_pelajaran}</div>
                      <div className="text-xs text-slate-500">
                        {j.ustadz?.name || 'Tim Pengajar'} • {j.ruangan || 'Ruang Kelas'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <h2 className="text-sm font-bold text-slate-800">Catatan Perkembangan dari Ustadz</h2>
              {(dash?.catatan_ustadz || []).length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada catatan perkembangan terbaru.</p>
              ) : (
                <div className="space-y-3">
                  {dash.catatan_ustadz.map((c) => (
                    <div key={c.id} className="rounded-xl border border-slate-100 p-3.5 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="rounded-md bg-calm-50 px-2 py-0.5 font-bold text-calm-700 text-[10px]">
                          {c.kategori}
                        </span>
                        <span className="text-[11px] text-slate-400">{formatTanggal(c.tanggal)}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-800">{c.judul}</div>
                      {c.progres_hafalan && (
                        <div className="text-xs font-semibold text-sage-700">
                          Capaian: {c.progres_hafalan}
                        </div>
                      )}
                      <p className="text-xs text-slate-600 leading-relaxed">{c.isi_catatan}</p>
                      <div className="text-[11px] text-slate-400">Oleh: {c.ustadz?.name || 'Ustadz'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'notifikasi' && (
          <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
            <h2 className="text-sm font-bold text-slate-800">
              Riwayat Pesan Otomatis WhatsApp / Telegram
            </h2>
            {(dash?.notifications || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Belum ada riwayat notifikasi terkirim.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {dash.notifications.map((n) => (
                  <div key={n.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{n.judul}</span>
                      <span className="text-[10px] text-slate-400">{formatWaktu(n.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.pesan}</p>
                    <div className="text-[10px] uppercase tracking-wider text-sage-700 font-semibold">
                      Via {n.channel} ({n.recipient})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Top-Up Saldo Uang Jajan (FR-10: Minimal Rp10.000) */}
      {topupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-800">Top-Up Saldo Uang Jajan</h3>
              <button onClick={() => setTopupModal(false)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTopup} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Pilih Nominal Cepat (Minimal Rp 10.000)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2.5">
                  {[10000, 25000, 50000, 100000].map((nom) => (
                    <button
                      key={nom}
                      type="button"
                      onClick={() => setTopupNominal(nom)}
                      className={`rounded-xl border py-2 text-xs font-bold ${
                        Number(topupNominal) === nom
                          ? 'border-sage-600 bg-sage-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {nom / 1000}rb
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  required
                  min={10000}
                  step={1000}
                  value={topupNominal}
                  onChange={(e) => setTopupNominal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Metode Pembayaran (Payment Gateway)
                </label>
                <select
                  value={topupChannel}
                  onChange={(e) => setTopupChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs bg-white font-medium"
                >
                  {CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingOrder}
                className="w-full rounded-xl bg-sage-600 py-3 text-sm font-bold text-white hover:bg-sage-700"
              >
                {creatingOrder ? 'Membuat Kode Bayar...' : 'Lanjut Pembayaran'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Checkout SPP (FR-08) */}
      {sppTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-800">
                Bayar SPP {NAMA_BULAN[sppTarget.bulan]} {sppTarget.tahun}
              </h3>
              <button onClick={() => setSppTarget(null)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSppOrder} className="mt-4 space-y-4">
              <div className="rounded-xl bg-sage-50 p-3.5 border border-sage-100">
                <div className="text-xs text-slate-500">Total Tagihan</div>
                <div className="text-xl font-bold text-sage-800">{formatRupiah(sppTarget.nominal)}</div>
                <div className="text-xs text-slate-500 mt-0.5">{santri.nama_lengkap}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Pilih Kanal Pembayaran (QRIS / Virtual Account)
                </label>
                <select
                  value={sppChannel}
                  onChange={(e) => setSppChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs bg-white font-medium"
                >
                  {CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingOrder}
                className="w-full rounded-xl bg-sage-600 py-3 text-sm font-bold text-white hover:bg-sage-700"
              >
                {creatingOrder ? 'Memproses...' : 'Buat Kode QRIS / Virtual Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Instruksi QRIS / VA & Simulasi Webhook Otomatis */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-semibold text-sage-700">
                  Payment Gateway — {activeOrder.payment_channel}
                </div>
                <h3 className="text-base font-bold text-slate-800">Menunggu Pembayaran</h3>
              </div>
              <button onClick={() => setActiveOrder(null)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center space-y-2">
              <div className="text-xs text-slate-500">Nominal Pembayaran</div>
              <div className="text-2xl font-bold text-slate-800">
                {formatRupiah(activeOrder.nominal)}
              </div>
              <div className="text-xs text-slate-500 pt-1">
                {activeOrder.payment_channel === 'QRIS' ? 'Kode String QRIS:' : 'Nomor Virtual Account:'}
              </div>
              <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 font-mono text-xs font-bold text-calm-700 break-all">
                {activeOrder.va_or_qr_code}
              </div>
              <div className="text-[11px] text-slate-400">Order ID: {activeOrder.external_id}</div>
            </div>

            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateWebhookSuccess}
              className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              {simulating
                ? 'Mengirim Callback Webhook...'
                : 'Simulasikan Pembayaran Berhasil (Trigger Webhook)'}
            </button>
          </div>
        </div>
      )}
    </MobileRoleLayout>
  );
}
