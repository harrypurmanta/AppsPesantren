import { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, RotateCcw, CalendarDays, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { HARI_LIST } from '../../lib/format';
import ConfirmModal from '../../components/ConfirmModal';

const INITIAL_FORM = {
  kelas_id: '',
  ustadz_id: '',
  kategori: 'Kitab',
  mata_pelajaran: '',
  hari: 'Senin',
  jam_mulai: '07:30',
  jam_selesai: '09:00',
  ruangan: '',
};

export default function AdminJadwalPage() {
  const [jadwals, setJadwals] = useState([]);
  const [kelasOptions, setKelasOptions] = useState([]);
  const [ustadzOptions, setUstadzOptions] = useState([]);
  const [kelasFilter, setKelasFilter] = useState('');
  const [hariFilter, setHariFilter] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [trashed, setTrashed] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadJadwals = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (kelasFilter) p.set('kelas_id', kelasFilter);
      if (hariFilter) p.set('hari', hariFilter);
      if (kategoriFilter) p.set('kategori', kategoriFilter);
      if (trashed) p.set('trashed', '1');

      const res = await apiFetch(`/academic/jadwals?${p.toString()}`);
      setJadwals(res.data || []);
      setKelasOptions(res.kelas_options || []);
      setUstadzOptions(res.ustadz_options || []);
    } finally {
      setLoading(false);
    }
  }, [kelasFilter, hariFilter, kategoriFilter, trashed]);

  useEffect(() => {
    loadJadwals();
  }, [loadJadwals]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      kelas_id: kelasOptions[0]?.id || '',
      ustadz_id: ustadzOptions[0]?.id || '',
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      kelas_id: item.kelas_id || '',
      ustadz_id: item.ustadz_id || '',
      kategori: item.kategori || 'Kitab',
      mata_pelajaran: item.mata_pelajaran || '',
      hari: item.hari || 'Senin',
      jam_mulai: item.jam_mulai || '07:30',
      jam_selesai: item.jam_selesai || '09:00',
      ruangan: item.ruangan || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        kelas_id: Number(form.kelas_id),
        ustadz_id: form.ustadz_id ? Number(form.ustadz_id) : null,
      };
      if (editing) {
        await apiFetch(`/academic/jadwals/${editing.id}`, { method: 'PUT', body: payload });
      } else {
        await apiFetch('/academic/jadwals', { method: 'POST', body: payload });
      }
      setModalOpen(false);
      loadJadwals();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/academic/jadwals/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadJadwals();
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id) => {
    await apiFetch(`/academic/jadwals/${id}/restore`, { method: 'POST' });
    loadJadwals();
  };

  const badgeColor = (kat) => {
    if (kat === 'Tahfidz') return 'bg-emerald-50 text-emerald-700';
    if (kat === 'Kitab') return 'bg-amber-50 text-amber-700';
    return 'bg-calm-50 text-calm-700';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Jadwal Kegiatan & Pelajaran</h1>
          <p className="text-sm text-slate-500">
            Susun jadwal harian per kelas untuk pengajian Kitab, Halaqah Tahfidz, dan Sekolah Formal.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sage-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Jadwal</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-sage-100">
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama}
            </option>
          ))}
        </select>

        <select
          value={hariFilter}
          onChange={(e) => setHariFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">Semua Hari</option>
          {HARI_LIST.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <select
          value={kategoriFilter}
          onChange={(e) => setKategoriFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">Semua Kategori</option>
          <option value="Kitab">Kitab Kuning</option>
          <option value="Tahfidz">Tahfidz</option>
          <option value="Formal">Sekolah Formal</option>
        </select>

        <button
          type="button"
          onClick={() => setTrashed(!trashed)}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            trashed ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 text-slate-600'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{trashed ? 'Arsip Terhapus' : 'Arsip Soft Delete'}</span>
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Hari & Jam</th>
                <th className="py-3 px-4">Mata Pelajaran / Kegiatan</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Kelas & Ruangan</th>
                <th className="py-3 px-4">Pengampu</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Memuat jadwal kegiatan...
                  </td>
                </tr>
              )}
              {!loading && jadwals.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Belum ada jadwal kegiatan untuk filter ini.
                  </td>
                </tr>
              )}
              {!loading &&
                jadwals.map((j) => (
                  <tr key={j.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-sage-600" />
                        <span>{j.hari}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {j.jam_mulai} – {j.jam_selesai} WIB
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{j.mata_pelajaran}</td>
                    <td className="py-3.5 px-4">
                      <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${badgeColor(j.kategori)}`}>
                        {j.kategori}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-700 font-medium">{j.kelas?.nama || '-'}</div>
                      <div className="text-xs text-slate-500">{j.ruangan || 'Ruang Kelas'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{j.ustadz?.name || '-'}</td>
                    <td className="py-3.5 px-4 text-right">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(j.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                        </button>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button onClick={() => openEdit(j)} className="p-1.5 text-slate-500 hover:text-sage-700">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(j)}
                            className="p-1.5 text-slate-500 hover:text-rose-600"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800">
                {editing ? 'Ubah Jadwal Kegiatan' : 'Tambah Jadwal Kegiatan'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kelas *</label>
                  <select
                    required
                    value={form.kelas_id}
                    onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {kelasOptions.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori *</label>
                  <select
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Kitab">Kitab</option>
                    <option value="Tahfidz">Tahfidz</option>
                    <option value="Formal">Sekolah Formal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Pelajaran / Kegiatan *
                </label>
                <input
                  required
                  value={form.mata_pelajaran}
                  onChange={(e) => setForm({ ...form, mata_pelajaran: e.target.value })}
                  placeholder="Contoh: Fiqih Safinatun Najah / Halaqah Tahfidz Subuh"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Hari *</label>
                  <select
                    value={form.hari}
                    onChange={(e) => setForm({ ...form, hari: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {HARI_LIST.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Mulai *</label>
                  <input
                    type="time"
                    required
                    value={form.jam_mulai}
                    onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Selesai *</label>
                  <input
                    type="time"
                    required
                    value={form.jam_selesai}
                    onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Ustadz Pengampu</label>
                  <select
                    value={form.ustadz_id}
                    onChange={(e) => setForm({ ...form, ustadz_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">-- Pilih Ustadz --</option>
                    {ustadzOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Lokasi / Ruangan</label>
                  <input
                    value={form.ruangan}
                    onChange={(e) => setForm({ ...form, ruangan: e.target.value })}
                    placeholder="Masjid / Ruang 7A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-sage-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sage-700"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Nonaktifkan Jadwal Kegiatan"
        description={`Nonaktifkan jadwal "${deleteTarget?.mata_pelajaran}"? Seluruh riwayat presensi sebelumnya tetap tersimpan utuh.`}
        confirmLabel="Ya, Nonaktifkan"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
