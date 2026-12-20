import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Stethoscope, Lock, User, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { transitions } from '../lib/motion';

export function LoginView({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const errorRef = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const localErrors = {};
    if (!username.trim()) localErrors.username = 'Nama pengguna wajib diisi.';
    if (!password) localErrors.password = 'Kata sandi wajib diisi.';

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setErrorMessage('Lengkapi nama pengguna dan kata sandi untuk masuk.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setFieldErrors({});
    try {
      const res = await api.login(username.trim(), password);
      onSuccess(res.data.petugas);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
      if (err.fields) setFieldErrors(err.fields);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4FAF9] flex flex-col justify-center px-4 py-12">
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transitions.spring}
        className="mx-auto w-full max-w-md"
      >
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <Stethoscope className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-normal text-[#134E4A] leading-tight">
              Klinik Hewan
            </h1>
            <p className="text-sm text-[#475569]">
              Sistem Antrean &amp; Rekam Kunjungan Petugas
            </p>
          </div>
        </div>

        <section
          aria-labelledby="login-heading"
          className="rounded-2xl border border-[#D3EAE6] bg-white p-6 sm:p-8 shadow-sm"
        >
          <h2 id="login-heading" className="font-display text-xl text-[#0F172A]">
            Masuk Petugas Klinik
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Akses khusus resepsionis dan dokter hewan. Pemilik hewan tidak menggunakan aplikasi ini.
          </p>

          <AnimatePresence mode="wait">
            {errorMessage && (
              <motion.div
                key="login-error"
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={transitions.snappy}
                className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B] focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{errorMessage}</p>
                    {Object.keys(fieldErrors).length > 0 && (
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {Object.entries(fieldErrors).map(([field, msg]) => (
                          <li key={field}>
                            <a href={`#login-${field}`} className="underline hover:text-[#7F1D1D]">
                              {msg}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-[#134E4A]"
              >
                Nama pengguna
              </label>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'login-username-err' : undefined}
                  placeholder="contoh: steve atau carol"
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors ${
                    fieldErrors.username
                      ? 'border-[#DC2626] bg-[#FEF2F2]/40'
                      : 'border-[#CBD5E1] hover:border-[#99D5CB] focus:border-[#0D9488]'
                  }`}
                />
              </div>
              {fieldErrors.username && (
                <p id="login-username-err" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                  {fieldErrors.username}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-[#134E4A]"
              >
                Kata sandi
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-err' : undefined}
                  placeholder="Masukkan kata sandi petugas"
                  className={`min-h-[44px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors ${
                    fieldErrors.password
                      ? 'border-[#DC2626] bg-[#FEF2F2]/40'
                      : 'border-[#CBD5E1] hover:border-[#99D5CB] focus:border-[#0D9488]'
                  }`}
                />
              </div>
              {fieldErrors.password && (
                <p id="login-password-err" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={loading ? undefined : { y: -1 }}
              whileTap={loading ? undefined : { scale: 0.98 }}
              transition={transitions.snappy}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{loading ? 'Memeriksa kredensial...' : 'Masuk ke Ruang Kerja'}</span>
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </motion.button>
          </form>
        </section>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          PMI 1326 · Studi Kasus 1 (Klinik Hewan) · Koneksi terproteksi sesi server
        </p>
      </motion.main>
    </div>
  );
}
