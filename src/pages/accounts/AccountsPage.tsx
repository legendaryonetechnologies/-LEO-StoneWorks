import React, { useMemo, useState } from 'react';
import { Plus, Download, RotateCcw, Wallet } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { formatCurrency, formatDate, round2 } from '@/lib/utils';
import { exportToCsv, exportToExcel } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';

export const AccountsPage: React.FC = () => {
  const { db, addPurchase, addInvoice, recordPayment, reversePayment, updateInvoiceStatus, pushToast } =
    useStoneWorksStore();

  const canCreate = can(db.activeRole, 'accounts', 'create');
  const canApprove = can(db.activeRole, 'accounts', 'approve');

  const [tab, setTab] = useState<'invoices' | 'purchases' | 'payments'>('invoices');
  const [payModal, setPayModal] = useState<{
    direction: 'inflow' | 'outflow';
    linkedType: 'invoice' | 'purchase';
    linkedId: string;
    refLabel: string;
    maxAmount: number;
  } | null>(null);
  const [purModalOpen, setPurModalOpen] = useState(false);
  const [invModalOpen, setInvModalOpen] = useState(false);

  const summary = useMemo(() => {
    const activeInv = db.invoices.filter((i) => i.status !== 'voided' && i.status !== 'reversed' && i.status !== 'archived' && i.status !== 'draft');
    const totalSales = round2(activeInv.reduce((a, i) => a + i.totalAmount, 0));
    const totalReceivables = round2(activeInv.reduce((a, i) => a + i.balanceAmount, 0));
    const totalCost = round2(activeInv.reduce((a, i) => a + i.estimatedCost, 0));
    const totalPurchases = round2(db.purchases.reduce((a, p) => a + p.totalCost, 0));
    const totalPayables = round2(db.purchases.reduce((a, p) => a + p.balanceAmount, 0));
    const margin = round2(totalSales - totalCost);
    return { totalSales, totalReceivables, totalPurchases, totalPayables, margin, marginPct: totalSales > 0 ? round2((margin / totalSales) * 100) : 0 };
  }, [db.invoices, db.purchases]);

  const handleExport = () => {
    if (tab === 'invoices') {
      exportToExcel(
        'leo-stoneworks-invoices.xlsx',
        'Invoices',
        db.invoices.map((i) => ({
          Ref: i.refId,
          Customer: db.customers.find((c) => c.id === i.customerId)?.name ?? '—',
          Total: i.totalAmount,
          Paid: i.paidAmount,
          Balance: i.balanceAmount,
          EstCost: i.estimatedCost,
          EstMargin: round2(i.totalAmount - i.estimatedCost),
          Status: i.status,
          DueDate: i.dueDate,
        }))
      );
    } else if (tab === 'purchases') {
      exportToCsv(
        'leo-stoneworks-purchases.csv',
        db.purchases.map((p) => ({
          Ref: p.refId,
          Supplier: db.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—',
          Slabs: p.incomingSlabRef,
          Value: p.purchaseValue,
          Extras: p.extrasCost,
          TotalCost: p.totalCost,
          Paid: p.paidAmount,
          Balance: p.balanceAmount,
          Status: p.status,
        }))
      );
    } else {
      exportToCsv(
        'leo-stoneworks-payments.csv',
        db.payments.map((p) => ({
          Ref: p.refId,
          Direction: p.direction,
          Type: p.linkedType,
          Amount: p.amount,
          Method: p.method,
          Date: p.date,
          Status: p.status,
          Note: p.referenceNote,
        }))
      );
    }
    pushToast({ title: `Exported ${tab} ledger`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchasing & Accounts"
        subtitle="Supplier lots, job invoices, demo payment entries and profitability (INR). No live bank/tax integration."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            {canCreate && (
              <>
                <Button variant="outline" size="sm" onClick={() => setPurModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> Purchase Entry
                </Button>
                <Button size="sm" onClick={() => setInvModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> New Job Invoice
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          ['Posted Sales', formatCurrency(summary.totalSales), 'text-graphite-900 dark:text-sandstone-50'],
          ['Receivables', formatCurrency(summary.totalReceivables), 'text-amber-700 dark:text-amber-400'],
          ['Est. Gross Margin', `${formatCurrency(summary.margin)} (${summary.marginPct}%)`, 'text-emerald-700 dark:text-emerald-400'],
          ['Purchases Total', formatCurrency(summary.totalPurchases), 'text-graphite-900 dark:text-sandstone-50'],
          ['Supplier Payables', formatCurrency(summary.totalPayables), 'text-rose-700 dark:text-rose-400'],
        ].map(([label, val, cls]) => (
          <div key={label} className="rounded-xl border border-sandstone-200 bg-white p-3.5 dark:border-graphite-800 dark:bg-graphite-900">
            <div className="text-[11px] text-graphite-500">{label}</div>
            <div className={`mt-1 font-mono text-base font-bold ${cls}`}>{val}</div>
          </div>
        ))}
      </div>

      <div className="inline-flex rounded-lg border border-sandstone-300 bg-white p-0.5 dark:border-graphite-700 dark:bg-graphite-900">
        {([
          ['invoices', `Job Invoices (${db.invoices.length})`],
          ['purchases', `Purchases (${db.purchases.length})`],
          ['payments', `Payments Ledger (${db.payments.length})`],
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

      {tab === 'invoices' && (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Invoice</th>
                <th className="px-3.5 py-2.5">Customer / Job</th>
                <th className="px-3.5 py-2.5 text-right">Total</th>
                <th className="px-3.5 py-2.5 text-right">Paid</th>
                <th className="px-3.5 py-2.5 text-right">Balance</th>
                <th className="px-3.5 py-2.5 text-right">Est. Cost</th>
                <th className="px-3.5 py-2.5 text-right">Margin</th>
                <th className="px-3.5 py-2.5">Due Date</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {db.invoices.map((i) => {
                const cust = db.customers.find((c) => c.id === i.customerId);
                const job = i.jobId ? db.jobs.find((j) => j.id === i.jobId) : undefined;
                const margin = round2(i.totalAmount - i.estimatedCost);
                return (
                  <tr key={i.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">{i.refId}</td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium">{cust?.name ?? '—'}</div>
                      {job && <div className="text-[10px] font-mono text-graphite-500">{job.refId}</div>}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{formatCurrency(i.totalAmount)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatCurrency(i.paidAmount)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{formatCurrency(i.balanceAmount)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-graphite-500">{formatCurrency(i.estimatedCost)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatCurrency(margin)}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDate(i.dueDate)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={i.status} /></td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex justify-end gap-1">
                        {i.status === 'draft' && canApprove && (
                          <Button variant="outline" size="sm" onClick={() => updateInvoiceStatus(i.id, 'posted')}>
                            Post
                          </Button>
                        )}
                        {i.balanceAmount > 0 && i.status !== 'voided' && i.status !== 'reversed' && canCreate && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPayModal({
                                direction: 'inflow',
                                linkedType: 'invoice',
                                linkedId: i.id,
                                refLabel: i.refId,
                                maxAmount: i.balanceAmount,
                              })
                            }
                          >
                            <Wallet className="h-3 w-3" /> Receive
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'purchases' && (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Ref</th>
                <th className="px-3.5 py-2.5">Supplier</th>
                <th className="px-3.5 py-2.5">Incoming Slab Ref</th>
                <th className="px-3.5 py-2.5 text-right">Purchase Val.</th>
                <th className="px-3.5 py-2.5 text-right">Extras</th>
                <th className="px-3.5 py-2.5 text-right">Paid</th>
                <th className="px-3.5 py-2.5 text-right">Balance</th>
                <th className="px-3.5 py-2.5">Date</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {db.purchases.map((p) => (
                <tr key={p.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">{p.refId}</td>
                  <td className="px-3.5 py-2.5 font-medium">{db.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—'}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px]">{p.incomingSlabRef}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono">{formatCurrency(p.purchaseValue)}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono">{formatCurrency(p.extrasCost)}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatCurrency(p.paidAmount)}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{formatCurrency(p.balanceAmount)}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDate(p.entryDate)}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                  <td className="px-3.5 py-2.5 text-right">
                    {p.balanceAmount > 0 && canCreate && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPayModal({
                            direction: 'outflow',
                            linkedType: 'purchase',
                            linkedId: p.id,
                            refLabel: p.refId,
                            maxAmount: p.balanceAmount,
                          })
                        }
                      >
                        Pay
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Ref</th>
                <th className="px-3.5 py-2.5">Direction</th>
                <th className="px-3.5 py-2.5">Linked To</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5">Method (Demo)</th>
                <th className="px-3.5 py-2.5">Reference Note</th>
                <th className="px-3.5 py-2.5">Date</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {db.payments.map((p) => {
                const targetRef =
                  p.linkedType === 'invoice'
                    ? db.invoices.find((i) => i.id === p.linkedId)?.refId
                    : db.purchases.find((x) => x.id === p.linkedId)?.refId;
                return (
                  <tr key={p.id}>
                    <td className="px-3.5 py-2.5 font-mono font-semibold">{p.refId}</td>
                    <td className="px-3.5 py-2.5 capitalize">{p.direction === 'inflow' ? 'Customer Receipt' : 'Supplier Payment'}</td>
                    <td className="px-3.5 py-2.5 font-mono text-bronze-700 dark:text-bronze-300">{targetRef ?? p.linkedId}</td>
                    <td className={`px-3.5 py-2.5 text-right font-mono font-semibold ${p.direction === 'inflow' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {p.direction === 'inflow' ? '+' : '−'}{formatCurrency(p.amount)}
                    </td>
                    <td className="px-3.5 py-2.5">{p.method}</td>
                    <td className="px-3.5 py-2.5 text-graphite-500">{p.referenceNote}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDate(p.date)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                    <td className="px-3.5 py-2.5 text-right">
                      {p.status === 'posted' && canApprove && (
                        <Button variant="ghost" size="icon" title="Reverse payment" onClick={() => reversePayment(p.id)}>
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <PaymentModal
          meta={payModal}
          onClose={() => setPayModal(null)}
          onSubmit={(amount, method, note, date) => {
            const res = recordPayment({
              direction: payModal.direction,
              linkedType: payModal.linkedType,
              linkedId: payModal.linkedId,
              amount,
              method,
              referenceNote: note,
              date,
            });
            if (res.ok) setPayModal(null);
            else pushToast({ title: res.error || 'Payment failed', variant: 'error' });
          }}
        />
      )}

      {/* Purchase Entry Modal */}
      {purModalOpen && (
        <PurchaseModal
          open={purModalOpen}
          onClose={() => setPurModalOpen(false)}
          onSubmit={(data) => {
            addPurchase(data);
            setPurModalOpen(false);
          }}
        />
      )}

      {/* Invoice Modal */}
      {invModalOpen && (
        <InvoiceModal
          open={invModalOpen}
          onClose={() => setInvModalOpen(false)}
          onSubmit={(data) => {
            addInvoice(data);
            setInvModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

const PaymentModal: React.FC<{
  meta: { direction: 'inflow' | 'outflow'; refLabel: string; maxAmount: number };
  onClose: () => void;
  onSubmit: (amount: number, method: string, note: string, date: string) => void;
}> = ({ meta, onClose, onSubmit }) => {
  const { db } = useStoneWorksStore();
  const [amount, setAmount] = useState(String(meta.maxAmount));
  const [method, setMethod] = useState(db.settings.dictionaries.paymentMethods[0]);
  const [note, setNote] = useState(`DEMO-TXN-${Math.floor(1000 + Math.random() * 8999)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  return (
    <Modal
      open
      onClose={onClose}
      title={`Record Demo ${meta.direction === 'inflow' ? 'Receipt' : 'Payment'} — ${meta.refLabel}`}
      subtitle="Simulated local ledger entry — no real payment is processed."
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSubmit(Number(amount), method, note, date)}>Post Entry</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={`Amount (INR, max ${meta.maxAmount})`} required>
          <input type="number" min="1" max={meta.maxAmount} value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Method (Demo)">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputClass}>
            {db.settings.dictionaries.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Reference Note"><input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} /></Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></Field>
      </div>
    </Modal>
  );
};

const PurchaseModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Parameters<ReturnType<typeof useStoneWorksStore.getState>['addPurchase']>[0]) => void;
}> = ({ open, onClose, onSubmit }) => {
  const { db } = useStoneWorksStore();
  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id || '');
  const [incomingSlabRef, setIncomingSlabRef] = useState('SLB-NEW-LOT');
  const [purchaseAreaSqFt, setPurchaseAreaSqFt] = useState('120');
  const [purchaseValue, setPurchaseValue] = useState('28000');
  const [extrasCost, setExtrasCost] = useState('2500');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Supplier Purchase Entry"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() =>
              onSubmit({
                supplierId,
                incomingSlabRef,
                slabIds: [],
                purchaseAreaSqFt: Number(purchaseAreaSqFt) || 0,
                purchaseValue: Number(purchaseValue) || 0,
                extrasCost: Number(extrasCost) || 0,
                entryDate,
                notes,
              })
            }
          >
            Post Purchase
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Supplier">
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
            {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Incoming Slab / Lot Ref"><input value={incomingSlabRef} onChange={(e) => setIncomingSlabRef(e.target.value)} className={inputClass} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area (sq.ft)"><input type="number" min="0" value={purchaseAreaSqFt} onChange={(e) => setPurchaseAreaSqFt(e.target.value)} className={inputClass} /></Field>
          <Field label="Date"><input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className={inputClass} /></Field>
          <Field label="Purchase Value (INR)"><input type="number" min="0" value={purchaseValue} onChange={(e) => setPurchaseValue(e.target.value)} className={inputClass} /></Field>
          <Field label="Extras / Freight"><input type="number" min="0" value={extrasCost} onChange={(e) => setExtrasCost(e.target.value)} className={inputClass} /></Field>
        </div>
        <Field label="Notes"><input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} /></Field>
      </div>
    </Modal>
  );
};

const InvoiceModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Parameters<ReturnType<typeof useStoneWorksStore.getState>['addInvoice']>[0]) => void;
}> = ({ open, onClose, onSubmit }) => {
  const { db } = useStoneWorksStore();
  const [customerId, setCustomerId] = useState(db.customers[0]?.id || '');
  const [jobId, setJobId] = useState(db.jobs[0]?.id || '');
  const [materialValue, setMaterialValue] = useState('18000');
  const [labourValue, setLabourValue] = useState('3200');
  const [extrasValue, setExtrasValue] = useState('900');
  const [discountValue, setDiscountValue] = useState('0');
  const [estimatedCost, setEstimatedCost] = useState('13500');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().slice(0, 10);
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Job Invoice"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() =>
              onSubmit({
                customerId,
                jobId: jobId || undefined,
                materialValue: Number(materialValue) || 0,
                labourValue: Number(labourValue) || 0,
                extrasValue: Number(extrasValue) || 0,
                discountValue: Number(discountValue) || 0,
                estimatedCost: Number(estimatedCost) || 0,
                dueDate,
                notes: 'Created locally (demo).',
                postImmediately: true,
              })
            }
          >
            Create &amp; Post
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Customer">
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Linked Workshop Job">
          <select value={jobId} onChange={(e) => setJobId(e.target.value)} className={inputClass}>
            <option value="">(None)</option>
            {db.jobs.map((j) => <option key={j.id} value={j.id}>{j.refId}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Material Value"><input type="number" min="0" value={materialValue} onChange={(e) => setMaterialValue(e.target.value)} className={inputClass} /></Field>
          <Field label="Labour Value"><input type="number" min="0" value={labourValue} onChange={(e) => setLabourValue(e.target.value)} className={inputClass} /></Field>
          <Field label="Extras / Packing"><input type="number" min="0" value={extrasValue} onChange={(e) => setExtrasValue(e.target.value)} className={inputClass} /></Field>
          <Field label="Discount"><input type="number" min="0" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className={inputClass} /></Field>
          <Field label="Estimated Job Cost"><input type="number" min="0" value={estimatedCost} onChange={(e) => setEstimatedCost(e.target.value)} className={inputClass} /></Field>
          <Field label="Due Date"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} /></Field>
        </div>
      </div>
    </Modal>
  );
};
