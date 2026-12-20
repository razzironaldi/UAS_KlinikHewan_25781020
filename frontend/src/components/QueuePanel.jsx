import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Stethoscope,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Phone,
  History,
  Sparkles,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { UrgensiBadge, StatusBadge } from './Badges';
import { formatJam } from '../lib/api';
import { listContainerVariants, listItemVariants, transitions } from '../lib/motion';

export function QueuePanel({
  antrean,
  ringkasan,
  loading,
  error,
  busyId,
  onRefresh,
  onUpdateStatus,
  onOpenPatient,
  onOpenNewVisit,
}) {
  const [expandedId, setExpandedId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  return (
    <section aria-labelledby="antrean-heading" className="space-y-6">
      {/* Header & Single Source of Truth Queue Summary */}
      <div className="flex flex-col gap-4 border-b border-[#D3EAE6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="antrean-heading" className="font-display text-2xl text-[#0F172A]">
            Antrean Aktif Hari Ini
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#475569]">
            Aturan prioritas: pasien <strong className="font-semibold text-[#991B1B]">Darurat</strong> naik paling atas;
            pasien <strong className="font-semibold text-[#134E4A]">Sedang</strong> dan{' '}
            <strong className="font-semibold text-[#134E4A]">Rendah</strong> mengikuti urutan datang tanpa saling menyalip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
          <div className="flex items-center gap-4 rounded-xl border border-[#D3EAE6] bg-white px-4 py-2">
            <div>
              <span className="text-xs text-[#64748B]">Aktif</span>
              <p className="font-bold text-[#0F172A]">{ringkasan.total_aktif}</p>
            </div>
            <div className="h-6 w-px bg-[#D3EAE6]" aria-hidden="true" />
            <div>
              <span className="text-xs text-[#991B1B]">Darurat</span>
              <p className="font-bold text-[#B91C1C]">{ringkasan.darurat}</p>
            </div>
            <div className="h-6 w-px bg-[#D3EAE6]" aria-hidden="true" />
            <div>
              <span className="text-xs text-[#0F766E]">Diperiksa</span>
              <p className="font-bold text-[#0F766E]">{ringkasan.diperiksa}</p>
            </div>
          </div>

          <motion.button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={transitions.snappy}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D3EAE6] bg-white px-3.5 text-sm font-semibold text-[#134E4A] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] disabled:opacity-60"
            aria-label="Muat ulang daftar antrean"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan</span>
          </motion.button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Daftar Antrean */}
      {loading && antrean.length === 0 ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-[#D3EAE6] bg-white/80"
            />
          ))}
        </div>
      ) : antrean.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transitions.smooth}
          className="rounded-2xl border border-dashed border-[#99D5CB] bg-white px-6 py-12 text-center"
        >
          <p className="font-display text-lg text-[#134E4A]">Belum ada pasien di antrean aktif</p>
          <p className="mt-1 text-sm text-[#475569]">
            Kunjungan yang berstatus selesai atau batal otomatis berpindah ke riwayat pasien.
          </p>
          <motion.button
            type="button"
            onClick={onOpenNewVisit}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115E59]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Daftar Kunjungan Baru</span>
          </motion.button>
        </motion.div>
      ) : (
        <motion.ol
          variants={listContainerVariants}
          initial="hidden"
          animate="visible"
          className="divide-y divide-[#E2F0ED] overflow-hidden rounded-2xl border border-[#D3EAE6] bg-white"
        >
          <AnimatePresence initial={false}>
            {antrean.map((item) => {
              const isEmergency = item.urgensi === 'darurat';
              const isBusy = busyId === item.id;
              const isExpanded = expandedId === item.id;
              const isConfirmingCancel = confirmCancelId === item.id;

              return (
                <motion.li
                  key={item.id}
                  layout
                  variants={listItemVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className={`relative px-4 py-4 sm:px-6 sm:py-5 transition-colors ${
                    isEmergency ? 'bg-[#FEF2F2]/40' : 'bg-white hover:bg-[#F8FCFB]'
                  }`}
                >
                  {isEmergency && (
                    <span
                      className="absolute inset-y-0 left-0 w-1 bg-[#DC2626]"
                      aria-hidden="true"
                    />
                  )}

                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    {/* Kiri: Nomor antrean + info pasien + ringkasan keluhan */}
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-base font-bold tabular-nums ${
                          isEmergency
                            ? 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]'
                            : 'border-[#D3EAE6] bg-[#F0FDFA] text-[#134E4A]'
                        }`}
                        aria-label={`Urutan antrean ${item.nomor_antrean}`}
                      >
                        #{item.nomor_antrean}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenPatient(item.hewan_id)}
                            className="cursor-pointer font-display text-lg text-[#0F172A] hover:text-[#0F766E] hover:underline text-left"
                          >
                            {item.nama_hewan}
                          </button>
                          <span className="text-sm text-[#475569]">
                            {item.jenis} · {item.umur}
                          </span>
                          <UrgensiBadge urgensi={item.urgensi} />
                          <StatusBadge status={item.status} />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                          <span>Pemilik: {item.nama_pemilik}</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                            {item.no_hp}
                          </span>
                          <span className="tabular-nums">Datang: {formatJam(item.waktu_daftar)}</span>
                          {item.urgensi_ai && (
                            <span className="inline-flex items-center gap-1 text-[#0F766E]">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              {item.urgensi_ai === item.urgensi
                                ? 'Usulan AI disetujui'
                                : `Usulan AI (${item.urgensi_ai}) diubah petugas`}
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#1E293B]">
                          {item.ringkasan_keluhan}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-4">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : item.id)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#115E59]"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                Sembunyikan keluhan asli
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                Lihat keluhan asli pemilik
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenPatient(item.hewan_id)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#0F766E]"
                          >
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                            Riwayat pasien
                          </button>
                        </div>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={transitions.snappy}
                              className="overflow-hidden"
                            >
                              <div className="mt-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#334155]">
                                <span className="font-semibold text-[#0F172A]">Keluhan asli: </span>
                                {item.keluhan_asli}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {/* Kanan: Aksi ubah status langsung dari layar antrean */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                      {item.status === 'menunggu' ? (
                        <motion.button
                          type="button"
                          disabled={isBusy}
                          whileHover={isBusy ? undefined : { y: -1 }}
                          whileTap={isBusy ? undefined : { scale: 0.97 }}
                          transition={transitions.snappy}
                          onClick={() => onUpdateStatus(item.id, 'diperiksa')}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-50"
                        >
                          <Stethoscope className="h-4 w-4" aria-hidden="true" />
                          <span>Periksa</span>
                        </motion.button>
                      ) : (
                        <>
                          <motion.button
                            type="button"
                            disabled={isBusy}
                            whileHover={isBusy ? undefined : { y: -1 }}
                            whileTap={isBusy ? undefined : { scale: 0.97 }}
                            transition={transitions.snappy}
                            onClick={() => onUpdateStatus(item.id, 'selesai')}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>Selesai</span>
                          </motion.button>

                          <motion.button
                            type="button"
                            disabled={isBusy}
                            whileTap={isBusy ? undefined : { scale: 0.97 }}
                            onClick={() => onUpdateStatus(item.id, 'menunggu')}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#94A3B8] hover:bg-slate-50 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Menunggu</span>
                          </motion.button>
                        </>
                      )}

                      {item.status === 'menunggu' && (
                        <motion.button
                          type="button"
                          disabled={isBusy}
                          whileTap={isBusy ? undefined : { scale: 0.97 }}
                          onClick={() => onUpdateStatus(item.id, 'selesai')}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D3EAE6] bg-[#F0FDFA] px-3 text-xs font-semibold text-[#115E59] hover:border-[#0D9488] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Selesai</span>
                        </motion.button>
                      )}

                      {!isConfirmingCancel ? (
                        <motion.button
                          type="button"
                          disabled={isBusy}
                          whileTap={isBusy ? undefined : { scale: 0.97 }}
                          onClick={() => setConfirmCancelId(item.id)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Batalkan</span>
                        </motion.button>
                      ) : (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5">
                          <span className="text-xs font-medium text-[#991B1B]">
                            Tandai batal?
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmCancelId(null);
                              onUpdateStatus(item.id, 'batal');
                            }}
                            className="cursor-pointer rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
                          >
                            Ya, Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
                          >
                            Tidak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ol>
      )}
    </section>
  );
}
