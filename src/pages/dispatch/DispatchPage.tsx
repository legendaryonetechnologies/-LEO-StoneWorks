import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Download, Eye, Truck } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { formatDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';

export const DispatchPage: React.FC = () => {
  const { db, addDispatch, pushToast } = useStoneWorksStore();
  const navigate = useNavigate();
  const canCreate = can(db.activeRole, 'dispatch', 'create');

  const [search, setSearch] = useState('');
  const [qcFilter, setQcFilter] = useState('all');
  const [dispatchFilter, setDispatchFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.dispatches
      .filter((d) => {
        if (qcFilter !== 'all' && d.inspectionStatus !== qcFilter) return false;
        if (dispatchFilter !== 'all' && d.dispatchStatus !== dispatchFilter) return false;
        if (q) {
          const jobRef = db.jobs.find((j) => j.id === d.jobId)?.refId ?? '';
          return (
            d.refId.toLowerCase().includes(q) ||
            jobRef.toLowerCase().includes(q) ||
            d.finishedPiecesLabel.toLowerCase().includes(q) ||
            d.deliveryCity.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.dispatches, db.jobs, search, qcFilter, dispatchFilter]);

  const handleExport = () => {
    exportToCsv(
      'leo-stoneworks-quality-dispatch.csv',
      filtered.map((d) => ({
        Ref: d.refId,
        Job: db.jobs.find((j) => j.id === d.jobId)?.refId ?? '—',
        Pieces: d.finishedPiecesLabel,
        Total: d.totalPiecesCount,
        Accepted: d.acceptedPiecesCount,
        Rework: d.reworkPiecesCount,
        Inspection: d.inspectionStatus,
        Packing: d.packing,
        Delivery: `${d.deliveryAddressLabel}, ${d.deliveryCity}`,
        DispatchDate: d.dispatchDate || '',
        Status: d.dispatchStatus,
      }))
    );
    pushToast({ title: `Exported ${filtered.length} dispatch records`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quality & Dispatch"
        subtitle="Document accepted pieces, rework and partial release. Manual record labels only — no certification."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Log QC &amp; Dispatch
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
            placeholder="Search ref, job, pieces or city…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={qcFilter}
          onChange={(e) => setQcFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="all">All Inspection Labels</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="partial_release">Partial Release</option>
          <option value="held">Held</option>
          <option value="rework_required">Rework Required</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          value={dispatchFilter}
          onChange={(e) => setDispatchFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="all">All Dispatch States</option>
          <option value="awaiting_qc">Awaiting QC</option>
          <option value="ready_to_dispatch">Ready to Dispatch</option>
          <option value="partially_dispatched">Partially Dispatched</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="No QC or dispatch records match"
          description="Create a record from a workshop job or use the button above."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Ref ID</th>
                <th className="px-3.5 py-2.5">Job</th>
                <th className="px-3.5 py-2.5">Finished Pieces</th>
                <th className="px-3.5 py-2.5">Condition Note</th>
                <th className="px-3.5 py-2.5">Inspection</th>
                <th className="px-3.5 py-2.5">Packing</th>
                <th className="px-3.5 py-2.5">Delivery</th>
                <th className="px-3.5 py-2.5">Dispatch Date</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {filtered.map((d) => {
                const job = db.jobs.find((j) => j.id === d.jobId);
                return (
                  <tr key={d.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                      <Link to={`/dispatch/${d.id}`} className="hover:underline">{d.refId}</Link>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono">
                      {job ? <Link to={`/workshop/${job.id}`} className="hover:underline">{job.refId}</Link> : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium">{d.finishedPiecesLabel}</td>
                    <td className="px-3.5 py-2.5 max-w-[200px] truncate text-graphite-600 dark:text-graphite-300">{d.conditionNote}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={d.inspectionStatus} /></td>
                    <td className="px-3.5 py-2.5">{d.packing}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">{d.deliveryCity}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">{d.dispatchDate ? formatDate(d.dispatchDate) : '—'}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={d.dispatchStatus} /></td>
                    <td className="px-3.5 py-2.5 text-right">
                      <Link to={`/dispatch/${d.id}`}>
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
        <CreateDispatchModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSave={(payload) => {
            const res = addDispatch(payload);
            if (res.ok && res.id) {
              setCreateOpen(false);
              navigate(`/dispatch/${res.id}`);
            } else if (res.error) {
              pushToast({ title: res.error, variant: 'error' });
            }
          }}
        />
      )}
    </div>
  );
};

const CreateDispatchModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSave: (payload: Parameters<ReturnType<typeof useStoneWorksStore.getState>['addDispatch']>[0]) => void;
}> = ({ open, onClose, onSave }) => {
  const { db } = useStoneWorksStore();
  const [jobId, setJobId] = useState(db.jobs[0]?.id || '');
  const [finishedPiecesLabel, setFinishedPiecesLabel] = useState('Finished cut panels');
  const [totalPiecesCount, setTotalPiecesCount] = useState('2');
  const [acceptedPiecesCount, setAcceptedPiecesCount] = useState('2');
  const [reworkPiecesCount, setReworkPiecesCount] = useState('0');
  const [conditionNote, setConditionNote] = useState('Checked on inspection table (manual label).');
  const [inspectionStatus, setInspectionStatus] = useState<'pending' | 'accepted' | 'partial_release' | 'held' | 'rework_required' | 'rejected'>('pending');
  const [packing, setPacking] = useState(db.settings.dictionaries.packingOptions[0]);
  const [deliveryAddressLabel, setDeliveryAddressLabel] = useState('Site Gate A');
  const [deliveryCity, setDeliveryCity] = useState('Coimbatore');
  const [handoverBy, setHandoverBy] = useState('Prakash Velu');
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().slice(0, 10));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Quality & Dispatch Record"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() =>
              onSave({
                jobId,
                finishedPiecesLabel,
                totalPiecesCount: Math.max(1, Number(totalPiecesCount) || 1),
                acceptedPiecesCount: Math.max(0, Number(acceptedPiecesCount) || 0),
                reworkPiecesCount: Math.max(0, Number(reworkPiecesCount) || 0),
                rejectedPiecesCount: 0,
                dispatchedPiecesCount: 0,
                conditionNote,
                inspectionStatus,
                packing,
                deliveryAddressLabel,
                deliveryCity,
                handoverBy,
                receivedBy: '',
                dispatchDate,
                dispatchStatus: inspectionStatus === 'accepted' || inspectionStatus === 'partial_release' ? 'ready_to_dispatch' : 'awaiting_qc',
                notes: '',
              })
            }
          >
            Save Record
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Workshop Job" required>
          <select value={jobId} onChange={(e) => setJobId(e.target.value)} className={inputClass}>
            {db.jobs.map((j) => <option key={j.id} value={j.id}>{j.refId}</option>)}
          </select>
        </Field>
        <Field label="Inspection Label">
          <select value={inspectionStatus} onChange={(e) => setInspectionStatus(e.target.value as typeof inspectionStatus)} className={inputClass}>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="partial_release">Partial Release</option>
            <option value="held">Held</option>
            <option value="rework_required">Rework Required</option>
            <option value="rejected">Rejected</option>
          </select>
        </Field>
        <Field label="Finished Pieces Label" className="sm:col-span-2" required>
          <input value={finishedPiecesLabel} onChange={(e) => setFinishedPiecesLabel(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Total Pieces"><input type="number" min="1" value={totalPiecesCount} onChange={(e) => setTotalPiecesCount(e.target.value)} className={inputClass} /></Field>
        <Field label="Accepted Pieces"><input type="number" min="0" value={acceptedPiecesCount} onChange={(e) => setAcceptedPiecesCount(e.target.value)} className={inputClass} /></Field>
        <Field label="Rework Pieces"><input type="number" min="0" value={reworkPiecesCount} onChange={(e) => setReworkPiecesCount(e.target.value)} className={inputClass} /></Field>
        <Field label="Packing">
          <select value={packing} onChange={(e) => setPacking(e.target.value)} className={inputClass}>
            {db.settings.dictionaries.packingOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Delivery Address Label"><input value={deliveryAddressLabel} onChange={(e) => setDeliveryAddressLabel(e.target.value)} className={inputClass} /></Field>
        <Field label="Delivery City"><input value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} className={inputClass} /></Field>
        <Field label="Handover By"><input value={handoverBy} onChange={(e) => setHandoverBy(e.target.value)} className={inputClass} /></Field>
        <Field label="Dispatch Date"><input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} className={inputClass} /></Field>
        <Field label="Condition Note" className="sm:col-span-2"><textarea rows={2} value={conditionNote} onChange={(e) => setConditionNote(e.target.value)} className={inputClass} /></Field>
      </div>
    </Modal>
  );
};
