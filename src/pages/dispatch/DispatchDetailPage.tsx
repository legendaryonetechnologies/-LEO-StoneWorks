import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Printer, Save } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { formatDate } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, PageHeader } from '@/components/common/overlays';
import type { DispatchStatus, InspectionStatus } from '@/types/domain';

export const DispatchDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { db, updateDispatch, pushToast } = useStoneWorksStore();

  const rec = db.dispatches.find((d) => d.id === id);
  const [inspectionStatus, setInspectionStatus] = useState<InspectionStatus>(rec?.inspectionStatus ?? 'pending');
  const [dispatchStatus, setDispatchStatus] = useState<DispatchStatus>(rec?.dispatchStatus ?? 'awaiting_qc');
  const [accepted, setAccepted] = useState(String(rec?.acceptedPiecesCount ?? 0));
  const [rework, setRework] = useState(String(rec?.reworkPiecesCount ?? 0));
  const [rejected, setRejected] = useState(String(rec?.rejectedPiecesCount ?? 0));
  const [dispatched, setDispatched] = useState(String(rec?.dispatchedPiecesCount ?? 0));
  const [receivedBy, setReceivedBy] = useState(rec?.receivedBy ?? '');
  const [conditionNote, setConditionNote] = useState(rec?.conditionNote ?? '');

  if (!rec) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Dispatch record not found"
        description="This QC/dispatch entry could not be found."
        action={<Button onClick={() => navigate('/dispatch')}>Back to Dispatch</Button>}
      />
    );
  }

  const job = db.jobs.find((j) => j.id === rec.jobId);
  const cust = job ? db.customers.find((c) => c.id === job.customerId) : undefined;

  const handleSave = () => {
    const res = updateDispatch(rec.id, {
      inspectionStatus,
      dispatchStatus,
      acceptedPiecesCount: Math.max(0, Number(accepted) || 0),
      reworkPiecesCount: Math.max(0, Number(rework) || 0),
      rejectedPiecesCount: Math.max(0, Number(rejected) || 0),
      dispatchedPiecesCount: Math.max(0, Number(dispatched) || 0),
      receivedBy,
      conditionNote,
    });
    if (!res.ok) pushToast({ title: res.error || 'Update blocked', variant: 'error' });
  };

  return (
    <div className="space-y-5 print-container">
      <div className="no-print flex items-center gap-2">
        <Link to="/dispatch" className="inline-flex items-center gap-1 text-xs font-medium text-graphite-500 hover:text-bronze-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Quality &amp; Dispatch
        </Link>
      </div>

      <div className="no-print">
        <PageHeader
          title={`${rec.refId} — ${rec.finishedPiecesLabel}`}
          subtitle={`Job ${job?.refId ?? '—'} · ${cust?.name ?? ''} · ${rec.deliveryCity}`}
          actions={
            <>
              <StatusBadge status={rec.inspectionStatus} />
              <StatusBadge status={rec.dispatchStatus} />
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Delivery Note
              </Button>
            </>
          }
        />
      </div>

      <div className="rounded-xl border border-sandstone-200 bg-white p-5 space-y-5 dark:border-graphite-800 dark:bg-graphite-900">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs border-b border-sandstone-200 pb-4 dark:border-graphite-800">
          <div><div className="text-graphite-400 text-[10px] uppercase">Packing</div><div className="font-semibold mt-0.5">{rec.packing}</div></div>
          <div><div className="text-graphite-400 text-[10px] uppercase">Delivery Address</div><div className="font-semibold mt-0.5">{rec.deliveryAddressLabel}, {rec.deliveryCity}</div></div>
          <div><div className="text-graphite-400 text-[10px] uppercase">Handover By</div><div className="font-semibold mt-0.5">{rec.handoverBy}</div></div>
          <div><div className="text-graphite-400 text-[10px] uppercase">Dispatch Date</div><div className="font-semibold mt-0.5">{rec.dispatchDate ? formatDate(rec.dispatchDate) : '—'}</div></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label={`Accepted (of ${rec.totalPiecesCount})`}>
            <input type="number" min="0" value={accepted} onChange={(e) => setAccepted(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Rework Pieces">
            <input type="number" min="0" value={rework} onChange={(e) => setRework(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Rejected Pieces">
            <input type="number" min="0" value={rejected} onChange={(e) => setRejected(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Dispatched Pieces">
            <input type="number" min="0" value={dispatched} onChange={(e) => setDispatched(e.target.value)} className={inputClass} />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Inspection Status (Manual Label)">
            <select value={inspectionStatus} onChange={(e) => setInspectionStatus(e.target.value as InspectionStatus)} className={inputClass}>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="partial_release">Partial Release</option>
              <option value="held">Held</option>
              <option value="rework_required">Rework Required</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>
          <Field label="Dispatch Status">
            <select value={dispatchStatus} onChange={(e) => setDispatchStatus(e.target.value as DispatchStatus)} className={inputClass}>
              <option value="awaiting_qc">Awaiting QC</option>
              <option value="ready_to_dispatch">Ready to Dispatch</option>
              <option value="partially_dispatched">Partially Dispatched</option>
              <option value="dispatched">Dispatched</option>
              <option value="delivered">Delivered</option>
              <option value="returned">Returned</option>
            </select>
          </Field>
          <Field label="Received By (Demo Handover)">
            <input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} placeholder="Site contact alias" className={inputClass} />
          </Field>
        </div>

        <Field label="Condition Note">
          <textarea rows={2} value={conditionNote} onChange={(e) => setConditionNote(e.target.value)} className={inputClass} />
        </Field>

        <div className="no-print flex items-center justify-between border-t border-sandstone-200 pt-3 dark:border-graphite-800">
          <span className="text-[11px] text-graphite-400">
            Non-certified demo delivery note — Powered by Legendary One.
          </span>
          <Button size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5" /> Update QC &amp; Dispatch
          </Button>
        </div>
      </div>
    </div>
  );
};
