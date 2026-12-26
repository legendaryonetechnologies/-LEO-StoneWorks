import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  Truck,
  Save,
  Send,
  Plus,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { computeAreaSqFt, formatDate, formatDateTime, generateId, round2 } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, PageHeader } from '@/components/common/overlays';
import type { JobStage, MeasurementUnit } from '@/types/domain';

const STAGES: JobStage[] = [
  'queued',
  'measuring',
  'in_progress',
  'finishing',
  'ready_for_qc',
  'rework',
  'completed',
  'cancelled',
];

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { db, setJobStage, logJobConsumption, updateJob, addJobComment, addDispatch, pushToast } =
    useStoneWorksStore();

  const job = db.jobs.find((j) => j.id === id);
  const [used, setUsed] = useState(String(job?.actualUsedAreaSqFt ?? 0));
  const [offcut, setOffcut] = useState(String(job?.offcutAreaSqFt ?? 0));
  const [waste, setWaste] = useState(String(job?.wastageAreaSqFt ?? 0));
  const [comment, setComment] = useState('');

  // Quick cut piece entry
  const [pieceLabel, setPieceLabel] = useState('');
  const [pieceL, setPieceL] = useState('48');
  const [pieceW, setPieceW] = useState('24');
  const [pieceUnit, setPieceUnit] = useState<MeasurementUnit>('in');
  const [pieceQty, setPieceQty] = useState('1');

  if (!job) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Workshop job not found"
        description="This job record could not be located."
        action={<Button onClick={() => navigate('/workshop')}>Back to Workshop</Button>}
      />
    );
  }

  const cust = db.customers.find((c) => c.id === job.customerId);
  const est = job.estimateId ? db.estimates.find((e) => e.id === job.estimateId) : undefined;
  const staff = db.staff.find((s) => s.id === job.assignedStaffId);
  const linkedDispatches = db.dispatches.filter((d) => d.jobId === job.id);

  const wastePct = (() => {
    const denom = job.actualUsedAreaSqFt + job.offcutAreaSqFt + job.wastageAreaSqFt;
    return denom > 0 ? round2((job.wastageAreaSqFt / denom) * 100) : 0;
  })();

  const handleLogArea = () => {
    const res = logJobConsumption(
      job.id,
      Number(used) || 0,
      Number(offcut) || 0,
      Number(waste) || 0,
      job.slabIds[0]
    );
    if (!res.ok) pushToast({ title: res.error || 'Could not log areas', variant: 'error' });
  };

  const handleSendToQc = () => {
    const res = addDispatch({
      jobId: job.id,
      finishedPiecesLabel:
        job.cutPieces.length > 0
          ? `${job.cutPieces.map((c) => c.label).slice(0, 2).join(', ')} (${job.cutPieces.reduce((a, c) => a + c.quantity, 0)} pcs)`
          : `Finished pieces for ${job.refId}`,
      totalPiecesCount: Math.max(1, job.cutPieces.reduce((a, c) => a + c.quantity, 0)),
      acceptedPiecesCount: 0,
      reworkPiecesCount: 0,
      rejectedPiecesCount: 0,
      dispatchedPiecesCount: 0,
      conditionNote: 'Awaiting visual inspection label at QC table.',
      inspectionStatus: 'pending',
      packing: db.settings.dictionaries.packingOptions[0],
      deliveryAddressLabel: cust?.addressLabel || 'Customer Site',
      deliveryCity: cust?.city || 'Coimbatore',
      handoverBy: 'Prakash Velu',
      receivedBy: '',
      dispatchStatus: 'awaiting_qc',
      notes: `Created from ${job.refId}.`,
    });
    if (res.ok && res.id) navigate(`/dispatch/${res.id}`);
  };

  const handleAddPiece = () => {
    if (!pieceLabel.trim()) return;
    const area = computeAreaSqFt(Number(pieceL) || 0, Number(pieceW) || 0, pieceUnit, Number(pieceQty) || 1);
    updateJob(job.id, {
      requiredCutsRecorded: true,
      cutPieces: [
        ...job.cutPieces,
        {
          id: generateId('cp'),
          label: pieceLabel.trim(),
          length: Number(pieceL) || 0,
          width: Number(pieceW) || 0,
          unit: pieceUnit,
          quantity: Number(pieceQty) || 1,
          areaSqFt: area,
          note: '',
        },
      ],
    });
    setPieceLabel('');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link to="/workshop" className="inline-flex items-center gap-1 text-xs font-medium text-graphite-500 hover:text-bronze-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Workshop Queue
        </Link>
      </div>

      <PageHeader
        title={`${job.refId} — ${cust?.name ?? 'Customer'}`}
        subtitle={`Assigned: ${staff?.name ?? '—'} · Due ${formatDate(job.estimatedDate)} · Waste ratio ${wastePct}%`}
        actions={
          <>
            <StatusBadge status={job.stage} />
            <select
              value={job.stage}
              onChange={(e) => setJobStage(job.id, e.target.value as JobStage)}
              aria-label="Change job stage"
              className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
            >
              {STAGES.map((st) => (
                <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <Button size="sm" onClick={handleSendToQc}>
              <Truck className="h-3.5 w-3.5" /> Create QC / Dispatch
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          {/* Recorded cut pieces */}
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Recorded Required Pieces ({job.cutPieces.length})</h3>
              <span className="text-[11px] text-graphite-400">Measurement records only — no cutting instructions</span>
            </div>
            {job.cutPieces.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-sandstone-200 dark:border-graphite-800">
                <table className="w-full text-xs">
                  <thead className="bg-sandstone-50 text-[10px] uppercase tracking-wider text-graphite-500 dark:bg-graphite-950/60">
                    <tr>
                      <th className="px-3 py-2 text-left">Label</th>
                      <th className="px-3 py-2 text-left">Dimensions</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Area (sq.ft)</th>
                      <th className="px-3 py-2 text-left">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                    {job.cutPieces.map((cp) => (
                      <tr key={cp.id}>
                        <td className="px-3 py-2 font-medium">{cp.label}</td>
                        <td className="px-3 py-2 font-mono">{cp.length} × {cp.width} {cp.unit}</td>
                        <td className="px-3 py-2 text-right font-mono">{cp.quantity}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">{cp.areaSqFt}</td>
                        <td className="px-3 py-2 text-graphite-500">{cp.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
              <input value={pieceLabel} onChange={(e) => setPieceLabel(e.target.value)} placeholder="Piece label" className={`${inputClass} col-span-2 text-xs py-1`} />
              <input type="number" value={pieceL} onChange={(e) => setPieceL(e.target.value)} placeholder="L" className={`${inputClass} text-xs py-1`} />
              <input type="number" value={pieceW} onChange={(e) => setPieceW(e.target.value)} placeholder="W" className={`${inputClass} text-xs py-1`} />
              <select value={pieceUnit} onChange={(e) => setPieceUnit(e.target.value as MeasurementUnit)} className={`${inputClass} text-xs py-1`}>
                <option value="in">in</option>
                <option value="ft">ft</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
              </select>
              <Button variant="outline" size="sm" onClick={handleAddPiece}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </div>

          {/* Material Reconciliation */}
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
            <h3 className="text-sm font-semibold">Reconcile Actual Used, Offcuts &amp; Wastage</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Actual Used Area (sq.ft)">
                <input type="number" min="0" step="0.1" value={used} onChange={(e) => setUsed(e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Reusable Offcut (sq.ft)">
                <input type="number" min="0" step="0.1" value={offcut} onChange={(e) => setOffcut(e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Wastage Area (sq.ft)">
                <input type="number" min="0" step="0.1" value={waste} onChange={(e) => setWaste(e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="text-xs text-graphite-500">
                Planned: <strong className="font-mono">{job.plannedAreaSqFt} sq.ft</strong> · Current Waste Ratio:{' '}
                <strong className={wastePct > db.settings.maxWasteWarningPercent ? 'text-rose-600' : 'text-emerald-700'}>
                  {wastePct}%
                </strong>
              </div>
              <Button size="sm" onClick={handleLogArea}>
                <Save className="h-3.5 w-3.5" /> Save Reconciliation
              </Button>
            </div>
          </div>

          {/* Comments */}
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
            <h3 className="text-sm font-semibold">Shop Log &amp; Comments</h3>
            <div className="space-y-2">
              {job.comments.map((c) => (
                <div key={c.id} className="rounded-lg bg-sandstone-50 px-3 py-2 text-xs dark:bg-graphite-950/60">
                  <div className="flex justify-between text-[11px] text-graphite-500 mb-0.5">
                    <span className="font-semibold text-graphite-800 dark:text-sandstone-200">{c.author}</span>
                    <span>{formatDateTime(c.createdAt)}</span>
                  </div>
                  <p>{c.text}</p>
                </div>
              ))}
              {!job.comments.length && <p className="text-xs text-graphite-500">No comments logged yet.</p>}
            </div>
            <div className="flex gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && comment.trim()) {
                    addJobComment(job.id, comment);
                    setComment('');
                  }
                }}
                placeholder="Add workshop status note…"
                className={`${inputClass} text-xs`}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (comment.trim()) {
                    addJobComment(job.id, comment);
                    setComment('');
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" /> Post
              </Button>
            </div>
          </div>
        </div>

        {/* Linked entities */}
        <div className="space-y-4">
          <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-2.5 text-xs">
            <h3 className="text-sm font-semibold">Linked Records</h3>
            <div className="flex justify-between">
              <span className="text-graphite-500">Estimate</span>
              {est ? <Link to={`/estimates/${est.id}`} className="font-mono text-bronze-700 hover:underline">{est.refId}</Link> : '—'}
            </div>
            <div className="space-y-1">
              <div className="text-graphite-500">Linked Slabs</div>
              <div className="flex flex-wrap gap-1.5">
                {job.slabIds.map((sid) => {
                  const s = db.slabs.find((x) => x.id === sid);
                  return s ? (
                    <Link key={sid} to={`/catalogue/${sid}`} className="rounded border border-sandstone-300 px-2 py-0.5 font-mono text-[11px] hover:border-bronze-500 dark:border-graphite-700">
                      {s.slabId}
                    </Link>
                  ) : null;
                })}
              </div>
            </div>
            <div className="space-y-1 pt-1">
              <div className="text-graphite-500">QC &amp; Dispatch Records</div>
              {linkedDispatches.length === 0 ? (
                <p className="text-graphite-400">None yet — click “Create QC / Dispatch” when ready.</p>
              ) : (
                linkedDispatches.map((d) => (
                  <Link
                    key={d.id}
                    to={`/dispatch/${d.id}`}
                    className="flex items-center justify-between rounded border border-sandstone-200 px-2.5 py-1.5 hover:border-bronze-400 dark:border-graphite-800"
                  >
                    <span className="font-mono font-semibold text-bronze-700 dark:text-bronze-300">{d.refId}</span>
                    <StatusBadge status={d.dispatchStatus} />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
