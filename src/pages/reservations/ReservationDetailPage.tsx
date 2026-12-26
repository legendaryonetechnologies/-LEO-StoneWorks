import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, CheckCircle2, RotateCcw, PauseCircle } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { formatArea, formatDate, formatDateTime, round2 } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, PageHeader } from '@/components/common/overlays';

export const ReservationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { db, consumeReservation, releaseReservation, holdReservation, pushToast } =
    useStoneWorksStore();

  const rsv = db.reservations.find((r) => r.id === id);
  const [consumeInput, setConsumeInput] = useState(
    rsv ? String(round2(Math.max(0, rsv.reservedAreaSqFt - rsv.consumedAreaSqFt))) : '0'
  );

  if (!rsv) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Reservation not found"
        description="This reservation record could not be located."
        action={<Button onClick={() => navigate('/reservations')}>Back to Reservations</Button>}
      />
    );
  }

  const slab = db.slabs.find((s) => s.id === rsv.slabId);
  const lot = db.sourceLots.find((l) => l.id === rsv.sourceLotId);
  const cust = rsv.customerId ? db.customers.find((c) => c.id === rsv.customerId) : undefined;
  const est = rsv.estimateId ? db.estimates.find((e) => e.id === rsv.estimateId) : undefined;
  const remainingOnRsv = round2(Math.max(0, rsv.reservedAreaSqFt - rsv.consumedAreaSqFt));
  const movements = db.stockMovements.filter((m) => m.reservationId === rsv.id);

  const handleConsume = () => {
    const res = consumeReservation(rsv.id, Number(consumeInput), undefined, `Consumed from ${rsv.refId}`);
    if (!res.ok) pushToast({ title: res.error || 'Cannot consume', variant: 'error' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link to="/reservations" className="inline-flex items-center gap-1 text-xs font-medium text-graphite-500 hover:text-bronze-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Reservations
        </Link>
      </div>

      <PageHeader
        title={`${rsv.refId} — ${slab?.slabId ?? 'Slab'}`}
        subtitle={`Reference: ${rsv.reservationReference} · Hold until ${formatDate(rsv.reservedUntil)}`}
        actions={
          <>
            <StatusBadge status={rsv.status} />
            {rsv.status === 'active' && (
              <Button variant="outline" size="sm" onClick={() => holdReservation(rsv.id, 'Manual hold')}>
                <PauseCircle className="h-3.5 w-3.5" /> Place Hold
              </Button>
            )}
            {(rsv.status === 'active' || rsv.status === 'held') && (
              <Button variant="outline" size="sm" onClick={() => releaseReservation(rsv.id, 'Released from detail')}>
                <RotateCcw className="h-3.5 w-3.5" /> Release Area
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Full Slab Area', formatArea(rsv.fullAreaSqFt)],
              ['Reserved Area', formatArea(rsv.reservedAreaSqFt)],
              ['Consumed Area', formatArea(rsv.consumedAreaSqFt)],
              ['Unconsumed Hold', formatArea(remainingOnRsv)],
            ].map(([label, val]) => (
              <div key={label} className="rounded-xl border border-sandstone-200 bg-white p-3.5 dark:border-graphite-800 dark:bg-graphite-900">
                <div className="text-[11px] text-graphite-500">{label}</div>
                <div className="mt-1 font-mono text-base font-bold text-graphite-900 dark:text-sandstone-50">{val}</div>
              </div>
            ))}
          </div>

          {rsv.status === 'active' && remainingOnRsv > 0 && (
            <div className="rounded-xl border border-bronze-200 bg-bronze-50/70 p-4 dark:border-bronze-800/60 dark:bg-bronze-950/20">
              <h3 className="text-sm font-semibold mb-2">Consume Reserved Area</h3>
              <p className="text-xs text-graphite-600 dark:text-graphite-300 mb-3">
                Atomically deducts consumed area from this reservation and updates the slab ledger.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <Field label={`Amount (max ${remainingOnRsv} sq.ft)`}>
                  <input
                    type="number"
                    min="0.1"
                    max={remainingOnRsv}
                    step="0.1"
                    value={consumeInput}
                    onChange={(e) => setConsumeInput(e.target.value)}
                    className={`${inputClass} w-40 font-mono`}
                  />
                </Field>
                <Button size="sm" onClick={handleConsume}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Record Consumption
                </Button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
            <h3 className="text-sm font-semibold mb-3">Movement History</h3>
            {movements.length === 0 ? (
              <p className="text-xs text-graphite-500">No linked movement entries.</p>
            ) : (
              <div className="divide-y divide-sandstone-100 dark:divide-graphite-800 text-xs">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium capitalize">{m.type.replace('_', ' ')} — {m.reason}</div>
                      <div className="text-[11px] text-graphite-500">{m.actorName} · {formatDateTime(m.createdAt)}</div>
                    </div>
                    <span className="font-mono font-semibold">{m.areaDeltaSqFt} sq.ft</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-2.5 text-xs h-fit">
          <h3 className="text-sm font-semibold">Links &amp; Details</h3>
          <div className="flex justify-between">
            <span className="text-graphite-500">Slab</span>
            {slab ? <Link to={`/catalogue/${slab.id}`} className="font-mono font-semibold text-bronze-700 hover:underline">{slab.slabId}</Link> : '—'}
          </div>
          <div className="flex justify-between"><span className="text-graphite-500">Source Lot</span><span className="font-mono">{lot?.lotCode ?? '—'}</span></div>
          <div className="flex justify-between"><span className="text-graphite-500">Customer</span><span>{cust?.name ?? '—'}</span></div>
          <div className="flex justify-between">
            <span className="text-graphite-500">Estimate</span>
            {est ? <Link to={`/estimates/${est.id}`} className="font-mono text-bronze-700 hover:underline">{est.refId}</Link> : '—'}
          </div>
          <div className="flex justify-between"><span className="text-graphite-500">Yard Location</span><span>{rsv.location}</span></div>
          <div className="flex justify-between"><span className="text-graphite-500">Reason</span><span>{rsv.movementReason}</span></div>
          {rsv.notes && <p className="border-t border-sandstone-200 pt-2 text-[11px] text-graphite-500 dark:border-graphite-800">{rsv.notes}</p>}
        </div>
      </div>
    </div>
  );
};
