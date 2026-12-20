import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Search,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../lib/api';
import { modalBackdropVariants, modalPanelVariants, transitions } from '../lib/motion';

const URGENSI_OPTIONS = [
  {
    value: 'rendah',
    label: 'Rendah (Ringan)',
    desc: 'Perawatan rutin / keluhan ringan. Ikut urutan datang.',
  },
  {
    value: 'sedang',
    label: 'Sedang',
    desc: 'Perlu pemeriksaan hari ini. Tidak menyalip pasien rendah yang datang lebih dulu.',
  },
  {
    value: 'darurat',
    label: 'Darurat',
    desc: 'Kondisi akut. Otomatis naik ke bagian paling atas antrean.',
  },
];

export function VisitFormModal({ open, preselectedPatient, onClose, onSaved }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // Mode tambah hewan baru inline
  const [showNewPet, setShowNewPet] = useState(false);
  const [newPet, setNewPet] = useState({
    nama_hewan: '',
    jenis: '',
    umur: '',
    nama_pemilik: '',
    no_hp: '',
  });
  const [newPetErrors, setNewPetErrors] = useState({});
  const [savingPet, setSavingPet] = useState(false);

  // Form kunjungan + AI
  const [keluhanAsli, setKeluhanAsli] = useState('');
  const [ringkasanKeluhan, setRingkasanKeluhan] = useState('');
  const [urgensi, setUrgensi] = useState('');
  const [urgensiAi, setUrgensiAi] = useState(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState('');
  const [aiError, setAiError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const errorSummaryRef = useRef(null);

  // Reset saat modal dibuka
  useEffect(() => {
    if (!open) return;
    setSelectedPatient(preselectedPatient || null);
    setShowNewPet(false);
    setSearchQuery('');
    setKeluhanAsli('');
    setRingkasanKeluhan('');
    setUrgensi('');
    setUrgensiAi(null);
    setAiNotice('');
    setAiError('');
    setFormError('');
    setFieldErrors({});
    setNewPet({ nama_hewan: '', jenis: '', umur: '', nama_pemilik: '', no_hp: '' });
    setNewPetErrors({});
  }, [open, preselectedPatient]);

  // Pencarian pasien untuk pemilih hewan
  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      api
        .listHewan(searchQuery)
        .then((res) => {
          if (active) setPatients(res.data || []);
        })
        .catch(() => {
          if (active) setPatients([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, searchQuery]);

  // Escape untuk tutup modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  async function handleCreateNewPet(e) {
    e.preventDefault();
    setSavingPet(true);
    setNewPetErrors({});
    try {
      const res = await api.createHewan(newPet);
      const created = res.data;
      setSelectedPatient(created);
      setShowNewPet(false);
      setNewPet({ nama_hewan: '', jenis: '', umur: '', nama_pemilik: '', no_hp: '' });
      setPatients((prev) => [created, ...prev]);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.hewan_id;
        return next;
      });
    } catch (err) {
      setNewPetErrors(err.fields || { general: err.message });
    } finally {
      setSavingPet(false);
    }
  }

  async function handleAskAi() {
    if (keluhanAsli.trim().length < 5) {
      setFieldErrors((prev) => ({
        ...prev,
        keluhan_asli: 'Tulis keluhan pemilik minimal 5 karakter sebelum meminta ringkasan AI.',
      }));
      setFormError('Lengkapi keluhan pemilik terlebih dahulu.');
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setAiLoading(true);
    setAiError('');
    setAiNotice('');
    setFormError('');
    try {
      const res = await api.ringkasKeluhanAi({
        keluhan: keluhanAsli.trim(),
        jenis: selectedPatient?.jenis || '',
        umur: selectedPatient?.umur || '',
      });
      setRingkasanKeluhan(res.data.ringkasan);
      setUrgensi(res.data.urgensi);
      setUrgensiAi(res.data.urgensi);
      setAiNotice(res.data.catatan);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.urgensi;
        delete next.ringkasan_keluhan;
        return next;
      });
    } catch (err) {
      setAiError(
        err.message ||
          'Layanan AI gagal dihubungi. Silakan isi ringkasan dan pilih tingkat urgensi secara manual.'
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmitVisit(e) {
    e.preventDefault();
    const errs = {};
    if (!selectedPatient?.id) {
      errs.hewan_id = 'Pilih pasien hewan terlebih dahulu atau daftarkan hewan baru.';
    }
    if (keluhanAsli.trim().length < 3) {
      errs.keluhan_asli = 'Keluhan pemilik wajib diisi (minimal 3 karakter).';
    }
    if (!['rendah', 'sedang', 'darurat'].includes(urgensi)) {
      errs.urgensi = 'Pilih tingkat urgensi (Rendah, Sedang, atau Darurat).';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError('Data kunjungan belum lengkap. Periksa daftar di bawah.');
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      await api.createKunjungan({
        hewan_id: selectedPatient.id,
        keluhan_asli: keluhanAsli.trim(),
        ringkasan_keluhan: ringkasanKeluhan.trim(),
        urgensi,
        urgensi_ai: urgensiAi,
      });
      onSaved();
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan kunjungan.');
      if (err.fields) setFieldErrors(err.fields);
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-visit-title"
        >
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
          />

          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D3EAE6] bg-white shadow-xl"
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-[#D3EAE6] px-6 py-4">
              <div>
                <h2 id="modal-visit-title" className="font-display text-xl text-[#0F172A]">
                  Daftarkan Kunjungan Baru
                </h2>
                <p className="text-xs text-[#475569]">
                  Pilih pasien, tulis keluhan, gunakan AI atau isi manual, lalu tinjau sebelum menyimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Tutup formulir pendaftaran kunjungan"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D3EAE6] text-[#475569] hover:bg-[#F0FDFA]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Body Scrollable */}
            <form onSubmit={handleSubmitVisit} noValidate className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Focusable Error Summary (ui-ux-pro-max accessibility) */}
              <AnimatePresence>
                {formError && (
                  <motion.div
                    ref={errorSummaryRef}
                    role="alert"
                    tabIndex={-1}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">{formError}</p>
                        {Object.keys(fieldErrors).length > 0 && (
                          <ul className="mt-1 list-disc pl-4 space-y-0.5">
                            {Object.entries(fieldErrors).map(([k, msg]) => (
                              <li key={k}>
                                <a href={`#visit-${k}`} className="underline">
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

              {/* BAGIAN 1: Pilih atau Tambah Pasien */}
              <div id="visit-hewan_id" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#134E4A]">1. Data Pasien Hewan</span>
                  <button
                    type="button"
                    onClick={() => setShowNewPet((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showNewPet ? 'Pilih dari pasien lama' : 'Hewan belum terdaftar? Tambah baru'}</span>
                  </button>
                </div>

                {selectedPatient && !showNewPet ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0D9488] bg-[#F0FDFA] px-4 py-3">
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {selectedPatient.nama_hewan}{' '}
                        <span className="font-normal text-[#475569]">
                          ({selectedPatient.jenis}, {selectedPatient.umur})
                        </span>
                      </p>
                      <p className="text-xs text-[#475569] tabular-nums">
                        Pemilik: {selectedPatient.nama_pemilik} · {selectedPatient.no_hp}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPatient(null)}
                      className="cursor-pointer rounded-lg border border-[#99D5CB] bg-white px-3 py-1.5 text-xs font-semibold text-[#134E4A] hover:bg-[#F0FDFA]"
                    >
                      Ganti
                    </button>
                  </div>
                ) : !showNewPet ? (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        aria-label="Cari pasien lewat nama hewan atau nomor HP pemilik"
                        placeholder="Cari nama hewan (mis. Milo) atau nomor HP pemilik..."
                        className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] pl-10 pr-3.5 text-sm text-[#0F172A] focus:border-[#0D9488]"
                      />
                    </div>

                    <div className="max-h-40 overflow-y-auto rounded-xl border border-[#D3EAE6] divide-y divide-[#EEF5F3]">
                      {searching ? (
                        <p className="p-3 text-xs text-[#64748B]">Mencari pasien...</p>
                      ) : patients.length === 0 ? (
                        <p className="p-3 text-xs text-[#64748B]">
                          Tidak ada pasien cocok. Klik "Tambah baru" di kanan atas.
                        </p>
                      ) : (
                        patients.map((pet) => (
                          <button
                            key={pet.id}
                            type="button"
                            onClick={() => {
                              setSelectedPatient(pet);
                              setFieldErrors((prev) => {
                                const next = { ...prev };
                                delete next.hewan_id;
                                return next;
                              });
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[#F0FDFA]"
                          >
                            <div>
                              <span className="font-semibold text-[#0F172A]">{pet.nama_hewan}</span>
                              <span className="ml-2 text-xs text-[#475569]">
                                {pet.jenis} · {pet.umur}
                              </span>
                            </div>
                            <span className="text-xs text-[#475569] tabular-nums">
                              {pet.nama_pemilik} · {pet.no_hp}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                    {fieldErrors.hewan_id && (
                      <p className="text-xs font-medium text-[#B91C1C]">{fieldErrors.hewan_id}</p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#D3EAE6] bg-[#F8FCFB] p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#134E4A]">
                      Daftarkan Pasien Hewan Baru
                    </p>
                    {newPetErrors.general && (
                      <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                        {newPetErrors.general}
                      </p>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="np-nama" className="block text-xs font-semibold text-[#334155]">
                          Nama hewan
                        </label>
                        <input
                          id="np-nama"
                          type="text"
                          value={newPet.nama_hewan}
                          onChange={(e) => setNewPet({ ...newPet, nama_hewan: e.target.value })}
                          placeholder="mis. Milo"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        {newPetErrors.nama_hewan && (
                          <p className="mt-1 text-xs text-[#B91C1C]">{newPetErrors.nama_hewan}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="np-jenis" className="block text-xs font-semibold text-[#334155]">
                          Jenis hewan
                        </label>
                        <input
                          id="np-jenis"
                          type="text"
                          value={newPet.jenis}
                          onChange={(e) => setNewPet({ ...newPet, jenis: e.target.value })}
                          placeholder="Kucing / Anjing / Kelinci"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        {newPetErrors.jenis && (
                          <p className="mt-1 text-xs text-[#B91C1C]">{newPetErrors.jenis}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="np-umur" className="block text-xs font-semibold text-[#334155]">
                          Umur
                        </label>
                        <input
                          id="np-umur"
                          type="text"
                          value={newPet.umur}
                          onChange={(e) => setNewPet({ ...newPet, umur: e.target.value })}
                          placeholder="mis. 1 tahun 6 bulan"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        {newPetErrors.umur && (
                          <p className="mt-1 text-xs text-[#B91C1C]">{newPetErrors.umur}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="np-pemilik" className="block text-xs font-semibold text-[#334155]">
                          Nama pemilik
                        </label>
                        <input
                          id="np-pemilik"
                          type="text"
                          value={newPet.nama_pemilik}
                          onChange={(e) => setNewPet({ ...newPet, nama_pemilik: e.target.value })}
                          placeholder="Nama lengkap pemilik"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        {newPetErrors.nama_pemilik && (
                          <p className="mt-1 text-xs text-[#B91C1C]">{newPetErrors.nama_pemilik}</p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="np-hp" className="block text-xs font-semibold text-[#334155]">
                          Nomor HP pemilik
                        </label>
                        <input
                          id="np-hp"
                          type="tel"
                          value={newPet.no_hp}
                          onChange={(e) => setNewPet({ ...newPet, no_hp: e.target.value })}
                          placeholder="0812xxxxxxxx"
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm tabular-nums"
                        />
                        {newPetErrors.no_hp && (
                          <p className="mt-1 text-xs text-[#B91C1C]">{newPetErrors.no_hp}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowNewPet(false)}
                        className="cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingPet}
                        onClick={handleCreateNewPet}
                        className="cursor-pointer rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                      >
                        {savingPet ? 'Menyimpan...' : 'Simpan & Pilih Hewan'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* BAGIAN 2: Keluhan Pemilik + Bantuan AI OmniRoute */}
              <div className="space-y-3 border-t border-[#E2F0ED] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="visit-keluhan_asli" className="text-sm font-bold text-[#134E4A]">
                    2. Keluhan Pemilik
                  </label>
                  <motion.button
                    type="button"
                    disabled={aiLoading}
                    whileHover={aiLoading ? undefined : { y: -1 }}
                    whileTap={aiLoading ? undefined : { scale: 0.97 }}
                    transition={transitions.snappy}
                    onClick={handleAskAi}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#0D9488] bg-[#F0FDFA] px-3.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{aiLoading ? 'Memproses AI OmniRoute...' : 'Ringkas & Usul Urgensi (AI)'}</span>
                  </motion.button>
                </div>

                <textarea
                  id="visit-keluhan_asli"
                  rows={3}
                  value={keluhanAsli}
                  onChange={(e) => setKeluhanAsli(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.keluhan_asli)}
                  aria-describedby={fieldErrors.keluhan_asli ? 'err-keluhan' : 'hint-keluhan'}
                  placeholder="Contoh: Dok, si Mochi dari kemarin lemas, tadi pagi muntah sekali setelah makan ikan tetangga..."
                  className={`w-full rounded-xl border p-3 text-sm text-[#0F172A] placeholder:text-slate-400 ${
                    fieldErrors.keluhan_asli ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                  }`}
                />
                <p id="hint-keluhan" className="text-xs text-[#64748B]">
                  AI hanya meringkas 1–2 kalimat dan mengusulkan urgensi (tanpa diagnosis dan tanpa nama obat).
                </p>
                {fieldErrors.keluhan_asli && (
                  <p id="err-keluhan" className="text-xs font-medium text-[#B91C1C]">
                    {fieldErrors.keluhan_asli}
                  </p>
                )}

                {/* Umpan balik AI (Sukses atau Fallback Manual) */}
                <AnimatePresence mode="wait">
                  {aiNotice && (
                    <motion.div
                      key="ai-ok"
                      role="status"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-start gap-2.5 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3.5 text-xs text-[#115E59]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{aiNotice}</span>
                    </motion.div>
                  )}
                  {aiError && (
                    <motion.div
                      key="ai-fail"
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-start gap-2.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3.5 text-xs text-[#9A3412]"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">{aiError}</p>
                        <p className="mt-0.5">
                          Pendaftaran tetap bisa dilanjutkan: lengkapi ringkasan dan pilih tingkat urgensi secara manual di bawah ini.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* BAGIAN 3: Tinjauan Petugas (Editable sebelum simpan) */}
              <div className="space-y-4 border-t border-[#E2F0ED] pt-5">
                <p className="text-sm font-bold text-[#134E4A]">
                  3. Tinjauan Ringkasan &amp; Keputusan Urgensi Petugas
                </p>

                <div>
                  <label htmlFor="visit-ringkasan_keluhan" className="block text-xs font-semibold text-[#334155]">
                    Ringkasan keluhan (1–2 kalimat, dapat diedit petugas/dokter)
                  </label>
                  <textarea
                    id="visit-ringkasan_keluhan"
                    rows={2}
                    value={ringkasanKeluhan}
                    onChange={(e) => setRingkasanKeluhan(e.target.value)}
                    placeholder="Isi ringkasan singkat atau tekan tombol AI di atas lalu sesuaikan..."
                    className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#0D9488]"
                  />
                </div>

                <fieldset id="visit-urgensi">
                  <legend className="text-xs font-semibold text-[#334155]">
                    Tingkat urgensi final (diputuskan petugas/dokter)
                  </legend>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {URGENSI_OPTIONS.map((opt) => {
                      const active = urgensi === opt.value;
                      const isDanger = opt.value === 'darurat';
                      return (
                        <label
                          key={opt.value}
                          className={`flex cursor-pointer flex-col rounded-xl border p-3 transition-colors ${
                            active
                              ? isDanger
                                ? 'border-[#DC2626] bg-[#FEF2F2] ring-1 ring-[#DC2626]'
                                : 'border-[#0F766E] bg-[#F0FDFA] ring-1 ring-[#0F766E]'
                              : 'border-[#CBD5E1] bg-white hover:border-[#99D5CB]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="urgensi"
                              value={opt.value}
                              checked={active}
                              onChange={() => {
                                setUrgensi(opt.value);
                                setFieldErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.urgensi;
                                  return next;
                                });
                              }}
                              className="h-4 w-4 accent-[#0F766E]"
                            />
                            <span
                              className={`text-sm font-bold ${
                                isDanger ? 'text-[#991B1B]' : 'text-[#0F172A]'
                              }`}
                            >
                              {opt.label}
                            </span>
                          </div>
                          <span className="mt-1 text-xs leading-snug text-[#475569]">
                            {opt.desc}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {fieldErrors.urgensi && (
                    <p className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                      {fieldErrors.urgensi}
                    </p>
                  )}
                </fieldset>
              </div>

              {/* Footer Tombol Simpan */}
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#D3EAE6] pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-slate-50"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={submitting ? undefined : { y: -1 }}
                  whileTap={submitting ? undefined : { scale: 0.98 }}
                  transition={transitions.snappy}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Kunjungan ke Antrean'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
