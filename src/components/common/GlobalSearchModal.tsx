import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Layers,
  FileSpreadsheet,
  BookmarkCheck,
  Hammer,
  Truck,
  ReceiptIndianRupee,
  X,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';

export const GlobalSearchModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { db } = useStoneWorksStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{
      id: string;
      group: string;
      title: string;
      subtitle: string;
      to: string;
      icon: React.ReactNode;
    }> = [];

    const match = (...parts: Array<string | undefined>) =>
      !q || parts.some((p) => p?.toLowerCase().includes(q));

    for (const s of db.slabs.slice(0, 60)) {
      if (match(s.slabId, s.colourPattern, s.stoneCategory, s.yardLocation)) {
        out.push({
          id: `s_${s.id}`,
          group: 'Slabs',
          title: `${s.slabId} — ${s.colourPattern}`,
          subtitle: `${s.stoneCategory} · ${s.thicknessMm}mm · ${s.calculatedAreaSqFt} sq.ft`,
          to: `/catalogue/${s.id}`,
          icon: <Layers className="h-4 w-4 text-bronze-600" />,
        });
      }
    }

    for (const e of db.estimates.slice(0, 40)) {
      const cust = db.customers.find((c) => c.id === e.customerId)?.name;
      if (match(e.refId, cust, e.notes)) {
        out.push({
          id: `e_${e.id}`,
          group: 'Estimates',
          title: `${e.refId} — ${cust ?? 'Customer'}`,
          subtitle: `${e.totalAreaSqFt} sq.ft · ${e.status.replace('_', ' ')}`,
          to: `/estimates/${e.id}`,
          icon: <FileSpreadsheet className="h-4 w-4 text-sky-600" />,
        });
      }
    }

    for (const r of db.reservations.slice(0, 40)) {
      const slab = db.slabs.find((s) => s.id === r.slabId);
      if (match(r.refId, r.reservationReference, slab?.slabId, r.location)) {
        out.push({
          id: `r_${r.id}`,
          group: 'Reservations',
          title: `${r.refId} — ${slab?.slabId ?? 'Slab'}`,
          subtitle: `${r.reservedAreaSqFt} sq.ft · ${r.status}`,
          to: `/reservations/${r.id}`,
          icon: <BookmarkCheck className="h-4 w-4 text-amber-600" />,
        });
      }
    }

    for (const j of db.jobs.slice(0, 40)) {
      const cust = db.customers.find((c) => c.id === j.customerId)?.name;
      if (match(j.refId, cust, j.notes, j.stage)) {
        out.push({
          id: `j_${j.id}`,
          group: 'Workshop Jobs',
          title: `${j.refId} — ${cust ?? 'Customer'}`,
          subtitle: `${j.stage.replace(/_/g, ' ')} · Due ${j.estimatedDate}`,
          to: `/workshop/${j.id}`,
          icon: <Hammer className="h-4 w-4 text-emerald-600" />,
        });
      }
    }

    for (const d of db.dispatches.slice(0, 30)) {
      if (match(d.refId, d.finishedPiecesLabel, d.deliveryCity, d.deliveryAddressLabel)) {
        out.push({
          id: `d_${d.id}`,
          group: 'Quality & Dispatch',
          title: `${d.refId} — ${d.finishedPiecesLabel}`,
          subtitle: `${d.deliveryCity} · ${d.dispatchStatus.replace(/_/g, ' ')}`,
          to: `/dispatch/${d.id}`,
          icon: <Truck className="h-4 w-4 text-indigo-600" />,
        });
      }
    }

    for (const inv of db.invoices.slice(0, 30)) {
      const cust = db.customers.find((c) => c.id === inv.customerId)?.name;
      if (match(inv.refId, cust)) {
        out.push({
          id: `i_${inv.id}`,
          group: 'Accounts',
          title: `${inv.refId} — ${cust ?? 'Customer'}`,
          subtitle: `Invoice · ${inv.status}`,
          to: `/accounts`,
          icon: <ReceiptIndianRupee className="h-4 w-4 text-bronze-500" />,
        });
      }
    }

    return out.slice(0, 18);
  }, [query, db]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-graphite-950/60 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-xl border border-sandstone-300 bg-white shadow-2xl overflow-hidden dark:border-graphite-700 dark:bg-graphite-900">
        <div className="flex items-center gap-2.5 border-b border-sandstone-200 px-4 py-3 dark:border-graphite-800">
          <Search className="h-4 w-4 text-graphite-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) {
                navigate(results[0].to);
                onClose();
              }
            }}
            placeholder="Search slabs, estimates, reservations, jobs, dispatches, invoices…"
            className="flex-1 bg-transparent text-sm text-graphite-900 placeholder:text-graphite-400 focus:outline-none dark:text-sandstone-100"
          />
          <button onClick={onClose} className="text-graphite-400 hover:text-graphite-700 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-sandstone-100 dark:divide-graphite-800">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-graphite-500">
              No matching records found for “{query}”.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  navigate(item.to);
                  onClose();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sandstone-100/80 dark:hover:bg-graphite-800 transition-colors cursor-pointer"
              >
                <div className="shrink-0">{item.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-graphite-900 dark:text-sandstone-100">
                    {item.title}
                  </div>
                  <div className="truncate text-xs text-graphite-500 dark:text-graphite-400">
                    {item.subtitle}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-sandstone-200/70 px-1.5 py-0.5 text-[10px] font-medium text-graphite-600 dark:bg-graphite-800 dark:text-sandstone-300">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
        <div className="flex items-center justify-between border-t border-sandstone-200 bg-sandstone-50 px-4 py-1.5 text-[11px] text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
          <span>Enter to jump to first match</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
