import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  CreditCard,
  QrCode,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatRupiah } from '../../lib/format';
import ConfirmModal from '../../components/ConfirmModal';

const INITIAL_FORM = {
  nis: '',
  nama_lengkap: '',
  jenis_kelamin: 'L',
  tanggal_lahir: '',
  alamat: '',
  kelas_id: '',
  kamar_id: '',
  card_uid: '',
  pin: '',
  card_status: 'active',
  limit_harian: 15000,
  saldo_awal: 0,
  wali_ids: [],
};

export default function SantriManagementPage() {
  const [santris, setSantris] = useState([]);
  const [options, setOptions] = useState({ kelas: [], kamars: [], walis: [] });
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('');
  const [trashedOnly, setTrashedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (kelasFilter) params.set('kelas_id', kelasFilter);
      if (trashedOnly) params.set('trashed', '1');

      const [santriRes, optRes] = await Promise.all([
        apiFetch(`/admin/santris?${params.toString()}`),
        apiFetch('/admin/master-options'),
      ]);
      setSantris(santriRes.data || []);
      setOptions(optRes);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, [search, kelasFilter, trashedOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    const randUid = `SNT-${Math.floor(100000 + Math.random() * 900000)}`;
    setForm({ ...INITIAL_FORM, card_uid: randUid, pin: '1234' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      nis: item.nis || '',
      nama_lengkap: item.nama_lengkap || '',
      jenis_kelamin: item.jenis_kelamin || 'L',
      tanggal_lahir: item.tanggal_lahir ? item.tanggal_lahir.slice(0, 10) : '',
      alamat: item.alamat || '',
      kelas_id: item.kelas_id || '',
      kamar_id: item.kamar_id || '',
      card_uid: item.card_uid || '',
      pin: '',
      card_status: item.card_status || 'active',
      limit_harian: item.wallet?.limit_harian ?? 15000,
      saldo_awal: item.wallet?.saldo ?? 0,
      wali_ids: (item.walis || []).map((w) => w.id),
    });
    setFormError('');
    setModalOpen(true);
  };

  const toggleWaliId = (id) => {
    setForm((prev) => ({
      ...prev,
      wali_ids: prev.wali_ids.includes(id)
        ? prev.wali_ids.filter((w) => w !== id)
        : [...prev.wali_ids, id],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        ...form,
        kelas_id: form.kelas_id ? Number(form.kelas_id) : null,
        kamar_id: form.kamar_id ? Number(form.kamar_id) : null,
        limit_harian: Number(form.limit_harian || 0),
        saldo_awal: Number(form.saldo_awal || 0),
      };
      if (!payload.pin) delete payload.pin;

      if (editing) {
        await apiFetch(`/admin/santris/${editing.id}`, { method: 'PUT', body: payload });
      } else {
        await apiFetch('/admin/santris', { method: 'POST', body: payload });
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/admin/santris/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadData();
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id) => {
    await apiFetch(`/admin/santris/${id}/restore`, { method: 'POST' });
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Data Santri & Kartu Cashless</h1>
          <p className="text-sm text-slate-500">
            Kelola biodata santri, relasi Wali Santri (multi-anak), kartu QR/RFID, dan dompet uang jajan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-sage-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Santri</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-sage-100">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama santri, atau kode kartu QR/RFID..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm focus:border-sage-500 focus:outline-none"
          />
        </div>
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">Semua Kelas</option>
          {options.kelas.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setTrashedOnly(!trashedOnly)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
            trashedOnly
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Trash2 className="h-4 w-4" />
          <span>{trashedOnly ? 'Menampilkan Arsip Terhapus' : 'Arsip Soft Delete'}</span>
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Santri</th>
                <th className="py-3 px-4">Kelas & Kamar</th>
                <th className="py-3 px-4">Wali Santri</th>
                <th className="py-3 px-4">Kartu & Status</th>
                <th className="py-3 px-4 text-right">Saldo / Limit</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Memuat data santri...
                  </td>
                </tr>
              )}
              {!loading && santris.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Tidak ada data santri yang sesuai filter.
                  </td>
                </tr>
              )}
              {!loading &&
                santris.map((s) => (
                  <tr key={s.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{s.nama_lengkap}</div>
                      <div className="text-xs text-slate-500">
                        NIS {s.nis} • {s.jenis_kelamin === 'L' ? 'Putra' : 'Putri'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-700">{s.kelas?.nama || '-'}</div>
                      <div className="text-xs text-slate-500">
                        {s.kamar ? `${s.kamar.nama_asrama} - ${s.kamar.nomor_kamar}` : '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(s.walis || []).map((w) => (
                          <span
                            key={w.id}
                            className="rounded-lg bg-calm-50 px-2 py-0.5 text-xs font-medium text-calm-700"
                          >
                            {w.name}
                          </span>
                        ))}
                        {(!s.walis || s.walis.length === 0) && (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1 text-xs font-mono text-slate-700">
                        <QrCode className="h-3.5 w-3.5 text-sage-600" />
                        <span>{s.card_uid || '-'}</span>
                      </div>
                      <div>
                        <span
                          className={`inline-block mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            s.card_status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {s.card_status === 'active' ? 'Aktif' : 'Diblokir'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-semibold text-sage-700">
                        {formatRupiah(s.wallet?.saldo ?? 0)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Limit: {formatRupiah(s.wallet?.limit_harian ?? 0)}/hr
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {trashedOnly ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Pulihkan</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-sage-100 hover:text-sage-700"
                            title="Ubah Data"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Soft Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-800">
                {editing ? 'Perbarui Data Santri' : 'Tambah Santri Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto pr-1">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">NIS *</label>
                  <input
                    type="text"
                    required
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nama_lengkap}
                    onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Jenis Kelamin *
                  </label>
                  <select
                    value={form.jenis_kelamin}
                    onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="L">Laki-laki (Putra)</option>
                    <option value="P">Perempuan (Putri)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    value={form.tanggal_lahir}
                    onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kelas</label>
                  <select
                    value={form.kelas_id}
                    onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {options.kelas.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama} ({formatRupiah(k.nominal_spp)}/bln)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kamar / Asrama
                  </label>
                  <select
                    value={form.kamar_id}
                    onChange={(e) => setForm({ ...form, kamar_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="">-- Pilih Kamar --</option>
                    {options.kamars.map((km) => (
                      <option key={km.id} value={km.id}>
                        {km.nama_asrama} - Kamar {km.nomor_kamar}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-sage-50/70 p-4 border border-sage-100 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sage-800">
                  <CreditCard className="h-4 w-4" />
                  <span>Konfigurasi Kartu QR/RFID & Dompet Digital</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      UID Kartu / QR Code
                    </label>
                    <input
                      type="text"
                      value={form.card_uid}
                      onChange={(e) => setForm({ ...form, card_uid: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      PIN 4-Digit {editing && '(Kosongkan jika tetap)'}
                    </label>
                    <input
                      type="password"
                      maxLength={4}
                      pattern="\d{4}"
                      placeholder={editing ? '••••' : '1234'}
                      value={form.pin}
                      onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, '') })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Status Kartu
                    </label>
                    <select
                      value={form.card_status}
                      onChange={(e) => setForm({ ...form, card_status: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="active">Aktif</option>
                      <option value="blocked_parent">Diblokir Sementara</option>
                      <option value="lost">Kartu Hilang</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Limit Harian (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={form.limit_harian}
                      onChange={(e) => setForm({ ...form, limit_harian: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  {!editing && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Saldo Awal (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={form.saldo_awal}
                        onChange={(e) => setForm({ ...form, saldo_awal: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tautkan Akun Wali Santri (Mendukung Multi-Anak & Multi-Wali)
                </label>
                <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {options.walis.map((w) => {
                    const checked = form.wali_ids.includes(w.id);
                    return (
                      <label
                        key={w.id}
                        className={`flex items-center gap-2.5 rounded-lg border p-2 cursor-pointer text-xs ${
                          checked
                            ? 'border-sage-500 bg-sage-50 font-semibold text-sage-800'
                            : 'border-slate-100 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWaliId(w.id)}
                          className="accent-sage-600"
                        />
                        <div className="truncate">
                          <div>{w.name}</div>
                          <div className="text-[11px] text-slate-400">{w.phone}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-sage-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sage-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data Santri'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Nonaktifkan Data Santri (Soft Delete)"
        description={`Data santri "${deleteTarget?.nama_lengkap}" akan dipindahkan ke arsip nonaktif. Seluruh riwayat transaksi dompet dan pembayaran SPP lama tetap tersimpan utuh dan dapat dipulihkan kapan saja.`}
        confirmLabel="Ya, Arsipkan Santri"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
