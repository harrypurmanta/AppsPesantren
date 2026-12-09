import { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, RotateCcw, Users, Store, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { ROLE_LABELS } from '../../lib/format';
import ConfirmModal from '../../components/ConfirmModal';

export default function UsersKantinPage() {
  const [tab, setTab] = useState('users');
  const [trashed, setTrashed] = useState(false);
  const [roleFilter, setRoleFilter] = useState('');
  const [usersList, setUsersList] = useState([]);
  const [kantinList, setKantinList] = useState([]);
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
      const uParams = new URLSearchParams();
      if (trashed) uParams.set('trashed', '1');
      if (roleFilter) uParams.set('role', roleFilter);

      const kParams = trashed ? '?trashed=1' : '';

      const [usrs, knts] = await Promise.all([
        apiFetch(`/admin/users?${uParams.toString()}`),
        apiFetch(`/admin/kantin-tenants${kParams}`),
      ]);
      setUsersList(usrs.data || []);
      setKantinList(knts.data || []);
    } finally {
      setLoading(false);
    }
  }, [trashed, roleFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    if (tab === 'users') {
      setForm({
        name: '',
        phone: '',
        email: '',
        role: 'wali_santri',
        password: 'password123',
        kantin_tenant_id: '',
      });
    } else {
      setForm({
        kode: '',
        nama_tenant: '',
        jenis: 'kantin',
        pemilik: '',
        status: 'active',
      });
    }
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setError('');
    if (tab === 'users') {
      setForm({
        name: item.name,
        phone: item.phone || '',
        email: item.email || '',
        role: item.role,
        password: '',
        kantin_tenant_id: item.kantin_tenant_id || '',
      });
    } else {
      setForm({
        kode: item.kode,
        nama_tenant: item.nama_tenant,
        jenis: item.jenis || 'kantin',
        pemilik: item.pemilik || '',
        status: item.status || 'active',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const endpoint = tab === 'users' ? '/admin/users' : '/admin/kantin-tenants';
    try {
      const payload = { ...form };
      if (tab === 'users' && !payload.password) delete payload.password;
      if (tab === 'users') {
        payload.kantin_tenant_id = payload.kantin_tenant_id ? Number(payload.kantin_tenant_id) : null;
      }

      if (editing) {
        await apiFetch(`${endpoint}/${editing.id}`, { method: 'PUT', body: payload });
      } else {
        await apiFetch(endpoint, { method: 'POST', body: payload });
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
    const endpoint = tab === 'users' ? '/admin/users' : '/admin/kantin-tenants';
    try {
      await apiFetch(`${endpoint}/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadAll();
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id) => {
    const endpoint = tab === 'users' ? '/admin/users' : '/admin/kantin-tenants';
    await apiFetch(`${endpoint}/${id}/restore`, { method: 'POST' });
    loadAll();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Manajemen Pengguna & Unit Kantin</h1>
          <p className="text-sm text-slate-500">
            Kelola hak akses RBAC (Admin, Ustadz, Kasir, Wali Santri) serta unit usaha kantin/koperasi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sage-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'users' ? 'Tambah Pengguna' : 'Tambah Unit Kantin'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white p-1 border border-sage-100">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'users' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Akun Pengguna ({usersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('kantin')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'kantin' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50'
            }`}
          >
            <Store className="h-4 w-4" />
            <span>Kantin & Koperasi ({kantinList.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === 'users' && (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="">Semua Peran</option>
              <option value="wali_santri">Wali Santri</option>
              <option value="ustadz">Ustadz</option>
              <option value="kasir">Kasir Kantin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          )}
          <button
            type="button"
            onClick={() => setTrashed(!trashed)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              trashed ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{trashed ? 'Arsip Terhapus' : 'Arsip Soft Delete'}</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-sage-100 overflow-hidden">
        {tab === 'users' ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-sage-50/60 border-b border-sage-100 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Nama & Kontak</th>
                <th className="py-3 px-4">Peran (RBAC)</th>
                <th className="py-3 px-4">Relasi Anak / Unit Kantin</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading &&
                usersList.map((u) => (
                  <tr key={u.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{u.name}</div>
                      <div className="text-xs text-slate-500">
                        HP: {u.phone || '-'} • {u.email || 'Tanpa email'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-lg bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-800">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {u.role === 'wali_santri' && (
                        <span>{u.santris_count ?? 0} Santri Terhubung</span>
                      )}
                      {u.role === 'kasir' && (
                        <span>Unit: {u.kantin_tenant?.nama_tenant || 'Semua Unit'}</span>
                      )}
                      {u.role !== 'wali_santri' && u.role !== 'kasir' && <span>-</span>}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                        </button>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button onClick={() => openEdit(u)} className="p-1.5 text-slate-500 hover:text-sage-700">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ id: u.id, label: u.name })}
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
                <th className="py-3 px-4">Kode & Nama Unit</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Penanggung Jawab</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading &&
                kantinList.map((kt) => (
                  <tr key={kt.id} className="hover:bg-sage-50/30">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{kt.nama_tenant}</div>
                      <div className="text-xs text-slate-500">Kode: {kt.kode}</div>
                    </td>
                    <td className="py-3.5 px-4 capitalize">{kt.jenis}</td>
                    <td className="py-3.5 px-4 text-slate-600">{kt.pemilik || '-'}</td>
                    <td className="py-3.5 px-4 text-right">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => handleRestore(kt.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Pulihkan
                        </button>
                      ) : (
                        <div className="inline-flex gap-1">
                          <button onClick={() => openEdit(kt)} className="p-1.5 text-slate-500 hover:text-sage-700">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ id: kt.id, label: kt.nama_tenant })}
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
                {editing ? 'Perbarui' : 'Tambah'} {tab === 'users' ? 'Pengguna' : 'Unit Kantin'}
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
              {tab === 'users' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Lengkap *</label>
                    <input
                      required
                      value={form.name || ''}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Nomor HP (Login) *</label>
                      <input
                        required
                        value={form.phone || ''}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="0812..."
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                      <input
                        type="email"
                        value={form.email || ''}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Peran RBAC *</label>
                      <select
                        value={form.role || 'wali_santri'}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                      >
                        <option value="wali_santri">Wali Santri</option>
                        <option value="ustadz">Ustadz / Wali Kelas</option>
                        <option value="kasir">Kasir Kantin / Koperasi</option>
                        <option value="super_admin">Super Admin / TU</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Kata Sandi {editing && '(Opsional)'}
                      </label>
                      <input
                        type="password"
                        required={!editing}
                        value={form.password || ''}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder={editing ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  {form.role === 'kasir' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Penempatan Unit Kantin
                      </label>
                      <select
                        value={form.kantin_tenant_id || ''}
                        onChange={(e) => setForm({ ...form, kantin_tenant_id: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                      >
                        <option value="">-- Pilih Unit Kantin --</option>
                        {kantinList.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.nama_tenant}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Kode Unit *</label>
                      <input
                        required
                        value={form.kode || ''}
                        onChange={(e) => setForm({ ...form, kode: e.target.value })}
                        placeholder="KNT-01"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis *</label>
                      <select
                        value={form.jenis || 'kantin'}
                        onChange={(e) => setForm({ ...form, jenis: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                      >
                        <option value="kantin">Kantin Makanan</option>
                        <option value="koperasi">Koperasi Santri</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Unit Usaha *</label>
                    <input
                      required
                      value={form.nama_tenant || ''}
                      onChange={(e) => setForm({ ...form, nama_tenant: e.target.value })}
                      placeholder="Kantin Putra Al-Barokah"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Pengelola</label>
                    <input
                      value={form.pemilik || ''}
                      onChange={(e) => setForm({ ...form, pemilik: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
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
        title="Konfirmasi Soft Delete"
        description={`Nonaktifkan "${deleteTarget?.label}"? Seluruh histori transaksi terkait akun/unit ini tetap tersimpan dengan aman.`}
        confirmLabel="Ya, Nonaktifkan"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
