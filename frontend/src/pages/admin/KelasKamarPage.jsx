import { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, RotateCcw, BookOpen, Home, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatRupiah } from '../../lib/format';
import ConfirmModal from '../../components/ConfirmModal';

export default function KelasKamarPage() {
  const [tab, setTab] = useState('kelas');
  const [trashed, setTrashed] = useState(false);
  const [kelasList, setKelasList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [ustadzs, setUstadzs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const q = trashed ? '?trashed=1' : '';
      const [kls, kmr, opt] = await Promise.all([
        apiFetch(`/admin/kelas${q}`),
        apiFetch(`/admin/kamars${q}`),
        apiFetch('/admin/master-options'),
      ]);
      setKelasList(kls.data || []);
      setKamarList(kmr.data || []);
      setUstadzs(opt.ustadzs || []);
    } finally {
      setLoading(false);
    }
  }, [trashed]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    if (tab === 'kelas') {
      setForm({ kode: '', nama: '', tingkat: '1', program: 'Terpadu', nominal_spp: 450000, wali_kelas_id: '' });
    } else {
      setForm({ kode: '', nama_asrama: '', nomor_kamar: '', gender: 'L', kapasitas: 12, musyrif_id: '' });
    }
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setError('');
    if (tab === 'kelas') {
      setForm({
        kode: item.kode,
        nama: item.nama,
        tingkat: item.tingkat || '1',
        program: item.program || 'Terpadu',
        nominal_spp: item.nominal_spp || 0,
        wali_kelas_id: item.wali_kelas_id || '',
      });
    } else {
      setForm({
        kode: item.kode,
        nama_asrama: item.nama_asrama,
        nomor_kamar: item.nomor_kamar,
        gender: item.gender || 'L',
        kapasitas: item.kapasitas || 10,
        musyrif_id: item.musyrif_id || '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const endpoint = tab === 'kelas' ? '/admin/kelas' : '/admin/kamars';
    try {
      if (editing) {
        await apiFetch(`${endpoint}/${editing.id}`, { method: 'PUT', body: form });
      } else {
        await apiFetch(endpoint, { method: 'POST', body: form });
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const endpoint = tab === 'kelas' ? '/admin/kelas' : '/admin/kamars';
    try {
      await apiFetch(`${endpoint}/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadAll();
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id) => {
    const endpoint = tab === 'kelas' ? '/admin/kelas' : '/admin/kamars';
    await apiFetch(`${endpoint}/${id}/restore`, { method: 'POST' });
    loadAll();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Master Kelas, SPP & Asrama</h1>
          <p className="text-sm text-slate-500">
            Atur kelas akademik, tarif tagihan SPP bulanan otomatis, dan kapasitas kamar santri.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sage-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'kelas' ? 'Tambah Kelas' : 'Tambah Kamar'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white p-1 border border-sage-100">
          <button
            type="button"
            onClick={() => setTab('kelas')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'kelas' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Data Kelas & SPP ({kelasList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('kamar')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'kamar' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Home className="h-4 w-4" />
            <span>Data Kamar / Asrama ({kamarList.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setTrashed(!trashed)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            trashed ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{trashed ? 'Mode Arsip Terhapus' : 'Lihat Arsip Soft Delete'}</span>
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 overflow-hidden">
        {tab === 'kelas' ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Kode & Nama Kelas</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4">Wali Kelas</th>
                <th className="py-3 px-4 text-right">Tarif SPP / Bulan</th>
                <th className="py-3 px-4 text-center">Santri</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading &&
                kelasList.map((k) => (
                  <tr key={k.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{k.nama}</div>
                      <div className="text-xs text-slate-500">Kode: {k.kode} • Tingkat {k.tingkat}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-lg bg-calm-50 px-2.5 py-1 text-xs font-medium text-calm-700">
                        {k.program}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{k.wali_kelas?.name || '-'}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-sage-700">
                      {formatRupiah(k.nominal_spp)}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-700">{k.santris_count ?? 0}</td>
                    <td className="py-3.5 px-4 text-right">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(k.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                        </button>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button onClick={() => openEdit(k)} className="p-1.5 text-slate-500 hover:text-sage-700">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ id: k.id, label: k.nama })}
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
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Asrama & Kamar</th>
                <th className="py-3 px-4">Peruntukan</th>
                <th className="py-3 px-4">Musyrif / Pembina</th>
                <th className="py-3 px-4 text-center">Terisi / Kapasitas</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading &&
                kamarList.map((km) => (
                  <tr key={km.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">
                        {km.nama_asrama} — Kamar {km.nomor_kamar}
                      </div>
                      <div className="text-xs text-slate-500">Kode: {km.kode}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-lg bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-700">
                        {km.gender === 'L' ? 'Asrama Putra' : 'Asrama Putri'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{km.musyrif?.name || '-'}</td>
                    <td className="py-3.5 px-4 text-center font-medium text-slate-700">
                      {km.santris_count ?? 0} / {km.kapasitas}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(km.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                        </button>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button onClick={() => openEdit(km)} className="p-1.5 text-slate-500 hover:text-sage-700">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteTarget({ id: km.id, label: `${km.nama_asrama} ${km.nomor_kamar}` })
                            }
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
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800">
                {editing ? 'Ubah Data' : 'Tambah Data'} {tab === 'kelas' ? 'Kelas' : 'Kamar'}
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
              {tab === 'kelas' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Kode Kelas *</label>
                      <input
                        required
                        value={form.kode || ''}
                        onChange={(e) => setForm({ ...form, kode: e.target.value })}
                        placeholder="KLS-7A"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Tingkat *</label>
                      <input
                        required
                        value={form.tingkat || ''}
                        onChange={(e) => setForm({ ...form, tingkat: e.target.value })}
                        placeholder="7 / Ula 1"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Kelas *</label>
                    <input
                      required
                      value={form.nama || ''}
                      onChange={(e) => setForm({ ...form, nama: e.target.value })}
                      placeholder="Kelas 7A Tahfidz Putra"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Program</label>
                      <select
                        value={form.program || 'Terpadu'}
                        onChange={(e) => setForm({ ...form, program: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                      >
                        <option value="Terpadu">Terpadu</option>
                        <option value="Tahfidz">Tahfidz</option>
                        <option value="Kitab">Kitab Kuning</option>
                        <option value="Formal">Sekolah Formal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal SPP (Rp) *</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={form.nominal_spp ?? 0}
                        onChange={(e) => setForm({ ...form, nominal_spp: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Wali Kelas (Ustadz)</label>
                    <select
                      value={form.wali_kelas_id || ''}
                      onChange={(e) => setForm({ ...form, wali_kelas_id: e.target.value || null })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Pilih Ustadz --</option>
                      {ustadzs.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Kode Kamar *</label>
                      <input
                        required
                        value={form.kode || ''}
                        onChange={(e) => setForm({ ...form, kode: e.target.value })}
                        placeholder="ASR-PA-01"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Nomor Kamar *</label>
                      <input
                        required
                        value={form.nomor_kamar || ''}
                        onChange={(e) => setForm({ ...form, nomor_kamar: e.target.value })}
                        placeholder="101"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Gedung Asrama *</label>
                    <input
                      required
                      value={form.nama_asrama || ''}
                      onChange={(e) => setForm({ ...form, nama_asrama: e.target.value })}
                      placeholder="Asrama Al-Falah"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Asrama Putra/Putri</label>
                      <select
                        value={form.gender || 'L'}
                        onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                      >
                        <option value="L">Putra</option>
                        <option value="P">Putri</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Kapasitas *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={form.kapasitas ?? 12}
                        onChange={(e) => setForm({ ...form, kapasitas: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Musyrif Kamar</label>
                    <select
                      value={form.musyrif_id || ''}
                      onChange={(e) => setForm({ ...form, musyrif_id: e.target.value || null })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Pilih Ustadz / Musyrif --</option>
                      {ustadzs.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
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
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Konfirmasi Soft Delete Data Master"
        description={`Data "${deleteTarget?.label}" akan dinonaktifkan sementara (Soft Delete) tanpa merusak riwayat akademik maupun keuangan yang terkait.`}
        confirmLabel="Ya, Nonaktifkan"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
