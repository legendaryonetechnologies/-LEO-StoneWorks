import type { Slab, SlabReservation, StoneWorksDatabase } from '@/types/domain';
import { isOverdue, round2 } from './utils';

export interface SlabStockSummary {
  slabId: string;
  fullAreaSqFt: number;
  activeReservedSqFt: number;
  consumedAreaSqFt: number;
  offcutRecoveredSqFt: number;
  remainingAvailableSqFt: number;
}

export function getSlabStockSummary(
  slab: Slab,
  reservations: SlabReservation[]
): SlabStockSummary {
  const activeReservedSqFt = round2(
    reservations
      .filter((r) => r.slabId === slab.id && (r.status === 'active' || r.status === 'held'))
      .reduce((acc, r) => acc + Math.max(0, r.reservedAreaSqFt - r.consumedAreaSqFt), 0)
  );
  const fullAreaSqFt = round2(slab.calculatedAreaSqFt);
  const consumedAreaSqFt = round2(slab.consumedAreaSqFt);
  const offcutRecoveredSqFt = round2(slab.offcutRecoveredSqFt);
  const remainingAvailableSqFt = round2(
    Math.max(0, fullAreaSqFt - consumedAreaSqFt - activeReservedSqFt)
  );

  return {
    slabId: slab.id,
    fullAreaSqFt,
    activeReservedSqFt,
    consumedAreaSqFt,
    offcutRecoveredSqFt,
    remainingAvailableSqFt,
  };
}

export interface DashboardMetrics {
  totalSlabs: number;
  availableSlabs: number;
  reservedSlabs: number;
  totalCatalogAreaSqFt: number;
  totalReservedAreaSqFt: number;
  totalAvailableAreaSqFt: number;
  activeJobs: number;
  overdueJobs: number;
  readyForQcJobs: number;
  totalOffcutSqFt: number;
  totalWastageSqFt: number;
  wastageRatioPercent: number;
  totalRevenue: number;
  totalCollected: number;
  totalReceivables: number;
  totalEstimatedCost: number;
  grossMarginAmount: number;
  grossMarginPercent: number;
  pendingEstimates: number;
  heldOrReworkCount: number;
  slabsByMaterial: Array<{ name: string; count: number; area: number }>;
  jobsByStage: Array<{ stage: string; label: string; count: number }>;
  materialTrend: Array<{ month: string; revenue: number; cost: number; margin: number }>;
}

