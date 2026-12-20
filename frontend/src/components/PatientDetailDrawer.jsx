import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, User, Calendar, Plus, FileText } from 'lucide-react';
import { api, formatWaktu } from '../lib/api';
import { UrgensiBadge, StatusBadge } from './Badges';
import { modalBackdropVariants, drawerPanelVariants, transitions } from '../lib/motion';

export function PatientDetailDrawer({ hewanId, onClose, onRegisterVisit }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hewanId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getHewanDetail(hewanId)
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Gagal memuat riwayat pasien.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hewanId]);

  useEffect(() => {
    if (!hewanId) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hewanId, onClose]);

  return (
    <AnimatePresence>
      {hewanId && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-patient-title"
        >
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[1px]"
          />

          <motion.aside
            variants={drawerPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#D3EAE6] bg-white shadow-xl"
          >
            {/* Header Drawer */}
            <div className="flex items-start justify-between gap-4 border-b border-[#D3EAE6] px-6 py-5">
              <div>
                <h2 id="drawer-patient-title" className="font-display text-xl text-[#0F172A]">
                  {data?.hewan ? data.hewan.nama_hewan : 'Detail Pasien & Riwayat'}
                </h2>
                {data?.hewan && (
                  <p className="mt-0.5 text-sm text-[#475569]">
                    {data.hewan.jenis} · Umur {data.hewan.umur}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel riwayat pasien"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D3EAE6] text-[#475569] hover:bg-[#F0FDFA] hover:text-[#134E4A]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Konten Scrollable */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {loading && (
                <div className="space-y-3" aria-busy="true">
                  <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              {!loading && data?.hewan && (
                <>
                  {/* Informasi Pemilik */}
                  <div className="rounded-xl border border-[#D3EAE6] bg-[#F4FAF9] p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                      <div className="flex items-center gap-2 text-[#134E4A]">
                        <User className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                        <div>
                          <span className="block text-xs text-[#64748B]">Pemilik</span>
                          <span className="font-semibold">{data.hewan.nama_pemilik}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[#134E4A]">
                        <Phone className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                        <div>
                          <span className="block text-xs text-[#64748B]">Nomor HP</span>
                          <span className="font-semibold tabular-nums">{data.hewan.no_hp}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#D3EAE6]">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => onRegisterVisit(data.hewan)}
                        className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white hover:bg-[#115E59]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Daftarkan Kunjungan untuk {data.hewan.nama_hewan}</span>
                      </motion.button>
                    </div>
                  </div>

                  {/* Riwayat Kunjungan (termasuk selesai & batal) */}
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base text-[#0F172A]">
                        Riwayat Kunjungan ({data.riwayat_kunjungan.length})
                      </h3>
                      <span className="text-xs text-[#64748B]">
                        Seluruh catatan tersimpan permanen
                      </span>
                    </div>

                    {data.riwayat_kunjungan.length === 0 ? (
                      <p className="mt-3 rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#475569]">
                        Pasien ini belum memiliki catatan kunjungan.
                      </p>
                    ) : (
                      <ol className="mt-3 space-y-3">
                        {data.riwayat_kunjungan.map((visit, index) => (
                          <motion.li
                            key={visit.id}
                            initial={{ opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.15 }}
                            transition={{ ...transitions.spring, delay: Math.min(index * 0.04, 0.2) }}
                            className="rounded-xl border border-[#D3EAE6] bg-white p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] tabular-nums">
                                <Calendar className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                                {formatWaktu(visit.waktu_daftar)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <UrgensiBadge urgensi={visit.urgensi} />
                                <StatusBadge status={visit.status} />
                              </div>
                            </div>

                            <p className="mt-2.5 text-sm font-medium text-[#0F172A] leading-relaxed">
                              {visit.ringkasan_keluhan}
                            </p>

                            <p className="mt-2 flex items-start gap-1.5 text-xs text-[#475569] leading-relaxed">
                              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                              <span>{visit.keluhan_asli}</span>
                            </p>

                            <p className="mt-2 text-[11px] text-[#64748B]">
                              Dicatat oleh {visit.petugas_nama}
                            </p>
                          </motion.li>
                        ))}
                      </ol>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
