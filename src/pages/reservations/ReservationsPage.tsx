import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, BookmarkCheck, Eye, RotateCcw, ArrowRightLeft } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { getSlabStockSummary } from '@/lib/selectors';
import { formatArea, formatDate, formatDateTime } from '@/lib/utils';
import { exportToCsv } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';

export const ReservationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedSlabId = searchParams.get('slab') || '';

  const { db, addReservation, releaseReservation, pushToast } = useStoneWorksStore();
  const canCreate = can(db.activeRole, 'reservations', 'create');
  const canUpdate = can(db.activeRole, 'reservations', 'update');

  const [tab, setTab] = useState<'reservations' | 'movements' | 'capacity'>('reservations');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(Boolean(preselectedSlabId));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.reservations
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (q) {
          const sl = db.slabs.find((s) => s.id === r.slabId);
          return (
            r.refId.toLowerCase().includes(q) ||
            r.reservationReference.toLowerCase().includes(q) ||
            r.location.toLowerCase().includes(q) ||
            sl?.slabId.toLowerCase().includes(q) ||
            sl?.colourPattern.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.reservations, db.slabs, search, statusFilter]);

  const handleExport = () => {
    exportToCsv(
      'leo-stoneworks-reservations.csv',
      filtered.map((r) => {
        const sl = db.slabs.find((s) => s.id === r.slabId);
        const lot = db.sourceLots.find((l) => l.id === r.sourceLotId);
        return {
          Ref: r.refId,
          Slab: sl?.slabId ?? '—',
          Lot: lot?.lotCode ?? '—',
          'Full Area (sq.ft)': r.fullAreaSqFt,
          'Reserved (sq.ft)': r.reservedAreaSqFt,
          'Consumed (sq.ft)': r.consumedAreaSqFt,
          'Remaining (sq.ft)': r.remainingAreaSqFt,
          Location: r.location,
          Reference: r.reservationReference,
          Status: r.status,
          Reason: r.movementReason,
        };
      })
    );
    pushToast({ title: `Exported ${filtered.length} reservations`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Slab Reservation & Stock"
        subtitle="Allocate slab area with atomic over-reservation and double-consumption protection."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Reserve Slab Area
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-sandstone-300 bg-white p-0.5 dark:border-graphite-700 dark:bg-graphite-900">
          {([
            ['reservations', `Reservations (${db.reservations.length})`],
            ['capacity', 'Slab Stock Capacity'],
            ['movements', `Movement Ledger (${db.stockMovements.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === key
                  ? 'bg-graphite-900 text-white dark:bg-bronze-600'
                  : 'text-graphite-600 hover:text-graphite-900 dark:text-sandstone-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'reservations' && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search slab, ref or bay…"
                className={`${inputClass} pl-8 py-1 text-xs w-52`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="held">Held</option>
              <option value="consumed">Consumed</option>
              <option value="released">Released</option>
            </select>
          </div>
        )}
      </div>

      {tab === 'reservations' && (
        filtered.length === 0 ? (
          <EmptyState
            icon={<BookmarkCheck className="h-5 w-5" />}
            title="No reservations match your filter"
            description="Reserve available area on any slab from the button above."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
                <tr>
                  <th className="px-3.5 py-2.5">Ref ID</th>
                  <th className="px-3.5 py-2.5">Slab</th>
                  <th className="px-3.5 py-2.5">Lot</th>
                  <th className="px-3.5 py-2.5 text-right">Full Area</th>
                  <th className="px-3.5 py-2.5 text-right">Reserved</th>
                  <th className="px-3.5 py-2.5 text-right">Consumed</th>
                  <th className="px-3.5 py-2.5 text-right">Remaining</th>
                  <th className="px-3.5 py-2.5">Location</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Updated</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {filtered.map((r) => {
                  const sl = db.slabs.find((s) => s.id === r.slabId);
                  const lot = db.sourceLots.find((l) => l.id === r.sourceLotId);
                  return (
                    <tr key={r.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                        <Link to={`/reservations/${r.id}`} className="hover:underline">{r.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {sl ? (
                          <Link to={`/catalogue/${sl.id}`} className="hover:underline">
                            <span className="font-mono font-medium">{sl.slabId}</span>{' '}
                            <span className="text-graphite-500">({sl.colourPattern})</span>
                          </Link>
                        ) : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono">{lot?.lotCode ?? '—'}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono">{r.fullAreaSqFt}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-bronze-700 dark:text-bronze-300">{r.reservedAreaSqFt}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono">{r.consumedAreaSqFt}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{r.remainingAreaSqFt}</td>
                      <td className="px-3.5 py-2.5">{r.location}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={r.status} /></td>
                      <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDate(r.updatedAt)}</td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex justify-end gap-1">
                          <Link to={`/reservations/${r.id}`}>
                            <Button variant="ghost" size="icon" title="Open"><Eye className="h-3.5 w-3.5" /></Button>
                          </Link>
                          {canUpdate && (r.status === 'active' || r.status === 'held') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Release reservation"
                              onClick={() => releaseReservation(r.id, 'Released from ledger')}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'capacity' && (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Slab</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5 text-right">Full Area</th>
                <th className="px-3.5 py-2.5 text-right">Active Reserved</th>
                <th className="px-3.5 py-2.5 text-right">Consumed</th>
                <th className="px-3.5 py-2.5 text-right">Remaining Free</th>
                <th className="px-3.5 py-2.5 w-44">Utilization</th>
                <th className="px-3.5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {db.slabs.filter((s) => s.status !== 'archived').map((s) => {
                const st = getSlabStockSummary(s, db.reservations);
                const pct = st.fullAreaSqFt > 0
                  ? Math.min(100, Math.round(((st.consumedAreaSqFt + st.activeReservedSqFt) / st.fullAreaSqFt) * 100))
                  : 0;
                return (
                  <tr key={s.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5">
                      <Link to={`/catalogue/${s.id}`} className="font-mono font-semibold text-bronze-700 hover:underline dark:text-bronze-300">
                        {s.slabId}
                      </Link>{' '}
                      <span className="text-graphite-500">{s.colourPattern}</span>
                    </td>
                    <td className="px-3.5 py-2.5">{s.stoneCategory}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{formatArea(st.fullAreaSqFt)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-bronze-700 dark:text-bronze-300">{formatArea(st.activeReservedSqFt)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{formatArea(st.consumedAreaSqFt)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">{formatArea(st.remainingAvailableSqFt)}</td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-sandstone-200 overflow-hidden dark:bg-graphite-800">
                          <div className="h-full bg-bronze-500" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono text-[10px] w-8 text-right">{pct}%</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={s.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'movements' && (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Type</th>
                <th className="px-3.5 py-2.5">Slab</th>
                <th className="px-3.5 py-2.5">Reference</th>
                <th className="px-3.5 py-2.5">Reason</th>
                <th className="px-3.5 py-2.5 text-right">Area Delta</th>
                <th className="px-3.5 py-2.5">Actor</th>
                <th className="px-3.5 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {db.stockMovements.map((m) => {
                const sl = db.slabs.find((s) => s.id === m.slabId);
                return (
                  <tr key={m.id}>
                    <td className="px-3.5 py-2.5 capitalize font-medium flex items-center gap-1.5">
                      <ArrowRightLeft className="h-3 w-3 text-bronze-500" />
                      {m.type.replace('_', ' ')}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono">{sl?.slabId ?? m.slabId}</td>
                    <td className="px-3.5 py-2.5 font-mono text-graphite-500">{m.referenceId}</td>
                    <td className="px-3.5 py-2.5">{m.reason}</td>
                    <td className={`px-3.5 py-2.5 text-right font-mono font-semibold ${m.areaDeltaSqFt >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-bronze-700 dark:text-bronze-300'}`}>
                      {m.areaDeltaSqFt > 0 ? `+${m.areaDeltaSqFt}` : m.areaDeltaSqFt} sq.ft
                    </td>
                    <td className="px-3.5 py-2.5">{m.actorName}</td>
                    <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {createOpen && (
        <CreateReservationModal
          open={createOpen}
          initialSlabId={preselectedSlabId}
          onClose={() => setCreateOpen(false)}
          onSave={(payload) => {
            const res = addReservation(payload);
            if (res.ok) setCreateOpen(false);
            return res;
          }}
        />
      )}
    </div>
  );
};

const CreateReservationModal: React.FC<{
  open: boolean;
  initialSlabId?: string;
  onClose: () => void;
  onSave: (payload: {
    slabId: string;
    estimateId?: string;
    customerId?: string;
    reservedAreaSqFt: number;
    location: string;
    reservationReference: string;
    movementReason: string;
    reservedUntil: string;
    notes?: string;
  }) => { ok: boolean; error?: string };
}> = ({ open, initialSlabId, onClose, onSave }) => {
  const { db } = useStoneWorksStore();
  const eligibleSlabs = db.slabs.filter((s) => s.status !== 'archived' && s.status !== 'rejected');
  const [slabId, setSlabId] = useState(initialSlabId || eligibleSlabs[0]?.id || '');
  const selectedSlab = db.slabs.find((s) => s.id === slabId);
  const stock = selectedSlab ? getSlabStockSummary(selectedSlab, db.reservations) : null;

  const [area, setArea] = useState('15');
  const [customerId, setCustomerId] = useState(db.customers[0]?.id || '');
  const [estimateId, setEstimateId] = useState('');
  const [location, setLocation] = useState(selectedSlab?.yardLocation || db.settings.dictionaries.yardLocations[0]);
  const [ref, setRef] = useState('MANUAL-HOLD');
  const [reason, setReason] = useState('Customer slab allocation');
  const [reservedUntil, setReservedUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const n = Number(area);
    if (!slabId) return setError('Select a slab.');
    if (!Number.isFinite(n) || n <= 0) return setError('Enter a positive area to reserve.');
    const res = onSave({
      slabId,
      customerId: customerId || undefined,
      estimateId: estimateId || undefined,
      reservedAreaSqFt: n,
      location,
      reservationReference: ref.trim() || 'MANUAL-HOLD',
      movementReason: reason.trim() || 'Manual reservation',
      reservedUntil,
    });
    if (!res.ok) setError(res.error || 'Could not reserve slab area.');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reserve Slab Area"
      subtitle="Prevents over-reservation beyond remaining unallocated slab area."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}>Confirm Reservation</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <Field label="Select Slab" required>
          <select
            value={slabId}
            onChange={(e) => {
              const sid = e.target.value;
              setSlabId(sid);
              const s = db.slabs.find((x) => x.id === sid);
              if (s) setLocation(s.yardLocation);
            }}
            className={inputClass}
          >
            {eligibleSlabs.map((s) => {
              const st = getSlabStockSummary(s, db.reservations);
              return (
                <option key={s.id} value={s.id}>
                  {s.slabId} — {s.colourPattern} (Free: {st.remainingAvailableSqFt} sq.ft)
                </option>
              );
            })}
          </select>
        </Field>
        {stock && (
          <div className="rounded-lg bg-sandstone-100 px-3 py-2 text-xs flex flex-wrap justify-between gap-2 dark:bg-graphite-950/60">
            <span>Full: <strong>{stock.fullAreaSqFt}</strong> sq.ft</span>
            <span>Reserved: <strong>{stock.activeReservedSqFt}</strong> sq.ft</span>
            <span>Consumed: <strong>{stock.consumedAreaSqFt}</strong> sq.ft</span>
            <span className="text-emerald-700 dark:text-emerald-400">Available: <strong>{stock.remainingAvailableSqFt}</strong> sq.ft</span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area to Reserve (sq.ft)" required>
            <input type="number" min="0.1" step="0.5" value={area} onChange={(e) => setArea(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Hold Until" required>
            <input type="date" value={reservedUntil} onChange={(e) => setReservedUntil(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Customer">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
              <option value="">(None)</option>
              {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Linked Estimate">
            <select value={estimateId} onChange={(e) => setEstimateId(e.target.value)} className={inputClass}>
              <option value="">(None)</option>
              {db.estimates.filter((e) => e.status !== 'archived').map((e) => (
                <option key={e.id} value={e.id}>{e.refId}</option>
              ))}
            </select>
          </Field>
          <Field label="Reference Tag" required>
            <input value={ref} onChange={(e) => setRef(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Yard Location" required>
            <select value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass}>
              {db.settings.dictionaries.yardLocations.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Movement Reason" required>
          <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
        </Field>
      </div>
    </Modal>
  );
};
