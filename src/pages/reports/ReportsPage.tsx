import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Download } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { getSlabStockSummary } from '@/lib/selectors';
import { formatArea, formatCurrency, round2 } from '@/lib/utils';
import { exportToCsv, exportToExcel, exportToPdf } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { PageHeader } from '@/components/common/overlays';

export const ReportsPage: React.FC = () => {
  const { db, branchFilter, pushToast } = useStoneWorksStore();
  const [tab, setTab] = useState<'inventory' | 'wastage' | 'profitability'>('inventory');

  const inventoryRows = useMemo(() => {
    const byCat = new Map<string, { category: string; slabs: number; full: number; reserved: number; consumed: number; free: number }>();
    for (const s of db.slabs) {
      if (s.status === 'archived') continue;
      if (branchFilter !== 'all' && s.branchId !== branchFilter) continue;
      const st = getSlabStockSummary(s, db.reservations);
      const prev = byCat.get(s.stoneCategory) ?? { category: s.stoneCategory, slabs: 0, full: 0, reserved: 0, consumed: 0, free: 0 };
      byCat.set(s.stoneCategory, {
        category: s.stoneCategory,
        slabs: prev.slabs + 1,
        full: round2(prev.full + st.fullAreaSqFt),
        reserved: round2(prev.reserved + st.activeReservedSqFt),
        consumed: round2(prev.consumed + st.consumedAreaSqFt),
        free: round2(prev.free + st.remainingAvailableSqFt),
      });
    }
    return Array.from(byCat.values()).sort((a, b) => b.full - a.full);
  }, [db.slabs, db.reservations, branchFilter]);

  const wastageRows = useMemo(() => {
    return db.jobs
      .filter((j) => j.stage !== 'archived' && (branchFilter === 'all' || j.branchId === branchFilter))
      .map((j) => {
        const denom = j.actualUsedAreaSqFt + j.offcutAreaSqFt + j.wastageAreaSqFt;
        return {
          refId: j.refId,
          customer: db.customers.find((c) => c.id === j.customerId)?.name ?? '—',
          stage: j.stage,
          planned: j.plannedAreaSqFt,
          used: j.actualUsedAreaSqFt,
          offcut: j.offcutAreaSqFt,
          wastage: j.wastageAreaSqFt,
          wastePct: denom > 0 ? round2((j.wastageAreaSqFt / denom) * 100) : 0,
        };
      });
  }, [db.jobs, db.customers, branchFilter]);

  const profitRows = useMemo(() => {
    return db.invoices
      .filter((i) => i.status !== 'archived' && i.status !== 'voided' && i.status !== 'reversed')
      .map((i) => {
        const margin = round2(i.totalAmount - i.estimatedCost);
        return {
          refId: i.refId,
          customer: db.customers.find((c) => c.id === i.customerId)?.name ?? '—',
          status: i.status,
          revenue: i.totalAmount,
          cost: i.estimatedCost,
          margin,
          marginPct: i.totalAmount > 0 ? round2((margin / i.totalAmount) * 100) : 0,
          balance: i.balanceAmount,
        };
      });
  }, [db.invoices, db.customers]);

  const handleExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    if (tab === 'inventory') {
      const rows = inventoryRows.map((r) => ({
        Category: r.category,
        Slabs: r.slabs,
        'Full Area (sq.ft)': r.full,
        'Reserved (sq.ft)': r.reserved,
        'Consumed (sq.ft)': r.consumed,
        'Available (sq.ft)': r.free,
      }));
      if (kind === 'csv') exportToCsv('leo-stoneworks-inventory-report.csv', rows);
      if (kind === 'xlsx') exportToExcel('leo-stoneworks-inventory-report.xlsx', 'Inventory', rows);
      if (kind === 'pdf') {
        exportToPdf(
          'Inventory Reconciliation Report',
          'Area summary by stone category',
          ['Category', 'Slabs', 'Full', 'Reserved', 'Consumed', 'Free (sq.ft)'],
          inventoryRows.map((r) => [r.category, r.slabs, r.full, r.reserved, r.consumed, r.free]),
          db.settings,
          'leo-stoneworks-inventory-report.pdf'
        );
      }
    } else if (tab === 'wastage') {
      const rows = wastageRows.map((r) => ({
        Job: r.refId,
        Customer: r.customer,
        Stage: r.stage,
        'Planned (sq.ft)': r.planned,
        'Used (sq.ft)': r.used,
        'Offcut (sq.ft)': r.offcut,
        'Wastage (sq.ft)': r.wastage,
        'Waste %': r.wastePct,
      }));
      if (kind === 'csv') exportToCsv('leo-stoneworks-wastage-report.csv', rows);
      if (kind === 'xlsx') exportToExcel('leo-stoneworks-wastage-report.xlsx', 'Wastage', rows);
      if (kind === 'pdf') {
        exportToPdf(
          'Workshop Offcut & Wastage Report',
          'Recorded area utilization per job',
          ['Job', 'Customer', 'Stage', 'Used', 'Offcut', 'Waste', 'Waste %'],
          wastageRows.map((r) => [r.refId, r.customer, r.stage, r.used, r.offcut, r.wastage, `${r.wastePct}%`]),
          db.settings,
          'leo-stoneworks-wastage-report.pdf'
        );
      }
    } else {
      const rows = profitRows.map((r) => ({
        Invoice: r.refId,
        Customer: r.customer,
        Status: r.status,
        Revenue: r.revenue,
        EstCost: r.cost,
        Margin: r.margin,
        'Margin %': r.marginPct,
        Balance: r.balance,
      }));
      if (kind === 'csv') exportToCsv('leo-stoneworks-profitability-report.csv', rows);
      if (kind === 'xlsx') exportToExcel('leo-stoneworks-profitability-report.xlsx', 'Profitability', rows);
      if (kind === 'pdf') {
        exportToPdf(
          'Job Profitability Report (INR Demo)',
          'Revenue, estimated cost and margin per invoice',
          ['Invoice', 'Customer', 'Status', 'Revenue', 'Est. Cost', 'Margin', 'Margin %'],
          profitRows.map((r) => [r.refId, r.customer, r.status, formatCurrency(r.revenue), formatCurrency(r.cost), formatCurrency(r.margin), `${r.marginPct}%`]),
          db.settings,
          'leo-stoneworks-profitability-report.pdf'
        );
      }
    }
    pushToast({ title: `Exported ${tab} report (${kind.toUpperCase()})`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Exact reconciliations computed from active filters and central persisted records."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>Excel</Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>PDF</Button>
          </>
        }
      />

      <div className="inline-flex rounded-lg border border-sandstone-300 bg-white p-0.5 dark:border-graphite-700 dark:bg-graphite-900">
        {([
          ['inventory', 'Stock by Material'],
          ['wastage', 'Offcuts & Wastage'],
          ['profitability', 'Job Profitability'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === key
                ? 'bg-graphite-900 text-white dark:bg-bronze-600'
                : 'text-graphite-600 hover:text-graphite-900 dark:text-sandstone-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="free" name="Available (sq.ft)" stackId="a" fill="#059669" />
                <Bar dataKey="reserved" name="Reserved (sq.ft)" stackId="a" fill="#b87333" />
                <Bar dataKey="consumed" name="Consumed (sq.ft)" stackId="a" fill="#4d5058" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
                <tr>
                  <th className="px-4 py-2.5">Material</th>
                  <th className="px-4 py-2.5 text-right">Slabs</th>
                  <th className="px-4 py-2.5 text-right">Full Area</th>
                  <th className="px-4 py-2.5 text-right">Reserved</th>
                  <th className="px-4 py-2.5 text-right">Consumed</th>
                  <th className="px-4 py-2.5 text-right">Available Free</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {inventoryRows.map((r) => (
                  <tr key={r.category}>
                    <td className="px-4 py-2.5 font-semibold">{r.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.slabs}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatArea(r.full)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-bronze-700 dark:text-bronze-300">{formatArea(r.reserved)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatArea(r.consumed)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">{formatArea(r.free)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'wastage' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wastageRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="refId" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="used" name="Used (sq.ft)" fill="#3f4148" />
                <Bar dataKey="offcut" name="Offcut (sq.ft)" fill="#b87333" />
                <Bar dataKey="wastage" name="Wastage (sq.ft)" fill="#e11d48" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
                <tr>
                  <th className="px-4 py-2.5">Job</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5 text-right">Planned</th>
                  <th className="px-4 py-2.5 text-right">Used</th>
                  <th className="px-4 py-2.5 text-right">Offcut</th>
                  <th className="px-4 py-2.5 text-right">Wastage</th>
                  <th className="px-4 py-2.5 text-right">Waste %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {wastageRows.map((r) => (
                  <tr key={r.refId}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">{r.refId}</td>
                    <td className="px-4 py-2.5">{r.customer}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={r.stage} /></td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.planned}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.used}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-bronze-700 dark:text-bronze-300">{r.offcut}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-600">{r.wastage}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold ${r.wastePct > db.settings.maxWasteWarningPercent ? 'text-rose-600' : ''}`}>
                      {r.wastePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'profitability' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={profitRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="refId" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="revenue" name="Revenue" fill="#b87333" />
                <Bar dataKey="cost" name="Est. Cost" fill="#61656f" />
                <Bar dataKey="margin" name="Margin" fill="#059669" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
                <tr>
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Revenue</th>
                  <th className="px-4 py-2.5 text-right">Est. Cost</th>
                  <th className="px-4 py-2.5 text-right">Gross Margin</th>
                  <th className="px-4 py-2.5 text-right">Margin %</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {profitRows.map((r) => (
                  <tr key={r.refId}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">{r.refId}</td>
                    <td className="px-4 py-2.5">{r.customer}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatCurrency(r.revenue)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-graphite-500">{formatCurrency(r.cost)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">{formatCurrency(r.margin)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.marginPct}%</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatCurrency(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