const STAGE_LABELS: Record<string, string> = {
  queued: 'Queued',
  measuring: 'Measuring',
  in_progress: 'In Progress',
  finishing: 'Finishing',
  ready_for_qc: 'Ready for QC',
  rework: 'Rework',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function deriveDashboardMetrics(
  db: StoneWorksDatabase,
  branchFilter = 'all'
): DashboardMetrics {
  const slabs = db.slabs.filter(
    (s) => s.status !== 'archived' && (branchFilter === 'all' || s.branchId === branchFilter)
  );
  const slabIdSet = new Set(slabs.map((s) => s.id));
  const reservations = db.reservations.filter(
    (r) =>
      r.status !== 'archived' &&
      (branchFilter === 'all' || slabIdSet.has(r.slabId))
  );
  const jobs = db.jobs.filter(
    (j) => j.stage !== 'archived' && (branchFilter === 'all' || j.branchId === branchFilter)
  );
  const estimates = db.estimates.filter(
    (e) => e.status !== 'archived' && (branchFilter === 'all' || e.branchId === branchFilter)
  );
  const activeInvoices = db.invoices.filter(
    (inv) =>
      inv.status !== 'archived' &&
      inv.status !== 'voided' &&
      inv.status !== 'reversed' &&
      inv.status !== 'draft'
  );

  let totalCatalogAreaSqFt = 0;
  let totalReservedAreaSqFt = 0;
  let totalAvailableAreaSqFt = 0;
  let availableSlabs = 0;
  let reservedSlabs = 0;

  const byMatMap = new Map<string, { count: number; area: number }>();

  for (const s of slabs) {
    const stock = getSlabStockSummary(s, reservations);
    totalCatalogAreaSqFt += stock.fullAreaSqFt;
    totalReservedAreaSqFt += stock.activeReservedSqFt;
    totalAvailableAreaSqFt += stock.remainingAvailableSqFt;
    if (s.status === 'available' || s.status === 'partially_used') availableSlabs += 1;
    if (s.status === 'reserved' || stock.activeReservedSqFt > 0) reservedSlabs += 1;

    const prev = byMatMap.get(s.stoneCategory) ?? { count: 0, area: 0 };
    byMatMap.set(s.stoneCategory, {
      count: prev.count + 1,
      area: round2(prev.area + stock.fullAreaSqFt),
    });
  }

  const slabsByMaterial = Array.from(byMatMap.entries())
    .map(([name, val]) => ({ name, count: val.count, area: val.area }))
    .sort((a, b) => b.area - a.area);

  const stageCounts = new Map<string, number>();
  let activeJobs = 0;
  let overdueJobs = 0;
  let readyForQcJobs = 0;
  let totalOffcutSqFt = 0;
  let totalWastageSqFt = 0;
  let totalUsedSqFt = 0;

  for (const j of jobs) {
    if (j.stage !== 'completed' && j.stage !== 'cancelled') {
      activeJobs += 1;
      if (isOverdue(j.estimatedDate, false)) overdueJobs += 1;
    }
    if (j.stage === 'ready_for_qc') readyForQcJobs += 1;
    stageCounts.set(j.stage, (stageCounts.get(j.stage) ?? 0) + 1);
    totalOffcutSqFt += j.offcutAreaSqFt;
    totalWastageSqFt += j.wastageAreaSqFt;
    totalUsedSqFt += j.actualUsedAreaSqFt;
  }

  const jobsByStage = Object.keys(STAGE_LABELS)
    .filter((k) => stageCounts.has(k))
    .map((k) => ({
      stage: k,
      label: STAGE_LABELS[k],
      count: stageCounts.get(k) ?? 0,
    }));

  const denomArea = totalUsedSqFt + totalWastageSqFt + totalOffcutSqFt;
  const wastageRatioPercent = denomArea > 0 ? round2((totalWastageSqFt / denomArea) * 100) : 0;

  const totalRevenue = round2(activeInvoices.reduce((acc, i) => acc + i.totalAmount, 0));
  const totalCollected = round2(activeInvoices.reduce((acc, i) => acc + i.paidAmount, 0));
  const totalReceivables = round2(activeInvoices.reduce((acc, i) => acc + i.balanceAmount, 0));
  const totalEstimatedCost = round2(activeInvoices.reduce((acc, i) => acc + i.estimatedCost, 0));
  const grossMarginAmount = round2(totalRevenue - totalEstimatedCost);
  const grossMarginPercent =
    totalRevenue > 0 ? round2((grossMarginAmount / totalRevenue) * 100) : 0;

  const pendingEstimates = estimates.filter((e) => e.status === 'pending_review').length;
  const heldOrReworkCount =
    slabs.filter((s) => s.status === 'held' || s.status === 'rejected').length +
    db.dispatches.filter(
      (d) =>
        d.dispatchStatus !== 'archived' &&
        (d.inspectionStatus === 'held' ||
          d.inspectionStatus === 'rework_required' ||
          d.inspectionStatus === 'rejected')
    ).length;

  // Monthly financial trend from posted invoices
  const monthBuckets = new Map<string, { revenue: number; cost: number }>();
  for (const inv of activeInvoices) {
    const d = new Date(inv.issuedDate);
    if (Number.isNaN(d.getTime())) continue;
    const key = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    const prev = monthBuckets.get(key) ?? { revenue: 0, cost: 0 };
    monthBuckets.set(key, {
      revenue: round2(prev.revenue + inv.totalAmount),
      cost: round2(prev.cost + inv.estimatedCost),
    });
  }
  const materialTrend = Array.from(monthBuckets.entries()).map(([month, v]) => ({
    month,
    revenue: v.revenue,
    cost: v.cost,
    margin: round2(v.revenue - v.cost),
  }));

  return {
    totalSlabs: slabs.length,
    availableSlabs,
    reservedSlabs,
    totalCatalogAreaSqFt: round2(totalCatalogAreaSqFt),
    totalReservedAreaSqFt: round2(totalReservedAreaSqFt),
    totalAvailableAreaSqFt: round2(totalAvailableAreaSqFt),
    activeJobs,
    overdueJobs,
    readyForQcJobs,
    totalOffcutSqFt: round2(totalOffcutSqFt),
    totalWastageSqFt: round2(totalWastageSqFt),
    wastageRatioPercent,
    totalRevenue,
    totalCollected,
    totalReceivables,
    totalEstimatedCost,
    grossMarginAmount,
    grossMarginPercent,
    pendingEstimates,
    heldOrReworkCount,
    slabsByMaterial,
    jobsByStage,
    materialTrend,
  };
}
