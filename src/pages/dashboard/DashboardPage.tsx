import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  Layers,
  BookmarkCheck,
  Hammer,
  Scissors,
  TrendingUp,
  AlertTriangle,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { deriveDashboardMetrics } from '@/lib/selectors';
import { formatArea, formatCurrency, formatDate, formatDateTime, isOverdue } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { PageHeader } from '@/components/common/overlays';

export const DashboardPage: React.FC = () => {
  const { db, branchFilter } = useStoneWorksStore();
  const navigate = useNavigate();

  const metrics = useMemo(() => deriveDashboardMetrics(db, branchFilter), [db, branchFilter]);

  const activeJobQueue = useMemo(
    () =>
      db.jobs
        .filter(
          (j) =>
            j.stage !== 'archived' &&
            j.stage !== 'completed' &&
            j.stage !== 'cancelled' &&
            (branchFilter === 'all' || j.branchId === branchFilter)
        )
        .sort((a, b) => a.estimatedDate.localeCompare(b.estimatedDate))
        .slice(0, 6),
    [db.jobs, branchFilter]
  );

  const featuredSlabs = useMemo(
    () =>
      db.slabs
        .filter((s) => s.status !== 'archived' && (branchFilter === 'all' || s.branchId === branchFilter))
        .slice(0, 4),
    [db.slabs, branchFilter]
  );

  const pendingEstimates = db.estimates.filter((e) => e.status === 'pending_review');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Dashboard"
        subtitle={`${db.settings.businessName} · Live overview derived from local browser records`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/catalogue')}>
              <Plus className="h-3.5 w-3.5" /> Register Slab
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/estimates')}>
              <Plus className="h-3.5 w-3.5" /> New Estimate
            </Button>
            <Button size="sm" onClick={() => navigate('/workshop')}>
              Cut-Job Queue <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <KpiCard
          label="Active Slabs"
          value={String(metrics.totalSlabs)}
          sub={`${metrics.availableSlabs} available · ${formatArea(metrics.totalCatalogAreaSqFt)}`}
          icon={<Layers className="h-4 w-4 text-bronze-600" />}
          onClick={() => navigate('/catalogue')}
        />
        <KpiCard
          label="Reserved Area"
          value={formatArea(metrics.totalReservedAreaSqFt)}
          sub={`${metrics.reservedSlabs} slab(s) allocated`}
          icon={<BookmarkCheck className="h-4 w-4 text-sky-600" />}
          onClick={() => navigate('/reservations')}
        />
        <KpiCard
          label="Custom Orders Due"
          value={String(metrics.activeJobs)}
          sub={`${metrics.overdueJobs} overdue · ${metrics.readyForQcJobs} ready QC`}
          icon={<Hammer className="h-4 w-4 text-amber-600" />}
          accent={metrics.overdueJobs > 0 ? 'danger' : undefined}
          onClick={() => navigate('/workshop')}
        />
        <KpiCard
          label="Offcuts / Wastage"
          value={`${metrics.wastageRatioPercent}%`}
          sub={`${metrics.totalOffcutSqFt} offcut · ${metrics.totalWastageSqFt} waste sq.ft`}
          icon={<Scissors className="h-4 w-4 text-indigo-600" />}
          onClick={() => navigate('/reports')}
        />
        <KpiCard
          label="Est. Gross Margin"
          value={`${metrics.grossMarginPercent}%`}
          sub={formatCurrency(metrics.grossMarginAmount)}
          icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
          onClick={() => navigate('/accounts')}
        />
        <KpiCard
          label="Exceptions / Review"
          value={String(metrics.pendingEstimates + metrics.heldOrReworkCount)}
          sub={`${metrics.pendingEstimates} quotes · ${metrics.heldOrReworkCount} hold/rework`}
          icon={<AlertTriangle className="h-4 w-4 text-rose-600" />}
          accent={metrics.heldOrReworkCount > 0 ? 'warning' : undefined}
          onClick={() => navigate('/dispatch')}
        />
      </div>

      {/* Main Split: Active Cut-Job Queue + Featured Slab Gallery Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold">Priority Cut-Job Queue</h2>
              <p className="text-[11px] text-graphite-500">Ordered by earliest estimated completion date</p>
            </div>
            <Link to="/workshop" className="text-xs font-medium text-bronze-700 hover:underline dark:text-bronze-300">
              Open Kanban →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sandstone-200 text-[10px] uppercase tracking-wider text-graphite-500 dark:border-graphite-800">
                <tr>
                  <th className="py-2 pr-3">Job</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Slabs</th>
                  <th className="py-2 pr-3">Due</th>
                  <th className="py-2 pr-3 text-right">Planned / Used</th>
                  <th className="py-2">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {activeJobQueue.map((j) => {
                  const cust = db.customers.find((c) => c.id === j.customerId);
                  const late = isOverdue(j.estimatedDate, false);
                  return (
                    <tr key={j.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/40">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                        <Link to={`/workshop/${j.id}`} className="hover:underline">{j.refId}</Link>
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{cust?.name ?? '—'}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-graphite-500">
                        {j.slabIds.map((sid) => db.slabs.find((s) => s.id === sid)?.slabId || sid).join(', ')}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap ${late ? 'text-rose-600 font-semibold' : 'text-graphite-600 dark:text-graphite-300'}`}>
                        {formatDate(j.estimatedDate)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {j.plannedAreaSqFt} / {j.actualUsedAreaSqFt} sq.ft
                      </td>
                      <td className="py-2.5"><StatusBadge status={j.stage} /></td>
                    </tr>
                  );
                })}
                {activeJobQueue.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-graphite-500">
                      No active workshop jobs in this branch filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Approvals & Notices */}
        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Pending Review &amp; Exceptions</h2>
            <span className="text-[11px] text-graphite-400">Action queue</span>
          </div>
          <div className="space-y-2 text-xs">
            {pendingEstimates.map((e) => (
              <Link
                key={e.id}
                to={`/estimates/${e.id}`}
                className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 hover:border-amber-400 dark:border-amber-800/60 dark:bg-amber-950/25"
              >
                <div>
                  <div className="font-mono font-semibold text-amber-900 dark:text-amber-200">{e.refId}</div>
                  <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                    {db.customers.find((c) => c.id === e.customerId)?.name} · {formatCurrency(e.totalAmount)}
                  </div>
                </div>
                <span className="text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-300">Review</span>
              </Link>
            ))}
            {db.dispatches
              .filter((d) => d.inspectionStatus === 'rework_required' || d.inspectionStatus === 'partial_release')
              .slice(0, 3)
              .map((d) => (
                <Link
                  key={d.id}
                  to={`/dispatch/${d.id}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-sandstone-200 bg-sandstone-50 p-2.5 hover:border-bronze-400 dark:border-graphite-800 dark:bg-graphite-950/50"
                >
                  <div>
                    <div className="font-mono font-semibold">{d.refId}</div>
                    <div className="text-[11px] text-graphite-500">{d.finishedPiecesLabel}</div>
                  </div>
                  <StatusBadge status={d.inspectionStatus} />
                </Link>
              ))}
            {pendingEstimates.length === 0 && metrics.heldOrReworkCount === 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> All clear — no pending reviews or holds.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <h3 className="text-sm font-semibold mb-1">Slabs Area by Material (sq.ft)</h3>
          <p className="text-[11px] text-graphite-500 mb-3">Click a category in Catalogue to inspect lots</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.slabsByMaterial} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="area" name="Area (sq.ft)" fill="#b87333" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <h3 className="text-sm font-semibold mb-1">Workshop Job Progress</h3>
          <p className="text-[11px] text-graphite-500 mb-3">Distribution across operational stages</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.jobsByStage} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Jobs" fill="#3f4148" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <h3 className="text-sm font-semibold mb-1">Revenue vs. Margin Trend</h3>
          <p className="text-[11px] text-graphite-500 mb-3">From posted job invoices (INR demo)</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.materialTrend} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,163,171,0.22)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#b87333" fill="#e9cfac" fillOpacity={0.6} />
                <Area type="monotone" dataKey="margin" name="Est. Margin" stroke="#059669" fill="#a7f3d0" fillOpacity={0.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom: Slab Gallery Strip + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Slab Gallery Preview</h2>
            <Link to="/catalogue" className="text-xs font-medium text-bronze-700 hover:underline dark:text-bronze-300">
              View All {metrics.totalSlabs} →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {featuredSlabs.map((s) => (
              <Link
                key={s.id}
                to={`/catalogue/${s.id}`}
                className="group overflow-hidden rounded-lg border border-sandstone-200 hover:border-bronze-400 transition-colors dark:border-graphite-800"
              >
                <img src={s.imageUrl} alt={s.colourPattern} className="aspect-[12/7] w-full object-cover group-hover:scale-[1.03] transition-transform" />
                <div className="p-2">
                  <div className="truncate text-xs font-semibold">{s.colourPattern}</div>
                  <div className="flex items-center justify-between text-[10px] text-graphite-500 mt-0.5">
                    <span className="font-mono">{s.slabId}</span>
                    <span>{s.calculatedAreaSqFt} sq.ft</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900">
          <h2 className="text-sm font-semibold mb-3">Recent Activity</h2>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {db.activities.slice(0, 8).map((a) => (
              <div key={a.id} className="flex gap-2.5 text-xs">
                <Clock className="h-3.5 w-3.5 text-bronze-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-graphite-800 dark:text-sandstone-200 leading-snug">{a.summary}</div>
                  <div className="text-[10px] text-graphite-400">
                    {a.actorName} · {formatDateTime(a.timestamp)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  accent?: 'danger' | 'warning';
  onClick?: () => void;
}> = ({ label, value, sub, icon, accent, onClick }) => (
  <button
    onClick={onClick}
    className={`text-left rounded-xl border bg-white p-3.5 transition-all hover:shadow-md hover:border-bronze-400 cursor-pointer dark:bg-graphite-900 ${
      accent === 'danger'
        ? 'border-rose-300 dark:border-rose-800'
        : accent === 'warning'
          ? 'border-amber-300 dark:border-amber-800'
          : 'border-sandstone-200 dark:border-graphite-800'
    }`}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-graphite-500 truncate">{label}</span>
      {icon}
    </div>
    <div className="mt-1.5 font-mono text-lg font-bold tracking-tight text-graphite-900 dark:text-sandstone-50">
      {value}
    </div>
    <div className="mt-0.5 truncate text-[10px] text-graphite-500">{sub}</div>
  </button>
);
