import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence, LayoutGroup, MotionConfig } from 'framer-motion';
import {
  Stethoscope,
  ClipboardList,
  Users,
  Plus,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { api } from './lib/api';
import { transitions } from './lib/motion';
import { LoginView } from './components/LoginView';
import { QueuePanel } from './components/QueuePanel';
import { PatientsPanel } from './components/PatientsPanel';
import { VisitFormModal } from './components/VisitFormModal';
import { PatientDetailDrawer } from './components/PatientDetailDrawer';

const TABS = [
  { id: 'antrean', label: 'Antrean Aktif', Icon: ClipboardList },
  { id: 'pasien', label: 'Pasien & Riwayat', Icon: Users },
];

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [petugas, setPetugas] = useState(null);

  const [activeTab, setActiveTab] = useState('antrean');
  const [antrean, setAntrean] = useState([]);
  const [ringkasan, setRingkasan] = useState({
    total_aktif: 0,
    darurat: 0,
    menunggu: 0,
    diperiksa: 0,
  });
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [queueError, setQueueError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [preselectedPatient, setPreselectedPatient] = useState(null);
  const [drawerHewanId, setDrawerHewanId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? '' : curr));
    }, 3400);
  }, []);

  const loadAntrean = useCallback(async () => {
    setLoadingQueue(true);
    setQueueError('');
    try {
      const res = await api.listAntrean();
      setAntrean(res.data || []);
      setRingkasan(
        res.ringkasan || { total_aktif: 0, darurat: 0, menunggu: 0, diperiksa: 0 }
      );
    } catch (err) {
      if (err.status === 401) {
        setPetugas(null);
      } else {
        setQueueError(err.message || 'Gagal memuat antrean aktif.');
      }
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  // Cek sesi petugas saat aplikasi dibuka
  useEffect(() => {
    api
      .me()
      .then((res) => {
        setPetugas(res.data.petugas);
      })
      .catch(() => {
        setPetugas(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  useEffect(() => {
    if (petugas) {
      loadAntrean();
    }
  }, [petugas, loadAntrean]);

  async function handleUpdateStatus(id, nextStatus) {
    setBusyId(id);
    try {
      await api.updateStatusKunjungan(id, nextStatus);
      await loadAntrean();
      const labels = {
        menunggu: 'Status dikembalikan ke Menunggu.',
        diperiksa: 'Pasien masuk ruang pemeriksaan.',
        selesai: 'Kunjungan selesai dan dipindahkan ke riwayat pasien.',
        batal: 'Kunjungan ditandai batal dan tetap tercatat di riwayat pasien.',
      };
      showToast(labels[nextStatus] || 'Status kunjungan diperbarui.');
    } catch (err) {
      if (err.status === 401) {
        setPetugas(null);
      } else {
        setQueueError(err.message || 'Gagal memperbarui status kunjungan.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setPetugas(null);
      setAntrean([]);
      setDrawerHewanId(null);
      setVisitModalOpen(false);
    }
  }

  function handleOpenVisitFor(patient = null) {
    setDrawerHewanId(null);
    setPreselectedPatient(patient);
    setVisitModalOpen(true);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F4FAF9] flex items-center justify-center">
        <p className="text-sm font-medium text-[#475569]">Memeriksa sesi petugas...</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {!petugas ? (
        <LoginView
          onSuccess={(loggedIn) => {
            setPetugas(loggedIn);
            setActiveTab('antrean');
          }}
        />
      ) : (
        <div className="min-h-screen bg-[#F4FAF9] text-[#134E4A] flex flex-col">
          {/* Header Navigasi Utama */}
          <header className="sticky top-0 z-30 border-b border-[#D3EAE6] bg-white/95 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                  <Stethoscope className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="font-display text-lg text-[#0F172A] leading-tight">
                    Klinik Hewan
                  </h1>
                  <p className="text-xs text-[#475569]">
                    {petugas.nama_lengkap} · <span className="capitalize">{petugas.peran}</span>
                  </p>
                </div>
              </div>

              {/* Tab Navigasi dengan Framer Motion Shared Layout */}
              <LayoutGroup>
                <nav
                  aria-label="Navigasi ruang kerja"
                  className="flex items-center gap-1 rounded-xl border border-[#D3EAE6] bg-[#F4FAF9] p-1"
                >
                  {TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    const Icon = tab.Icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                          active ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#134E4A]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="activeNavTab"
                            transition={transitions.spring}
                            className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-[#D3EAE6]"
                          />
                        )}
                        <Icon className="relative z-10 h-4 w-4" aria-hidden="true" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </LayoutGroup>

              {/* Aksi Utama & Keluar */}
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  transition={transitions.snappy}
                  onClick={() => handleOpenVisitFor(null)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#115E59]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Daftar Kunjungan</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={handleLogout}
                  aria-label="Keluar dari akun petugas"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D3EAE6] bg-white px-3 text-sm font-semibold text-[#475569] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Keluar</span>
                </motion.button>
              </div>
            </div>
          </header>

          {/* Pemberitahuan Toast Aksi */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={transitions.snappy}
                className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-xl border border-[#99F6E4] bg-[#134E4A] px-4 py-3 text-sm font-medium text-white shadow-lg"
              >
                <CheckCircle2 className="h-4 w-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
                <span>{toastMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Konten Utama */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            <AnimatePresence mode="wait">
              {activeTab === 'antrean' ? (
                <motion.div
                  key="tab-antrean"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={transitions.smooth}
                >
                  <QueuePanel
                    antrean={antrean}
                    ringkasan={ringkasan}
                    loading={loadingQueue}
                    error={queueError}
                    busyId={busyId}
                    onRefresh={loadAntrean}
                    onUpdateStatus={handleUpdateStatus}
                    onOpenPatient={(hewanId) => setDrawerHewanId(hewanId)}
                    onOpenNewVisit={() => handleOpenVisitFor(null)}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="tab-pasien"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={transitions.smooth}
                >
                  <PatientsPanel
                    onOpenDetail={(hewanId) => setDrawerHewanId(hewanId)}
                    onRegisterVisit={(pet) => handleOpenVisitFor(pet)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <footer className="border-t border-[#D3EAE6] bg-white/70 py-4 text-center text-xs text-[#64748B]">
            Klinik Hewan · PMI 1326 Pemrograman API · Data kunjungan tidak dihapus demi jejak audit riwayat
          </footer>

          {/* Modal Pendaftaran Kunjungan + AI OmniRoute */}
          <VisitFormModal
            open={visitModalOpen}
            preselectedPatient={preselectedPatient}
            onClose={() => setVisitModalOpen(false)}
            onSaved={() => {
              setVisitModalOpen(false);
              setActiveTab('antrean');
              loadAntrean();
              showToast('Kunjungan baru berhasil masuk antrean.');
            }}
          />

          {/* Drawer Riwayat Lengkap Pasien */}
          <PatientDetailDrawer
            hewanId={drawerHewanId}
            onClose={() => setDrawerHewanId(null)}
            onRegisterVisit={(pet) => handleOpenVisitFor(pet)}
          />
        </div>
      )}
    </MotionConfig>
  );
}
