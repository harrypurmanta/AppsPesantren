import { useState, useEffect, useCallback } from 'react';
import {
  QrCode,
  Search,
  CheckCircle2,
  ShieldAlert,
  Receipt,
  Lock,
  X,
  Delete,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { MobileRoleLayout } from '../components/AppShells';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatWaktu } from '../lib/format';

const QUICK_ITEMS = [
  { label: 'Nasi + Lauk Kantin', nominal: 10000 },
  { label: 'Roti Bakar + Susu', nominal: 7000 },
  { label: 'Snack & Air Mineral', nominal: 5000 },
  { label: 'Alat Tulis Koperasi', nominal: 6000 },
];

export default function KasirPortalPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('pos');

  // Card Lookup & Quick Pick
  const [uid, setUid] = useState('');
  const [quickSantris, setQuickSantris] = useState([]);
  const [cardData, setCardData] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [loadingLookup, setLoadingLookup] = useState(false);

  // Cart / Transaction input
  const [namaItem, setNamaItem] = useState('');
  const [nominal, setNominal] = useState('');

  // 4-Digit PIN Modal
  const [pinModal, setPinModal] = useState(false);
  const [pin, setPin] = useState('');
  const [processing, setProcessing] = useState(false);
  const [posError, setPosError] = useState('');
  const [receipt, setReceipt] = useState(null);

  // Daily Recap
  const [recapDate, setRecapDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recap, setRecap] = useState({ total_transaksi: 0, total_penjualan: 0, transactions: [] });

  useEffect(() => {
    apiFetch('/kasir/quick-santris')
      .then((res) => setQuickSantris(res.data || []))
      .catch(() => {});
  }, []);

  const loadRecap = useCallback(() => {
    apiFetch(`/kasir/daily-recap?tanggal=${recapDate}`)
      .then((res) => setRecap(res))
      .catch(() => {});
  }, [recapDate]);

  useEffect(() => {
    loadRecap();
  }, [loadRecap]);

  const lookupByUid = async (targetUid) => {
    const clean = (targetUid ?? uid).trim();
    if (!clean) return;
    setLoadingLookup(true);
    setLookupError('');
    setPosError('');
    setReceipt(null);
    try {
      const res = await apiFetch(`/kasir/lookup-card?card_uid=${encodeURIComponent(clean)}`);
      setCardData(res);
      setUid(clean);
    } catch (err) {
      setCardData(null);
      setLookupError(err.message);
    } finally {
      setLoadingLookup(false);
    }
  };

  const applyQuickItem = (item) => {
    setNamaItem(item.label);
    setNominal(String(item.nominal));
  };

  const openPinPad = (e) => {
    e.preventDefault();
    setPosError('');
    if (!cardData?.santri) {
      setPosError('Silakan pindai kartu QR/RFID santri terlebih dahulu.');
      return;
    }
    if (cardData.santri.card_status !== 'active') {
      setPosError('Kartu santri sedang diblokir sementara oleh Wali Santri.');
      return;
    }
    if (!nominal || Number(nominal) < 500) {
      setPosError('Masukkan nominal belanja minimal Rp 500.');
      return;
    }
    setPin('');
    setPinModal(true);
  };

  const pressDigit = (d) => {
    if (pin.length < 4) setPin((p) => p + d);
  };

  const handleCheckout = async () => {
    if (pin.length !== 4 || !cardData?.santri) return;
    setProcessing(true);
    setPosError('');
    try {
      const idemKey = `${cardData.santri.card_uid}-${Date.now()}`;
      const res = await apiFetch('/kasir/checkout', {
        method: 'POST',
        body: {
          card_uid: cardData.santri.card_uid,
          nominal: Number(nominal),
          pin,
          nama_item: namaItem.trim() || 'Belanja Kantin/Koperasi',
          idempotency_key: idemKey,
        },
      });
      setPinModal(false);
      setReceipt(res.transaction);
      setCardData(null);
      setUid('');
      setNamaItem('');
      setNominal('');
      loadRecap();
    } catch (err) {
      setPosError(err.message);
      setPin('');
      // refresh card status in case 5x PIN blocked card
      lookupByUid(cardData.santri.card_uid);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <MobileRoleLayout
      title="POS Kasir Kantin & Koperasi"
      subtitle={user?.kantin_tenant?.nama_tenant || 'Terminal Transaksi Cashless Santri'}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 border border-sage-100 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'pos' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>Kasir Transaksi</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('recap')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'recap' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>Rekap Harian ({recap.total_transaksi})</span>
          </button>
        </div>

        {tab === 'pos' ? (
          <div className="space-y-4">
            {receipt && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span>Pembayaran Cashless Berhasil!</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="text-xs font-semibold text-emerald-700 underline"
                  >
                    Tutup
                  </button>
                </div>
                <div className="text-xs text-slate-700 space-y-1 bg-white/80 rounded-xl p-3 border border-emerald-100">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Kode Struk</span>
                    <span className="font-mono font-semibold">{receipt.kode_transaksi}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Santri</span>
                    <span className="font-semibold">{receipt.santri?.nama_lengkap}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Item</span>
                    <span className="font-medium">{receipt.nama_item}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Nominal Terpotong</span>
                    <span className="font-bold text-rose-600">-{formatRupiah(receipt.nominal)}</span>
                  </div>
                  <div className="flex justify-between border-t border-emerald-100 pt-1">
                    <span className="text-slate-500">Sisa Saldo Dompet</span>
                    <span className="font-bold text-sage-700">{formatRupiah(receipt.saldo_sesudah)}</span>
                  </div>
                </div>
                <p className="text-[11px] text-emerald-700">
                  Notifikasi rincian belanja telah dikirim otomatis ke WhatsApp/Dasbor Wali Santri.
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <QrCode className="h-4 w-4 text-sage-600" />
                <span>1. Pindai Kartu QR / RFID Santri</span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupByUid(uid);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  placeholder="Tempel kartu RFID atau ketik SNT-100001..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-sage-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingLookup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sage-700"
                >
                  <Search className="h-4 w-4" />
                  <span>Cek</span>
                </button>
              </form>

              {quickSantris.length > 0 && (
                <div>
                  <div className="text-[11px] text-slate-400 mb-1.5">
                     Simulasi Tap Kartu Cepat (Klik santri):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quickSantris.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => lookupByUid(s.card_uid)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
                          cardData?.santri?.id === s.id
                            ? 'border-sage-600 bg-sage-600 text-white font-semibold'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-sage-50'
                        }`}
                      >
                        <UserCheck className="h-3 w-3" />
                        <span>{s.nama_lengkap.split(' ')[0]}</span>
                        <span className="font-mono text-[10px] opacity-80">({s.card_uid})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {lookupError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {lookupError}
                </div>
              )}

              {cardData?.santri && (
                <div className="rounded-xl bg-sage-50/80 border border-sage-200 p-4 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-slate-800">{cardData.santri.nama_lengkap}</div>
                      <div className="text-xs text-slate-500">
                        NIS {cardData.santri.nis} • {cardData.santri.kelas?.nama || '-'}
                      </div>
                    </div>
                    {cardData.santri.card_status === 'active' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Kartu Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        <ShieldAlert className="h-3.5 w-3.5" /> Diblokir
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sage-200/70 text-xs">
                    <div>
                      <span className="text-slate-500 block">Saldo Dompet</span>
                      <span className="font-bold text-sage-800">
                        {formatRupiah(cardData.santri.wallet?.saldo ?? 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Terpakai Hari Ini</span>
                      <span className="font-semibold text-slate-700">
                        {formatRupiah(cardData.spent_today ?? 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Sisa Kuota Harian</span>
                      <span className="font-bold text-calm-700">
                        {formatRupiah(cardData.sisa_limit_hari_ini ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={openPinPad}
              className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Sparkles className="h-4 w-4 text-calm-600" />
                <span>2. Input Nominal & Rincian Belanja</span>
              </div>

              {posError && !pinModal && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {posError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {QUICK_ITEMS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => applyQuickItem(item)}
                    className="text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sage-50 hover:border-sage-300 p-2.5 transition"
                  >
                    <div className="text-xs font-semibold text-slate-800">{item.label}</div>
                    <div className="text-xs font-bold text-sage-700">{formatRupiah(item.nominal)}</div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Item / Keterangan Belanja *
                </label>
                <input
                  required
                  value={namaItem}
                  onChange={(e) => setNamaItem(e.target.value)}
                  placeholder="Contoh: Nasi Soto + Es Teh"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nominal Belanja (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  step={500}
                  value={nominal}
                  onChange={(e) => setNominal(e.target.value)}
                  placeholder="10000"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-lg font-bold text-slate-800"
                />
              </div>

              <button
                type="submit"
                disabled={!cardData?.santri}
                className="w-full rounded-xl bg-sage-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-sage-700 disabled:opacity-40 transition"
              >
                Lanjut Verifikasi 4-Digit PIN Santri
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-5 border border-sage-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Tanggal Rekap</span>
                <input
                  type="date"
                  value={recapDate}
                  onChange={(e) => setRecapDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="rounded-xl bg-sage-50 p-3">
                  <div className="text-xs text-slate-500">Total Penjualan</div>
                  <div className="text-lg font-bold text-sage-800 mt-0.5">
                    {formatRupiah(recap.total_penjualan)}
                  </div>
                </div>
                <div className="rounded-xl bg-calm-50 p-3">
                  <div className="text-xs text-slate-500">Jumlah Transaksi</div>
                  <div className="text-lg font-bold text-calm-700 mt-0.5">
                    {recap.total_transaksi} Struk
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 border border-sage-100 divide-y divide-slate-100">
              {recap.transactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada transaksi kantin pada tanggal ini.
                </div>
              ) : (
                recap.transactions.map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-800">{t.nama_item}</div>
                      <div className="text-xs text-slate-500">
                        {t.santri?.nama_lengkap} • {formatWaktu(t.created_at)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-sage-700">{formatRupiah(t.nominal)}</div>
                      <div className="text-[10px] font-mono text-slate-400">{t.kode_transaksi}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {pinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-sage-600" />
                <h3 className="text-base font-bold text-slate-800">Masukkan 4-Digit PIN Santri</h3>
              </div>
              <button onClick={() => setPinModal(false)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 text-center">
              <div className="text-xs text-slate-500">{cardData?.santri?.nama_lengkap}</div>
              <div className="text-xl font-bold text-sage-700 mt-0.5">{formatRupiah(nominal)}</div>
              <div className="text-xs text-slate-500">{namaItem}</div>
              <div className="text-[11px] text-calm-600 mt-1">(PIN Demo Default: 1234)</div>
            </div>

            {posError && (
              <div className="mt-3 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 text-center">
                {posError}
              </div>
            )}

            <div className="my-4 flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-12 w-12 rounded-xl border-2 flex items-center justify-center text-xl font-bold ${
                    pin.length > i
                      ? 'border-sage-600 bg-sage-50 text-sage-800'
                      : 'border-slate-200 bg-slate-50 text-slate-300'
                  }`}
                >
                  {pin.length > i ? '•' : ''}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => pressDigit(d)}
                  className="h-12 rounded-xl bg-slate-50 hover:bg-sage-100 border border-slate-200 text-lg font-bold text-slate-800 active:scale-95 transition"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-12 rounded-xl bg-slate-100 text-xs font-semibold text-slate-600"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => pressDigit('0')}
                className="h-12 rounded-xl bg-slate-50 hover:bg-sage-100 border border-slate-200 text-lg font-bold text-slate-800"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={pin.length !== 4 || processing}
              onClick={handleCheckout}
              className="mt-4 w-full rounded-xl bg-sage-600 py-3 text-sm font-bold text-white hover:bg-sage-700 disabled:opacity-40 transition"
            >
              {processing ? 'Memverifikasi Saldo & Limit...' : 'Bayar Sekarang'}
            </button>
          </div>
        </div>
      )}
    </MobileRoleLayout>
  );
}
