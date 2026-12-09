import { useEffect, useState, useCallback } from 'react';
import {
  CheckSquare,
  CalendarPlus,
  MessageSquarePlus,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import { MobileRoleLayout } from '../components/AppShells';
import { apiFetch } from '../lib/api';
import { HARI_LIST, formatTanggal } from '../lib/format';

const STATUS_BUTTONS = [
  { key: 'hadir', label: 'Hadir', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'sakit', label: 'Sakit', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { key: 'izin', label: 'Izin', activeClass: 'bg-calm-600 text-white border-calm-600' },
  { key: 'alfa', label: 'Alfa', activeClass: 'bg-rose-600 text-white border-rose-600' },
];

export default function UstadzPortalPage() {
  const [tab, setTab] = useState('presensi');
  const [jadwals, setJadwals] = useState([]);
  const [kelasOptions, setKelasOptions] = useState([]);

  // Presensi Cepat state (FR-05)
  const [selectedJadwalId, setSelectedJadwalId] = useState('');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState([]);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [savingPresensi, setSavingPresensi] = useState(false);
  const [presensiMsg, setPresensiMsg] = useState('');

  // Tambah Jadwal state (FR-04)
  const [showJadwalForm, setShowJadwalForm] = useState(false);
  const [jadwalForm, setJadwalForm] = useState({
    kelas_id: '',
    kategori: 'Tahfidz',
    mata_pelajaran: '',
    hari: 'Senin',
    jam_mulai: '07:00',
    jam_selesai: '08:30',
    ruangan: '',
  });

  // Catatan Perkembangan state (FR-06)
  const [catatanList, setCatatanList] = useState([]);
  const [santriOptions, setSantriOptions] = useState([]);
  const [catatanForm, setCatatanForm] = useState({
    santri_id: '',
    kategori: 'Tahfidz',
    judul: '',
    progres_hafalan: '',
    isi_catatan: '',
  });
  const [savingCatatan, setSavingCatatan] = useState(false);
  const [catatanMsg, setCatatanMsg] = useState('');

  const loadJadwals = useCallback(async () => {
    const res = await apiFetch('/academic/jadwals');
    const list = res.data || [];
    setJadwals(list);
    setKelasOptions(res.kelas_options || []);
    if (list.length > 0 && !selectedJadwalId) {
      setSelectedJadwalId(String(list[0].id));
    }
    if (res.kelas_options?.length > 0 && !jadwalForm.kelas_id) {
      setJadwalForm((prev) => ({ ...prev, kelas_id: String(res.kelas_options[0].id) }));
    }
  }, [selectedJadwalId, jadwalForm.kelas_id]);

  const loadCatatan = useCallback(async () => {
    const res = await apiFetch('/ustadz/catatan-santris');
    setCatatanList(res.data || []);
    const sOpts = res.santri_options || [];
    setSantriOptions(sOpts);
    if (sOpts.length > 0 && !catatanForm.santri_id) {
      setCatatanForm((prev) => ({ ...prev, santri_id: String(sOpts[0].id) }));
    }
  }, [catatanForm.santri_id]);

  useEffect(() => {
    loadJadwals();
    loadCatatan();
  }, [loadJadwals, loadCatatan]);

  useEffect(() => {
    if (!selectedJadwalId) return;
    setLoadingSession(true);
    setPresensiMsg('');
    apiFetch(`/ustadz/presensi-session?jadwal_id=${selectedJadwalId}&tanggal=${tanggal}`)
      .then((res) => {
        setRows(res.rows || []);
        setAlreadyRecorded(Boolean(res.already_recorded));
      })
      .finally(() => setLoadingSession(false));
  }, [selectedJadwalId, tanggal]);

  const updateRowStatus = (santriId, status) => {
    setRows((prev) => prev.map((r) => (r.santri_id === santriId ? { ...r, status } : r)));
  };

  const updateRowNote = (santriId, catatan) => {
    setRows((prev) => prev.map((r) => (r.santri_id === santriId ? { ...r, catatan } : r)));
  };

  const handleSavePresensi = async () => {
    if (!selectedJadwalId || rows.length === 0) return;
    setSavingPresensi(true);
    setPresensiMsg('');
    try {
      const res = await apiFetch('/ustadz/presensi-session', {
        method: 'POST',
        body: {
          jadwal_id: Number(selectedJadwalId),
          tanggal,
          items: rows.map((r) => ({
            santri_id: r.santri_id,
            status: r.status,
            catatan: r.catatan || null,
          })),
        },
      });
      setAlreadyRecorded(true);
      setPresensiMsg(res.message);
    } catch (err) {
      setPresensiMsg(err.message);
    } finally {
      setSavingPresensi(false);
    }
  };

  const handleCreateJadwal = async (e) => {
    e.preventDefault();
    await apiFetch('/academic/jadwals', {
      method: 'POST',
      body: { ...jadwalForm, kelas_id: Number(jadwalForm.kelas_id) },
    });
    setShowJadwalForm(false);
    setJadwalForm((prev) => ({ ...prev, mata_pelajaran: '', ruangan: '' }));
    loadJadwals();
  };

  const handleCreateCatatan = async (e) => {
    e.preventDefault();
    setSavingCatatan(true);
    setCatatanMsg('');
    try {
      const res = await apiFetch('/ustadz/catatan-santris', {
        method: 'POST',
        body: {
          ...catatanForm,
          santri_id: Number(catatanForm.santri_id),
        },
      });
      setCatatanMsg(res.message);
      setCatatanForm((prev) => ({ ...prev, judul: '', progres_hafalan: '', isi_catatan: '' }));
      loadCatatan();
    } catch (err) {
      setCatatanMsg(err.message);
    } finally {
      setSavingCatatan(false);
    }
  };

  const handleDeleteCatatan = async (id) => {
    await apiFetch(`/ustadz/catatan-santris/${id}`, { method: 'DELETE' });
    loadCatatan();
  };

  return (
    <MobileRoleLayout
      title="Portal Ustadz & Wali Kelas"
      subtitle="Presensi cepat harian, jadwal kegiatan & evaluasi santri"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 border border-sage-100 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('presensi')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'presensi' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Presensi</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('jadwal')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'jadwal' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Jadwal</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('catatan')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              tab === 'catatan' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Catatan</span>
          </button>
        </div>

        {tab === 'presensi' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl bg-white p-4 border border-sage-100 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pilih Sesi Kegiatan / Mata Pelajaran
                </label>
                <select
                  value={selectedJadwalId}
                  onChange={(e) => setSelectedJadwalId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white font-medium"
                >
                  {jadwals.map((j) => (
                    <option key={j.id} value={j.id}>
                      [{j.kategori}] {j.mata_pelajaran} — {j.kelas?.nama} ({j.hari} {j.jam_mulai})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Sesi</label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                {alreadyRecorded && (
                  <div className="mt-5 inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Tersimpan</span>
                  </div>
                )}
              </div>
            </div>

            {presensiMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
                {presensiMsg}
              </div>
            )}

            <div className="rounded-2xl bg-white p-4 border border-sage-100 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  Daftar Santri ({rows.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, status: 'hadir' })))}
                  className="text-xs font-semibold text-sage-700 hover:underline"
                >
                  Tandai Semua Hadir
                </button>
              </div>

              {loadingSession ? (
                <div className="py-8 text-center text-xs text-slate-400">Memuat daftar santri...</div>
              ) : rows.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada santri di kelas ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <div key={r.santri_id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-slate-800">{r.nama_lengkap}</div>
                          <div className="text-[11px] text-slate-400">NIS {r.nis}</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {STATUS_BUTTONS.map((btn) => {
                          const active = r.status === btn.key;
                          return (
                            <button
                              key={btn.key}
                              type="button"
                              onClick={() => updateRowStatus(r.santri_id, btn.key)}
                              className={`rounded-xl border py-1.5 text-xs font-semibold transition ${
                                active
                                  ? btn.activeClass
                                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        value={r.catatan}
                        onChange={(e) => updateRowNote(r.santri_id, e.target.value)}
                        placeholder="Catatan singkat (opsional, mis: Setoran lancar / demam)"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs focus:bg-white focus:border-sage-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {rows.length > 0 && (
                <button
                  type="button"
                  disabled={savingPresensi}
                  onClick={handleSavePresensi}
                  className="w-full rounded-xl bg-sage-600 py-3 text-sm font-semibold text-white shadow-xs hover:bg-sage-700 disabled:opacity-50"
                >
                  {savingPresensi ? 'Menyimpan Presensi...' : 'Simpan & Kirim Presensi ke Wali Santri'}
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'jadwal' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Jadwal Kegiatan Kelas</h2>
              <button
                type="button"
                onClick={() => setShowJadwalForm(!showJadwalForm)}
                className="inline-flex items-center gap-1 rounded-xl bg-sage-600 px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Jadwal</span>
              </button>
            </div>

            {showJadwalForm && (
              <form
                onSubmit={handleCreateJadwal}
                className="rounded-2xl bg-white p-4 border border-sage-200 space-y-3"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    required
                    value={jadwalForm.kelas_id}
                    onChange={(e) => setJadwalForm({ ...jadwalForm, kelas_id: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  >
                    {kelasOptions.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                  <select
                    value={jadwalForm.kategori}
                    onChange={(e) => setJadwalForm({ ...jadwalForm, kategori: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  >
                    <option value="Tahfidz">Tahfidz</option>
                    <option value="Kitab">Kitab</option>
                    <option value="Formal">Sekolah Formal</option>
                  </select>
                </div>
                <input
                  required
                  value={jadwalForm.mata_pelajaran}
                  onChange={(e) => setJadwalForm({ ...jadwalForm, mata_pelajaran: e.target.value })}
                  placeholder="Nama mata pelajaran / kegiatan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={jadwalForm.hari}
                    onChange={(e) => setJadwalForm({ ...jadwalForm, hari: e.target.value })}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    {HARI_LIST.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={jadwalForm.jam_mulai}
                    onChange={(e) => setJadwalForm({ ...jadwalForm, jam_mulai: e.target.value })}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                  <input
                    type="time"
                    value={jadwalForm.jam_selesai}
                    onChange={(e) => setJadwalForm({ ...jadwalForm, jam_selesai: e.target.value })}
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
                <input
                  value={jadwalForm.ruangan}
                  onChange={(e) => setJadwalForm({ ...jadwalForm, ruangan: e.target.value })}
                  placeholder="Lokasi / Ruangan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-sage-600 py-2.5 text-xs font-semibold text-white"
                >
                  Simpan Jadwal Baru
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {jadwals.map((j) => (
                <div
                  key={j.id}
                  className="rounded-2xl bg-white p-4 border border-sage-100 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-sage-100 px-2 py-0.5 text-[11px] font-semibold text-sage-800">
                        {j.kategori}
                      </span>
                      <span className="text-xs font-semibold text-calm-700">
                        {j.hari} • {j.jam_mulai}–{j.jam_selesai}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-800 mt-1">{j.mata_pelajaran}</div>
                    <div className="text-xs text-slate-500">
                      {j.kelas?.nama} • {j.ruangan || 'Ruang Kelas'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'catatan' && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateCatatan}
              className="rounded-2xl bg-white p-4 border border-sage-100 space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-800">
                Kirim Catatan Perkembangan Santri
              </h2>

              {catatanMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {catatanMsg}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Santri *</label>
                  <select
                    required
                    value={catatanForm.santri_id}
                    onChange={(e) => setCatatanForm({ ...catatanForm, santri_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  >
                    {santriOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama_lengkap} ({s.kelas?.nama || s.nis})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Aspek *</label>
                  <select
                    value={catatanForm.kategori}
                    onChange={(e) => setCatatanForm({ ...catatanForm, kategori: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  >
                    <option value="Tahfidz">Tahfidz / Hafalan</option>
                    <option value="Akademik">Akademik / Kitab</option>
                    <option value="Adab">Adab & Akhlak</option>
                    <option value="Kesehatan">Kesehatan Asrama</option>
                  </select>
                </div>
              </div>

              <input
                required
                value={catatanForm.judul}
                onChange={(e) => setCatatanForm({ ...catatanForm, judul: e.target.value })}
                placeholder="Judul singkat (mis: Setoran Hafalan Juz 29)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <input
                value={catatanForm.progres_hafalan}
                onChange={(e) => setCatatanForm({ ...catatanForm, progres_hafalan: e.target.value })}
                placeholder="Capaian Juz/Surat (opsional, mis: Al-Mulk 1-30)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <textarea
                rows={3}
                required
                value={catatanForm.isi_catatan}
                onChange={(e) => setCatatanForm({ ...catatanForm, isi_catatan: e.target.value })}
                placeholder="Tulis perkembangan, evaluasi, atau pesan untuk Wali Santri..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <button
                type="submit"
                disabled={savingCatatan}
                className="w-full rounded-xl bg-sage-600 py-2.5 text-xs font-semibold text-white hover:bg-sage-700"
              >
                {savingCatatan ? 'Mengirim...' : 'Kirim ke Dasbor Wali Santri'}
              </button>
            </form>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Riwayat Catatan Terkirim
              </div>
              {catatanList.map((c) => (
                <div key={c.id} className="rounded-2xl bg-white p-4 border border-sage-100 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-calm-50 px-2 py-0.5 text-[10px] font-bold text-calm-700">
                        {c.kategori}
                      </span>
                      <span className="ml-2 text-xs font-semibold text-slate-700">
                        {c.santri?.nama_lengkap}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCatatan(c.id)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-sm font-bold text-slate-800">{c.judul}</div>
                  {c.progres_hafalan && (
                    <div className="text-xs font-medium text-sage-700">Capaian: {c.progres_hafalan}</div>
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed">{c.isi_catatan}</p>
                  <div className="text-[11px] text-slate-400">{formatTanggal(c.tanggal)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </MobileRoleLayout>
  );
}
