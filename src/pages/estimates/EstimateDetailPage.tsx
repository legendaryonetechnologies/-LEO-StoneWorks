import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  ArrowRightCircle,
  Printer,
  Copy,
  Archive,
  AlertTriangle,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';

export const EstimateDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    db,
    transitionEstimateStatus,
    convertEstimateToJob,
    duplicateEstimate,
    pushToast,
  } = useStoneWorksStore();

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const est = db.estimates.find((e) => e.id === id);
  if (!est) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Estimate not found"
        description="The quotation record may have been removed or the URL is invalid."
        action={<Button onClick={() => navigate('/estimates')}>Back to Estimates</Button>}
      />
    );
  }

  const cust = db.customers.find((c) => c.id === est.customerId);
  const prj = db.projects.find((p) => p.id === est.projectId);
  const branch = db.settings.branches.find((b) => b.id === est.branchId);
  const linkedJobs = db.jobs.filter((j) => j.estimateId === est.id);
  const linkedReservations = db.reservations.filter((r) => r.estimateId === est.id);
  const canApprove = can(db.activeRole, 'estimates', 'approve');
  const canCreate = can(db.activeRole, 'estimates', 'create');

  const handleConvert = () => {
    const res = convertEstimateToJob(est.id);
    if (res.ok && res.id) {
      navigate(`/workshop/${res.id}`);
    } else {
      pushToast({ title: res.error || 'Cannot convert estimate', variant: 'error' });
    }
  };

  return (
    <div className="space-y-5 print-container">
      <div className="no-print flex items-center gap-2">
        <Link to="/estimates" className="inline-flex items-center gap-1 text-xs font-medium text-graphite-500 hover:text-bronze-700">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Estimates
        </Link>
      </div>

      <div className="no-print">
        <PageHeader
          title={`${est.refId} — ${cust?.name ?? 'Customer'}`}
          subtitle={`${prj?.name ?? 'Project'} · ${branch?.name ?? '—'} · Snapshot ${formatDateTime(est.measurementSnapshotAt)}`}
          actions={
            <>
              <StatusBadge status={est.status} />
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Quote
              </Button>
              {canCreate && (
                <Button variant="outline" size="sm" onClick={() => duplicateEstimate(est.id)}>
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </Button>
              )}
              {est.status === 'draft' && (
                <Button
                  size="sm"
                  onClick={() => transitionEstimateStatus(est.id, 'pending_review')}
                >
                  Submit for Review
                </Button>
              )}
              {canApprove && est.status === 'pending_review' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRejectOpen(true)}
                  >
                    <XCircle className="h-3.5 w-3.5 text-rose-600" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => transitionEstimateStatus(est.id, 'approved')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                </>
              )}
              {canApprove && est.status === 'approved' && (
                <Button size="sm" onClick={handleConvert}>
                  <ArrowRightCircle className="h-3.5 w-3.5" /> Reserve &amp; Convert to Job
                </Button>
              )}
              {can(db.activeRole, 'estimates', 'archive') && est.status !== 'archived' && est.status !== 'converted' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => transitionEstimateStatus(est.id, 'archived')}
                >
                  <Archive className="h-3.5 w-3.5" /> Archive
                </Button>
              )}
            </>
          }
        />
      </div>

      {/* Printable Quotation Card */}
      <div className="rounded-xl border border-sandstone-200 bg-white p-5 sm:p-6 dark:border-graphite-800 dark:bg-graphite-900 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sandstone-200 pb-4 dark:border-graphite-800">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Legendary One" className="h-10 w-10 rounded object-contain bg-sandstone-50 p-1" />
            <div>
              <div className="font-display text-lg font-bold text-graphite-900 dark:text-sandstone-50">
                {db.settings.businessName}
              </div>
              <div className="text-[11px] text-graphite-500">
                {db.settings.address}, {db.settings.city}, {db.settings.state}
              </div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-mono text-sm font-bold text-bronze-700 dark:text-bronze-300">{est.refId}</div>
            <div className="text-graphite-500">Valid until: {formatDate(est.validUntil)}</div>
            <div className="text-[10px] text-graphite-400">Powered by Legendary One · Demo Quote</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-graphite-400 font-semibold">Customer</div>
            <div className="mt-1 font-semibold">{cust?.name}</div>
            <div className="text-graphite-500">{cust?.contactPerson} · {cust?.phone}</div>
            <div className="text-graphite-500">{cust?.addressLabel}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-graphite-400 font-semibold">Project / Delivery</div>
            <div className="mt-1 font-semibold">{prj?.name}</div>
            <div className="text-graphite-500">{prj?.deliveryAddressLabel}</div>
            <div className="text-graphite-500">{prj?.siteCity}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-graphite-400 font-semibold">Status &amp; Review</div>
            <div className="mt-1"><StatusBadge status={est.status} /></div>
            {est.approvedBy && (
              <div className="mt-1 text-graphite-500">Approved by {est.approvedBy}</div>
            )}
            {est.rejectionReason && (
              <div className="mt-1 text-rose-600">Reason: {est.rejectionReason}</div>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-sandstone-200 dark:border-graphite-800">
          <table className="w-full text-xs">
            <thead className="bg-sandstone-50 text-[11px] uppercase tracking-wider text-graphite-500 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3 py-2 text-left">Item</th>
                <th className="px-3 py-2 text-left">Selected Slab</th>
                <th className="px-3 py-2 text-left">Dimensions</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-left">Finish</th>
                <th className="px-3 py-2 text-right">Area</th>
                <th className="px-3 py-2 text-right">Rate</th>
                <th className="px-3 py-2 text-right">Labour</th>
                <th className="px-3 py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {est.items.map((it) => {
                const sl = db.slabs.find((s) => s.id === it.selectedSlabId);
                return (
                  <tr key={it.id}>
                    <td className="px-3 py-2.5 font-medium">{it.description}</td>
                    <td className="px-3 py-2.5">
                      {sl ? (
                        <Link to={`/catalogue/${sl.id}`} className="font-mono text-bronze-700 hover:underline dark:text-bronze-300">
                          {sl.slabId} ({sl.colourPattern})
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono">{it.length} × {it.width} {it.unit}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{it.quantity}</td>
                    <td className="px-3 py-2.5">{it.finishLabel}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{it.areaSqFt} sq.ft</td>
                    <td className="px-3 py-2.5 text-right font-mono">{formatCurrency(it.ratePerSqFt)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{formatCurrency(it.labourCharge)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatCurrency(it.lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div className="text-xs text-graphite-600 dark:text-graphite-300 max-w-md space-y-1">
            <div className="font-semibold text-graphite-800 dark:text-sandstone-200">Terms &amp; Notes</div>
            <p>{est.terms}</p>
            {est.notes && <p className="text-graphite-500">{est.notes}</p>}
          </div>
          <div className="w-full sm:w-64 space-y-1.5 text-xs">
            <div className="flex justify-between"><span>Total Area</span><span className="font-mono font-semibold">{est.totalAreaSqFt} sq.ft</span></div>
            <div className="flex justify-between"><span>Material Subtotal</span><span className="font-mono">{formatCurrency(est.materialSubtotal)}</span></div>
            <div className="flex justify-between"><span>Labour Total</span><span className="font-mono">{formatCurrency(est.labourTotal)}</span></div>
            <div className="flex justify-between"><span>Discount</span><span className="font-mono">−{formatCurrency(est.discountAmount)}</span></div>
            <div className="flex justify-between border-t border-sandstone-300 pt-1.5 text-sm font-bold dark:border-graphite-700">
              <span>Grand Total</span>
              <span className="font-mono text-bronze-700 dark:text-bronze-300">{formatCurrency(est.totalAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Linked Records & Revision History */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
          <h3 className="text-sm font-semibold">Downstream Linked Records</h3>
          <div className="space-y-2 text-xs">
            {linkedReservations.map((r) => (
              <Link
                key={r.id}
                to={`/reservations/${r.id}`}
                className="flex items-center justify-between rounded-lg border border-sandstone-200 px-3 py-2 hover:border-bronze-400 dark:border-graphite-800"
              >
                <span>Reservation <strong className="font-mono">{r.refId}</strong> ({r.reservedAreaSqFt} sq.ft)</span>
                <StatusBadge status={r.status} />
              </Link>
            ))}
            {linkedJobs.map((j) => (
              <Link
                key={j.id}
                to={`/workshop/${j.id}`}
                className="flex items-center justify-between rounded-lg border border-sandstone-200 px-3 py-2 hover:border-bronze-400 dark:border-graphite-800"
              >
                <span>Workshop Job <strong className="font-mono">{j.refId}</strong></span>
                <StatusBadge status={j.stage} />
              </Link>
            ))}
            {!linkedReservations.length && !linkedJobs.length && (
              <p className="text-graphite-500">Approve and convert this estimate to create slab reservations and a workshop job.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-sandstone-200 bg-white p-4 dark:border-graphite-800 dark:bg-graphite-900 space-y-3">
          <h3 className="text-sm font-semibold">Revision History ({est.revisions.length})</h3>
          {est.revisions.length === 0 ? (
            <p className="text-xs text-graphite-500">No revisions recorded yet.</p>
          ) : (
            <div className="divide-y divide-sandstone-100 dark:divide-graphite-800 text-xs">
              {est.revisions.map((rev) => (
                <div key={rev.version} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-medium">Rev {rev.version} — {rev.summary}</div>
                    <div className="text-[11px] text-graphite-500">{rev.actorName} · {formatDateTime(rev.timestamp)}</div>
                  </div>
                  <div className="font-mono font-semibold">{formatCurrency(rev.totalAmount)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Estimate"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                transitionEstimateStatus(est.id, 'rejected', rejectReason || 'Rejected during review');
                setRejectOpen(false);
              }}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <Field label="Rejection Reason" required>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Margin below target or customer changed stone selection"
            className={inputClass}
          />
        </Field>
      </Modal>
    </div>
  );
};
