import React from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Stethoscope,
  XCircle,
  CircleDashed,
} from 'lucide-react';

const URGENSI_CONFIG = {
  darurat: {
    label: 'Darurat',
    className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    Icon: AlertTriangle,
  },
  sedang: {
    label: 'Sedang',
    className: 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]',
    Icon: Clock,
  },
  rendah: {
    label: 'Rendah',
    className: 'bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]',
    Icon: CheckCircle2,
  },
};

const STATUS_CONFIG = {
  menunggu: {
    label: 'Menunggu',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
    Icon: CircleDashed,
  },
  diperiksa: {
    label: 'Diperiksa',
    className: 'bg-[#CCFBF1] text-[#115E59] border-[#5EEAD4]',
    Icon: Stethoscope,
  },
  selesai: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  batal: {
    label: 'Batal',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: XCircle,
  },
};

export function UrgensiBadge({ urgensi }) {
  const cfg = URGENSI_CONFIG[urgensi] || URGENSI_CONFIG.rendah;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.menunggu;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
