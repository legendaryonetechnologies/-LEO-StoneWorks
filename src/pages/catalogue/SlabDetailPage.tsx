import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookmarkPlus, Copy, AlertTriangle, CheckCircle2, Ban, Archive } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { getSlabStockSummary } from '@/lib/selectors';
import { can } from '@/lib/permissions';
import {
  convertFromInches,
  formatArea,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, PageHeader } from '@/components/common/overlays';

export const SlabDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { db, duplicateSlab, setSlabStatus } = useStoneWorksStore();

  const slab = db.slabs.find((s) => s.id === id);
  if (!slab) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Slab not found"
        description="This slab record may have been removed or the link is invalid."
        action={<Button onClick={() => navigate('/catalogue')}>Back to Catalogue</Button>}
      />
    );
  }

  const stock = getSlabStockSummary(slab, db.reservations);
  const lot = db.sourceLots.find((l) => l.id === slab.sourceLotId);
  const supplier = lot ? db.suppliers.find((s) => s.id === lot.supplierId) : undefined;
  const branch = db.settings.branches.find((b) => b.id === slab.branchId);
  const linkedReservations = db.reservations.filter((r) => r.slabId === slab.id);
  const linkedJobs = db.jobs.filter((j) => j.slabIds.includes(slab.id));
  const movements = db.stockMovements.filter((m) => m.slabId === slab.id);

  const canUpdate = can(db.activeRole, 'catalogue', 'update');

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link to="/catalogue" className="inline-flex items-center gap-1 text-xs font-medium text-graphite-500 hover:text-bronze-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalogue
        </Link>
      </div>

      <PageHeader
        title={`${slab.slabId} — ${slab.colourPattern}`}
        subtitle={`${slab.stoneCategory} · ${slab.grade} Grade · ${slab.finishLabel} Label · ${branch?.name ?? '—'}`}
        actions={
          <>
            <StatusBadge status={slab.status} />
            <Button variant="outline" size="sm" onClick={() => navigate(`/reservations?slab=${slab.id}`)}>
              <BookmarkPlus className="h-3.5 w-3.5" /> Reserve Area
            </Button>
            {can(db.activeRole, 'catalogue', 'create') && (
              <Button variant="outline" size="sm" onClick={() => duplicateSlab(slab.id)}>
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </Button>
            )}
            {canUpdate && slab.status !== 'held' && slab.status !== 'archived' && (
              <Button variant="outline" size="sm" onClick={() => setSlabStatus(slab.id, 'held', 'Placed on manual hold')}>
                <AlertTriangle className="h-3.5 w-3.5" /> Hold
              </Button>
            )}
            {canUpdate && slab.status !== 'available' && slab.consumedAreaSqFt === 0 && (
              <Button variant="outline" size="sm" onClick={() => setSlabStatus(slab.id, 'available', 'Released to available')}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Available
              </Button>
            )}
            {canUpdate && slab.status !== 'rejected' && slab.status !== 'archived' && (
              <Button variant="outline" size="sm" onClick={() => setSlabStatus(slab.id, 'rejected', 'Rejected on manual inspection')}>
                <Ban className="h-3.5 w-3.5" /> Reject
              </Button>
            )}
            {can(db.activeRole, 'catalogue', 'archive') && slab.status !== 'archived' && (
              <Button variant="outline" size="sm" onClick={() => setSlabStatus(slab.id, 'archived', 'Archived')}>
                <Archive className="h-3.5 w-3.5" /> Archive
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Image & Specifications */}
        <div className="lg:col-span-2 space-y-4">
          <div className="overflow-hidden rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
            <img src={slab.imageUrl} alt={slab.colourPattern} className="w-full max-h-[380px] object-cover" />
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-sandstone-200 dark:divide-graphite-800 border-t border-sandstone-200 dark:border-graphite-800">
              {(['in', 'ft', 'cm', 'm'] as const).map((u) => (
                <div key={u} className="p-3 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-graphite-400">Dimensions ({u})</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold">
                    {convertFromInches(slab.lengthIn, u)} × {convertFromInches(slab.widthIn, u)} {u}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Reservations & Jobs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
              <h3 className="text-sm font-semibold mb-3">Linked Reservations ({linkedReservations.length})</h3>
              {linkedReservations.length === 0 ? (
                <p className="text-xs text-graphite-500">No reservations linked to this slab yet.</p>
              ) : (
                <div className="space-y-2">
                  {linkedReservations.map((r) => (
                    <Link
                      key={r.id}
                      to={`/reservations/${r.id}`}
                      className="flex items-center justify-between rounded-lg border border-sandstone-200 px-3 py-2 text-xs hover:border-bronze-400 dark:border-graphite-800"
                    >
                      <div>
                        <div className="font-mono font-semibold text-bronze-700 dark:text-bronze-300">{r.refId}</div>
                        <div className="text-[11px] text-graphite-500">{r.reservedAreaSqFt} sq.ft · {r.reservationReference}</div>
                      </div>
                      <StatusBadge status={r.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
              <h3 className="text-sm font-semibold mb-3">Linked Workshop Jobs ({linkedJobs.length})</h3>
              {linkedJobs.length === 0 ? (
                <p className="text-xs text-graphite-500">Not assigned to any workshop job yet.</p>
              ) : (
                <div className="space-y-2">
                  {linkedJobs.map((j) => (
                    <Link
                      key={j.id}
                      to={`/workshop/${j.id}`}
                      className="flex items-center justify-between rounded-lg border border-sandstone-200 px-3 py-2 text-xs hover:border-bronze-400 dark:border-graphite-800"
                    >
                      <div>
                        <div className="font-mono font-semibold text-bronze-700 dark:text-bronze-300">{j.refId}</div>
                        <div className="text-[11px] text-graphite-500">Due {formatDate(j.estimatedDate)} · Used {j.actualUsedAreaSqFt} sq.ft</div>
                      </div>
                      <StatusBadge status={j.stage} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Movement Ledger */}
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
            <h3 className="text-sm font-semibold mb-3">Stock Movement History</h3>
            {movements.length === 0 ? (
              <p className="text-xs text-graphite-500">No stock movements recorded.</p>
            ) : (
              <div className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2 text-xs gap-3">
                    <div>
                      <div className="font-medium capitalize">{m.type.replace('_', ' ')} — <span className="font-mono text-graphite-500">{m.referenceId}</span></div>
                      <div className="text-[11px] text-graphite-500">{m.reason} · {m.actorName}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono font-semibold ${m.areaDeltaSqFt >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-bronze-700 dark:text-bronze-300'}`}>
                        {m.areaDeltaSqFt > 0 ? `+${m.areaDeltaSqFt}` : m.areaDeltaSqFt} sq.ft
                      </div>
                      <div className="text-[10px] text-graphite-400">{formatDateTime(m.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Reconciliation Summary */}
        <div className="space-y-4">
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
            <h3 className="text-sm font-semibold">Area Reconciliation</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-graphite-500">Full Slab Area</span>
                <span className="font-mono font-semibold">{formatArea(stock.fullAreaSqFt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-graphite-500">Active Reserved</span>
                <span className="font-mono font-semibold text-bronze-700 dark:text-bronze-300">−{formatArea(stock.activeReservedSqFt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-graphite-500">Consumed in Jobs</span>
                <span className="font-mono font-semibold text-rose-700 dark:text-rose-400">−{formatArea(stock.consumedAreaSqFt)}</span>
              </div>
              <div className="flex justify-between border-t border-sandstone-200 pt-2 dark:border-graphite-800">
                <span className="font-semibold">Remaining Available</span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {formatArea(stock.remainingAvailableSqFt)}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-graphite-500">
                <span>Offcuts Logged (separately)</span>
                <span className="font-mono">{formatArea(stock.offcutRecoveredSqFt)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-2.5 text-xs">
            <h3 className="text-sm font-semibold">Metadata &amp; Lineage</h3>
            <div className="flex justify-between"><span className="text-graphite-500">Rate</span><span className="font-semibold">{formatCurrency(slab.ratePerSqFt)} / sq.ft</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Full Slab Value</span><span className="font-semibold">{formatCurrency(slab.ratePerSqFt * slab.calculatedAreaSqFt)}</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Thickness</span><span className="font-mono">{slab.thicknessMm} mm</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Source Lot</span><span className="font-mono">{lot?.lotCode ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Supplier</span><span>{supplier?.name ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Yard Location</span><span>{slab.yardLocation}</span></div>
            <div className="flex justify-between"><span className="text-graphite-500">Updated</span><span>{formatDate(slab.updatedAt)}</span></div>
            {slab.notes && (
              <div className="border-t border-sandstone-200 pt-2 text-[11px] text-graphite-600 dark:border-graphite-800 dark:text-graphite-300">
                {slab.notes}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
