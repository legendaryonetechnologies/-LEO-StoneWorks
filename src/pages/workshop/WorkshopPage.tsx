import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Kanban,
  List,
  Search,
  Download,
  AlertCircle,
  Eye,
  Hammer,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { formatDate, isOverdue } from '@/lib/utils';
import { exportToCsv } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';
import type { JobStage } from '@/types/domain';

const BOARD_COLUMNS: Array<{ key: JobStage; label: string }> = [
  { key: 'queued', label: 'Queued' },
  { key: 'measuring', label: 'Measuring' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'finishing', label: 'Finishing' },
  { key: 'ready_for_qc', label: 'Ready for QC' },
  { key: 'rework', label: 'Rework' },
  { key: 'completed', label: 'Completed' },
];

export const WorkshopPage: React.FC = () => {
  const { db, branchFilter, setJobStage, addJob, pushToast } = useStoneWorksStore();
  const navigate = useNavigate();

  const canCreate = can(db.activeRole, 'workshop', 'create');
  const canUpdate = can(db.activeRole, 'workshop', 'update');

  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('active_all');
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.jobs
      .filter((j) => {
        if (branchFilter !== 'all' && j.branchId !== branchFilter) return false;
        if (stageFilter === 'active_all' && j.stage === 'archived') return false;
        if (stageFilter !== 'active_all' && stageFilter !== 'all' && j.stage !== stageFilter)
          return false;
        if (q) {
          const cust = db.customers.find((c) => c.id === j.customerId)?.name ?? '';
          return (
            j.refId.toLowerCase().includes(q) ||
            cust.toLowerCase().includes(q) ||
            j.notes.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.estimatedDate.localeCompare(b.estimatedDate));
  }, [db.jobs, db.customers, branchFilter, search, stageFilter]);

  const handleExport = () => {
    exportToCsv(
      'leo-stoneworks-workshop-jobs.csv',
      filtered.map((j) => ({
        Job: j.refId,
        Customer: db.customers.find((c) => c.id === j.customerId)?.name ?? '—',
        Stage: j.stage,
        Staff: db.staff.find((s) => s.id === j.assignedStaffId)?.name ?? '—',
        EstDate: j.estimatedDate,
        'Planned (sq.ft)': j.plannedAreaSqFt,
        'Used (sq.ft)': j.actualUsedAreaSqFt,
        'Offcut (sq.ft)': j.offcutAreaSqFt,
        'Wastage (sq.ft)': j.wastageAreaSqFt,
        CutsRecorded: j.requiredCutsRecorded ? 'Yes' : 'No',
      }))
    );
    pushToast({ title: `Exported ${filtered.length} workshop jobs`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Custom Workshop Jobs"
        subtitle="Track order queue, recorded measurements, offcuts and wastage only — no machine operation instructions."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> New Workshop Job
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sandstone-200 bg-white p-3 dark:border-graphite-800 dark:bg-graphite-900">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job ref, customer or note…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="active_all">All Active</option>
          {BOARD_COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          <option value="cancelled">Cancelled</option>
          <option value="archived">Archived</option>
        </select>
        <div className="flex rounded-md border border-sandstone-300 overflow-hidden dark:border-graphite-700">
          <button
            onClick={() => setViewMode('board')}
            className={`px-2 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
              viewMode === 'board'
                ? 'bg-graphite-900 text-white dark:bg-bronze-600'
                : 'bg-white text-graphite-600 dark:bg-graphite-950 dark:text-sandstone-300'
            }`}
            aria-label="Kanban board view"
          >
            <Kanban className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`px-2 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
              viewMode === 'table'
                ? 'bg-graphite-900 text-white dark:bg-bronze-600'
                : 'bg-white text-graphite-600 dark:bg-graphite-950 dark:text-sandstone-300'
            }`}
            aria-label="Table view"
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Hammer className="h-5 w-5" />}
          title="No workshop jobs match your filters"
          description="Create a job directly or convert an approved customer estimate."
        />
      ) : viewMode === 'board' ? (
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-3 min-w-max">
            {BOARD_COLUMNS.map((col) => {
              const colJobs = filtered.filter((j) => j.stage === col.key);
              return (
                <div
                  key={col.key}
                  className="w-64 shrink-0 rounded-xl border border-sandstone-200 bg-sandstone-100/60 p-2.5 flex flex-col gap-2 dark:border-graphite-800 dark:bg-graphite-900/60"
                >
                  <div className="flex items-center justify-between px-1 py-0.5">
                    <span className="text-xs font-semibold text-graphite-800 dark:text-sandstone-100">
                      {col.label}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-graphite-600 border border-sandstone-200 dark:bg-graphite-800 dark:border-graphite-700 dark:text-sandstone-300">
                      {colJobs.length}
                    </span>
                  </div>
                  <div className="space-y-2 min-h-[120px]">
                    {colJobs.map((j) => {
                      const cust = db.customers.find((c) => c.id === j.customerId);
                      const staff = db.staff.find((s) => s.id === j.assignedStaffId);
                      const late = isOverdue(j.estimatedDate, j.stage === 'completed' || j.stage === 'cancelled');
                      return (
                        <div
                          key={j.id}
                          className={`rounded-lg border bg-white p-3 shadow-xs space-y-2 dark:bg-graphite-900 ${
                            late ? 'border-rose-300 dark:border-rose-800' : 'border-sandstone-200 dark:border-graphite-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/workshop/${j.id}`}
                              className="font-mono text-xs font-bold text-bronze-700 hover:underline dark:text-bronze-300"
                            >
                              {j.refId}
                            </Link>
                            {j.priority === 'urgent' && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                Urgent
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-medium truncate">{cust?.name ?? 'Customer'}</div>
                          <div className="text-[11px] text-graphite-500 flex items-center justify-between">
                            <span>{staff?.name.split(' ')[0] ?? 'Unassigned'}</span>
                            <span className={late ? 'text-rose-600 font-semibold flex items-center gap-0.5' : ''}>
                              {late && <AlertCircle className="h-3 w-3" />}
                              {formatDate(j.estimatedDate)}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-graphite-500 flex justify-between border-t border-sandstone-100 pt-1.5 dark:border-graphite-800">
                            <span>Plan: {j.plannedAreaSqFt}</span>
                            <span>Used: {j.actualUsedAreaSqFt}</span>
                            <span>Off: {j.offcutAreaSqFt}</span>
                          </div>
                          {canUpdate && col.key !== 'completed' && (
                            <select
                              value={j.stage}
                              onChange={(e) => setJobStage(j.id, e.target.value as JobStage)}
                              aria-label={`Move ${j.refId}`}
                              className="w-full rounded border border-sandstone-200 bg-sandstone-50 px-1.5 py-1 text-[10px] dark:border-graphite-700 dark:bg-graphite-950"
                            >
                              {BOARD_COLUMNS.map((opt) => (
                                <option key={opt.key} value={opt.key}>{opt.label}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Job</th>
                <th className="px-3.5 py-2.5">Customer / Quote</th>
                <th className="px-3.5 py-2.5">Slabs</th>
                <th className="px-3.5 py-2.5">Cuts Rec.</th>
                <th className="px-3.5 py-2.5">Staff</th>
                <th className="px-3.5 py-2.5">Est. Date</th>
                <th className="px-3.5 py-2.5 text-right">Used / Offcut / Waste</th>
                <th className="px-3.5 py-2.5">Stage</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {filtered.map((j) => {
                const cust = db.customers.find((c) => c.id === j.customerId);
                const est = j.estimateId ? db.estimates.find((e) => e.id === j.estimateId) : undefined;
                const staff = db.staff.find((s) => s.id === j.assignedStaffId);
                const late = isOverdue(j.estimatedDate, j.stage === 'completed' || j.stage === 'cancelled');
                return (
                  <tr key={j.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                      <Link to={`/workshop/${j.id}`} className="hover:underline">{j.refId}</Link>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium">{cust?.name ?? '—'}</div>
                      {est && <div className="text-[10px] font-mono text-graphite-500">{est.refId}</div>}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px]">
                      {j.slabIds.map((sid) => db.slabs.find((s) => s.id === sid)?.slabId || sid).join(', ')}
                    </td>
                    <td className="px-3.5 py-2.5">{j.requiredCutsRecorded ? 'Yes' : 'Pending'}</td>
                    <td className="px-3.5 py-2.5">{staff?.name ?? '—'}</td>
                    <td className={`px-3.5 py-2.5 whitespace-nowrap ${late ? 'text-rose-600 font-semibold' : ''}`}>
                      {formatDate(j.estimatedDate)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">
                      {j.actualUsedAreaSqFt} / {j.offcutAreaSqFt} / {j.wastageAreaSqFt}
                    </td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={j.stage} /></td>
                    <td className="px-3.5 py-2.5 text-right">
                      <Link to={`/workshop/${j.id}`}>
                        <Button variant="ghost" size="icon"><Eye className="h-3.5 w-3.5" /></Button>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {createOpen && (
        <CreateJobModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSave={(payload) => {
            const res = addJob(payload);
            if (res.ok && res.id) {
              setCreateOpen(false);
              navigate(`/workshop/${res.id}`);
            }
          }}
        />
      )}
    </div>
  );
};

const CreateJobModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSave: (payload: Parameters<ReturnType<typeof useStoneWorksStore.getState>['addJob']>[0]) => void;
}> = ({ open, onClose, onSave }) => {
  const { db } = useStoneWorksStore();
  const [customerId, setCustomerId] = useState(db.customers[0]?.id || '');
  const [slabId, setSlabId] = useState(db.slabs.find((s) => s.status !== 'archived')?.id || '');
  const [assignedStaffId, setAssignedStaffId] = useState('stf_aravind');
  const [branchId, setBranchId] = useState(db.settings.branches[0]?.id || 'br_coimbatore');
  const [estimatedDate, setEstimatedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [plannedAreaSqFt, setPlannedAreaSqFt] = useState('24');
  const [priority, setPriority] = useState<'standard' | 'urgent'>('standard');
  const [notes, setNotes] = useState('');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Workshop Job"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() =>
              onSave({
                customerId,
                branchId,
                reservationIds: [],
                slabIds: slabId ? [slabId] : [],
                requiredCutsRecorded: false,
                cutPieces: [],
                assignedStaffId,
                estimatedDate,
                stage: 'queued',
                plannedAreaSqFt: Math.max(0, Number(plannedAreaSqFt) || 0),
                actualUsedAreaSqFt: 0,
                offcutAreaSqFt: 0,
                wastageAreaSqFt: 0,
                priority,
                notes,
              })
            }
          >
            Queue Job
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Customer" required>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Primary Slab" required>
          <select value={slabId} onChange={(e) => setSlabId(e.target.value)} className={inputClass}>
            {db.slabs.filter((s) => s.status !== 'archived' && s.status !== 'rejected').map((s) => (
              <option key={s.id} value={s.id}>{s.slabId} — {s.colourPattern}</option>
            ))}
          </select>
        </Field>
        <Field label="Assigned Staff">
          <select value={assignedStaffId} onChange={(e) => setAssignedStaffId(e.target.value)} className={inputClass}>
            {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.title})</option>)}
          </select>
        </Field>
        <Field label="Branch">
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputClass}>
            {db.settings.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="Estimated Completion Date">
          <input type="date" value={estimatedDate} onChange={(e) => setEstimatedDate(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Planned Area (sq.ft)">
          <input type="number" min="0" value={plannedAreaSqFt} onChange={(e) => setPlannedAreaSqFt(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Priority">
          <select value={priority} onChange={(e) => setPriority(e.target.value as 'standard' | 'urgent')} className={inputClass}>
            <option value="standard">Standard</option>
            <option value="urgent">Urgent</option>
          </select>
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </Field>
      </div>
    </Modal>
  );
};
