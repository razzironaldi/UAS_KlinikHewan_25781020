import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Phone, History, UserPlus, AlertCircle } from 'lucide-react';
import { api, formatWaktu } from '../lib/api';
import { transitions } from '../lib/motion';

export function PatientsPanel({ onOpenDetail, onRegisterVisit }) {
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form tambah pasien baru
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState({
    nama_hewan: '',
    jenis: '',
    umur: '',
    nama_pemilik: '',
    no_hp: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const addErrorRef = useRef(null);

  async function fetchPatients(q) {
    setLoading(true);
    setError('');
    try {
      const res = await api.listHewan(q);
      setPatients(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pasien.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPatients(query);
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  async function handleAddPatient(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    setFieldErrors({});
    try {
      await api.createHewan(form);
      setForm({ nama_hewan: '', jenis: '', umur: '', nama_pemilik: '', no_hp: '' });
      setShowAddForm(false);
      fetchPatients(query);
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan data hewan.');
      if (err.fields) setFieldErrors(err.fields);
      requestAnimationFrame(() => addErrorRef.current?.focus());
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="pasien-heading" className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#D3EAE6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="pasien-heading" className="font-display text-2xl text-[#0F172A]">
            Data Pasien &amp; Pencarian Riwayat
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Cari pasien lama menggunakan <strong>nama hewan</strong> atau <strong>nomor HP pemilik</strong> untuk melihat seluruh riwayat kunjungan.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          transition={transitions.snappy}
          onClick={() => {
            setShowAddForm((v) => !v);
            setFormError('');
            setFieldErrors({});
          }}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#0F766E] bg-white px-4 text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{showAddForm ? 'Tutup Form Hewan' : 'Tambah Hewan Baru'}</span>
        </motion.button>
      </div>

      {/* Form Tambah Hewan Collapsible */}
      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.form
            key="add-patient-form"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={transitions.spring}
            onSubmit={handleAddPatient}
            noValidate
            className="rounded-2xl border border-[#99D5CB] bg-white p-5 sm:p-6 space-y-4"
          >
            <h3 className="font-display text-lg text-[#0F172A]">Daftarkan Data Hewan Baru</h3>

            {formError && (
              <div
                ref={addErrorRef}
                role="alert"
                tabIndex={-1}
                className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { key: 'nama_hewan', label: 'Nama hewan', placeholder: 'contoh: Milo' },
                { key: 'jenis', label: 'Jenis hewan', placeholder: 'Kucing, Anjing, Kelinci' },
                { key: 'umur', label: 'Umur', placeholder: 'contoh: 2 tahun / 6 bulan' },
                { key: 'nama_pemilik', label: 'Nama pemilik', placeholder: 'Nama lengkap pemilik' },
                { key: 'no_hp', label: 'Nomor HP pemilik', placeholder: '0812xxxxxxxx', type: 'tel' },
              ].map((f) => (
                <div key={f.key}>
                  <label htmlFor={`add-${f.key}`} className="block text-xs font-semibold text-[#134E4A]">
                    {f.label}
                  </label>
                  <input
                    id={`add-${f.key}`}
                    type={f.type || 'text'}
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    aria-invalid={Boolean(fieldErrors[f.key])}
                    aria-describedby={fieldErrors[f.key] ? `add-err-${f.key}` : undefined}
                    placeholder={f.placeholder}
                    className={`mt-1 min-h-[44px] w-full rounded-xl border px-3.5 text-sm ${
                      fieldErrors[f.key] ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                    }`}
                  />
                  {fieldErrors[f.key] && (
                    <p id={`add-err-${f.key}`} className="mt-1 text-xs text-[#B91C1C]">
                      {fieldErrors[f.key]}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[44px] cursor-pointer rounded-xl px-4 text-sm font-semibold text-[#475569] hover:text-[#0F172A]"
              >
                Batal
              </button>
              <motion.button
                type="submit"
                disabled={saving}
                whileTap={{ scale: 0.98 }}
                className="min-h-[44px] cursor-pointer rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Data Hewan'}
              </motion.button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Bilah Pencarian Global Tunggal */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari pasien berdasarkan nama hewan atau nomor HP pemilik"
            placeholder="Ketik nama hewan (mis. Milo) atau nomor HP pemilik (mis. 0812)..."
            className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488]"
          />
        </div>
        <p className="text-xs font-medium text-[#475569] tabular-nums">
          Menampilkan {patients.length} pasien
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Daftar Pasien dengan Scroll-Triggered Reveal */}
      {loading && patients.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl border border-[#D3EAE6] bg-white" />
          ))}
        </div>
      ) : patients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#99D5CB] bg-white p-10 text-center">
          <p className="font-display text-base text-[#134E4A]">Tidak ada pasien ditemukan</p>
          <p className="mt-1 text-sm text-[#475569]">
            Coba kata kunci lain atau tambahkan data hewan baru.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E2F0ED] overflow-hidden rounded-2xl border border-[#D3EAE6] bg-white">
          {patients.map((pet, idx) => (
            <motion.li
              key={pet.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ ...transitions.spring, delay: Math.min(idx * 0.03, 0.18) }}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 transition-colors hover:bg-[#F8FCFB]"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(pet.id)}
                    className="cursor-pointer font-display text-lg text-[#0F172A] hover:text-[#0F766E] hover:underline text-left"
                  >
                    {pet.nama_hewan}
                  </button>
                  <span className="rounded-full border border-[#D3EAE6] bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#115E59]">
                    {pet.jenis}
                  </span>
                  <span className="text-xs text-[#475569]">Umur {pet.umur}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                  <span>Pemilik: {pet.nama_pemilik}</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                    {pet.no_hp}
                  </span>
                  <span className="tabular-nums">
                    {pet.total_kunjungan} kunjungan
                    {pet.kunjungan_terakhir ? ` · Terakhir ${formatWaktu(pet.kunjungan_terakhir)}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onOpenDetail(pet.id)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D3EAE6] bg-white px-3.5 text-xs font-semibold text-[#134E4A] hover:border-[#0D9488] hover:bg-[#F0FDFA]"
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span>Riwayat</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onRegisterVisit(pet)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Kunjungan</span>
                </motion.button>
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
