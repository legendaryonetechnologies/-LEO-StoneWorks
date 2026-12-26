import { describe, it, expect } from 'vitest';
import { computeAreaSqFt, convertFromInches, generateRefCode, round2 } from '@/lib/utils';
import { createSeedDatabase } from '@/data/seedData';
import { deriveDashboardMetrics, getSlabStockSummary } from '@/lib/selectors';
import { can } from '@/lib/permissions';
import { databaseBackupSchema } from '@/lib/validation';

describe('LEO StoneWorks domain calculations', () => {
  it('computes slab area accurately across units', () => {
    expect(computeAreaSqFt(120, 72, 'in', 1)).toBe(60);
    expect(computeAreaSqFt(10, 6, 'ft', 2)).toBe(120);
    expect(computeAreaSqFt(304.8, 152.4, 'cm', 1)).toBe(50);
    expect(computeAreaSqFt(2, 1.5, 'm', 1)).toBe(round2(2 * 3.28084 * 1.5 * 3.28084));
  });

  it('converts inches to ft, cm and m cleanly', () => {
    expect(convertFromInches(120, 'ft')).toBe(10);
    expect(convertFromInches(10, 'cm')).toBe(25.4);
    expect(convertFromInches(100, 'm')).toBe(2.54);
  });

  it('generates sequential reference codes without collision', () => {
    const next = generateRefCode('SLB', ['SLB-2026-001', 'SLB-2026-012', 'SLB-2025-099']);
    expect(next).toBe('SLB-2026-013');
  });

  it('reconciles slab stock summary with active reservations and consumption', () => {
    const db = createSeedDatabase();
    const slab1 = db.slabs.find((s) => s.id === 'slb_1')!;
    const stock1 = getSlabStockSummary(slab1, db.reservations);
    expect(stock1.fullAreaSqFt).toBe(60);
    expect(stock1.consumedAreaSqFt).toBe(24.5);
    expect(stock1.activeReservedSqFt).toBe(0); // rsv_1 is consumed
    expect(stock1.remainingAvailableSqFt).toBe(35.5);

    const slab3 = db.slabs.find((s) => s.id === 'slb_3')!;
    const stock3 = getSlabStockSummary(slab3, db.reservations);
    expect(stock3.activeReservedSqFt).toBe(45);
    expect(stock3.remainingAvailableSqFt).toBe(round2(stock3.fullAreaSqFt - 45));
  });

  it('derives consistent dashboard KPI metrics from seed database', () => {
    const db = createSeedDatabase();
    const metrics = deriveDashboardMetrics(db, 'all');
    expect(metrics.totalSlabs).toBe(12);
    expect(metrics.pendingEstimates).toBe(2);
    expect(metrics.totalRevenue).toBeGreaterThan(0);
    expect(metrics.grossMarginPercent).toBeGreaterThan(0);
    expect(metrics.slabsByMaterial.length).toBeGreaterThanOrEqual(4);
  });

  it('enforces simulated role permission matrix', () => {
    expect(can('owner', 'settings', 'configure')).toBe(true);
    expect(can('supervisor', 'accounts', 'read')).toBe(false);
    expect(can('estimator', 'estimates', 'create')).toBe(true);
    expect(can('estimator', 'estimates', 'approve')).toBe(false);
    expect(can('clerk', 'reservations', 'approve')).toBe(true);
    expect(can('dispatcher', 'dispatch', 'approve')).toBe(true);
  });

  it('validates JSON backup schema and rejects malformed payloads', () => {
    const db = createSeedDatabase();
    expect(databaseBackupSchema.safeParse(db).success).toBe(true);
    expect(databaseBackupSchema.safeParse({ invalid: true }).success).toBe(false);
  });
});
