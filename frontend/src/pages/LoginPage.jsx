import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Smartphone, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_ROUTES } from '../lib/format';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin / TU', id: '0811000001', role: 'Admin Master & Keuangan' },
  { label: 'Ustadz / Wali Kelas', id: '0811000002', role: 'Absensi & Jadwal' },
  { label: 'Kasir Kantin', id: '0811000003', role: 'POS Cashless QR/RFID' },
  { label: 'Wali Santri (2 Anak)', id: '081234567890', role: 'Monitoring, SPP & Jajan' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      navigate(ROLE_ROUTES[user.role] || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal masuk. Periksa kembali nomor HP/email dan kata sandi Anda.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (accId) => {
    setIdentifier(accId);
    setPassword('password123');
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-gradient-to-br from-sage-50 via-[#F6F9F7] to-calm-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-600 text-white shadow-md shadow-sage-600/20">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">SIM-Santri</h1>
          <p className="mt-1 text-sm text-slate-600">
            Sistem Manajemen Akademik, SPP & Dompet Digital Pesantren
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 sm:p-7 shadow-sm border border-sage-100">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Nomor HP atau Email
              </label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Contoh: 081234567890 atau email@pesantren.id"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2.5 text-sm text-slate-800 focus:border-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-11 py-2.5 text-sm text-slate-800 focus:border-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-sage-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sage-700 transition disabled:opacity-60"
            >
              {loading ? 'Memverifikasi Akses...' : 'Masuk ke SIM-Santri'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-2.5">
              Akun Demo Cepat (Klik untuk isi otomatis)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => fillDemo(acc.id)}
                  className="text-left rounded-xl border border-slate-200/80 bg-sage-50/50 hover:bg-sage-100/70 hover:border-sage-300 p-2.5 transition"
                >
                  <div className="text-xs font-semibold text-sage-800">{acc.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">{acc.role}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
