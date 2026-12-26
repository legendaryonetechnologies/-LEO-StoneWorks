import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Eye,
  Copy,
  Trash2,
  FileSpreadsheet,
  UserPlus,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import {
  computeAreaSqFt,
  formatCurrency,
  formatDate,
  generateId,
  round2,
} from '@/lib/utils';
import { exportToCsv, exportToExcel, exportToPdf } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';
import type { Estimate, MeasurementUnit } from '@/types/domain';

export const EstimatesPage: React.FC = () => {
  const {
    db,
    branchFilter,
    addEstimate,
    duplicateEstimate,
    addCustomer,
    addProject,
    pushToast,
  } = useStoneWorksStore();
  const navigate = useNavigate();

  const canCreate = can(db.activeRole, 'estimates', 'create');
  const canExport = can(db.activeRole, 'estimates', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active_all');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [quickCustOpen, setQuickCustOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.estimates
      .filter((e) => {
        if (branchFilter !== 'all' && e.branchId !== branchFilter) return false;
        if (statusFilter === 'active_all' && e.status === 'archived') return false;
        if (statusFilter !== 'active_all' && statusFilter !== 'all' && e.status !== statusFilter)
          return false;
        if (q) {
          const cust = db.customers.find((c) => c.id === e.customerId)?.name ?? '';
          const prj = db.projects.find((p) => p.id === e.projectId)?.name ?? '';
          return (
            e.refId.toLowerCase().includes(q) ||
            cust.toLowerCase().includes(q) ||
            prj.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.estimates, db.customers, db.projects, branchFilter, search, statusFilter]);

  const handleExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    const rows = filtered.map((e) => ({
      Ref: e.refId,
      Customer: db.customers.find((c) => c.id === e.customerId)?.name ?? '—',
      Project: db.projects.find((p) => p.id === e.projectId)?.name ?? '—',
      Items: e.items.length,
      'Area (sq.ft)': e.totalAreaSqFt,
      Material: e.materialSubtotal,
      Labour: e.labourTotal,
      Discount: e.discountAmount,
      Total: e.totalAmount,
      Status: e.status,
      ValidUntil: e.validUntil,
    }));
    if (kind === 'csv') exportToCsv('leo-stoneworks-estimates.csv', rows);
    if (kind === 'xlsx') exportToExcel('leo-stoneworks-estimates.xlsx', 'Estimates', rows);
    if (kind === 'pdf') {
      exportToPdf(
        'Customer Estimates & Quotations',
        `${filtered.length} estimates in current selection`,
        ['Ref', 'Customer', 'Project', 'Area (sq.ft)', 'Total (INR)', 'Status', 'Valid Until'],
        filtered.map((e) => [
          e.refId,
          db.customers.find((c) => c.id === e.customerId)?.name ?? '—',
          db.projects.find((p) => p.id === e.projectId)?.name ?? '—',
          e.totalAreaSqFt,
          formatCurrency(e.totalAmount),
          e.status,
          e.validUntil,
        ]),
        db.settings,
        'leo-stoneworks-estimates.pdf'
      );
    }
    pushToast({ title: `Exported ${filtered.length} estimates`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customer & Estimate Builder"
        subtitle="Commercial area calculation and quotations with preserved measurement snapshots."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
                  PDF
                </Button>
              </>
            )}
            {canCreate && (
              <Button variant="outline" size="sm" onClick={() => setQuickCustOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" /> New Customer
              </Button>
            )}
            {canCreate && (
              <Button size="sm" onClick={() => setBuilderOpen(true)}>
                <Plus className="h-4 w-4" /> New Estimate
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
            placeholder="Search reference, customer or project…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="active_all">Active (excl. Archived)</option>
          <option value="draft">Draft</option>
          <option value="pending_review">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="converted">Converted</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet className="h-5 w-5" />}
          title="No estimates found"
          description="Create a new customer quotation or adjust your search filters."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Ref ID</th>
                <th className="px-3.5 py-2.5">Customer</th>
                <th className="px-3.5 py-2.5">Project</th>
                <th className="px-3.5 py-2.5">Dims / Finish Summary</th>
                <th className="px-3.5 py-2.5 text-right">Qty / Items</th>
                <th className="px-3.5 py-2.5 text-right">Est. Area</th>
                <th className="px-3.5 py-2.5 text-right">Total (INR)</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Updated</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {filtered.map((e) => {
                const cust = db.customers.find((c) => c.id === e.customerId);
                const prj = db.projects.find((p) => p.id === e.projectId);
                const first = e.items[0];
                return (
                  <tr key={e.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                      <Link to={`/estimates/${e.id}`} className="hover:underline">{e.refId}</Link>
                    </td>
                    <td className="px-3.5 py-2.5 font-medium">{cust?.name ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-graphite-600 dark:text-graphite-300">{prj?.name ?? '—'}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {first
                        ? `${first.length}×${first.width} ${first.unit} · ${first.finishLabel}${e.items.length > 1 ? ` (+${e.items.length - 1})` : ''}`
                        : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{e.items.reduce((a, i) => a + i.quantity, 0)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{e.totalAreaSqFt} sq.ft</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{formatCurrency(e.totalAmount)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={e.status} /></td>
                    <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDate(e.updatedAt)}</td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Link to={`/estimates/${e.id}`}>
                          <Button variant="ghost" size="icon" title="Open estimate">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        {canCreate && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Duplicate"
                            onClick={() => duplicateEstimate(e.id)}
                          >
                            <Copy className="h-3.5 w-3.5" />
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

      {builderOpen && (
        <EstimateBuilderModal
          open={builderOpen}
          onClose={() => setBuilderOpen(false)}
          onCreated={(id) => {
            setBuilderOpen(false);
            navigate(`/estimates/${id}`);
          }}
        />
      )}

      {quickCustOpen && (
        <QuickCustomerModal
          open={quickCustOpen}
          onClose={() => setQuickCustOpen(false)}
          onAdd={(c, projectName) => {
            const cRes = addCustomer(c);
            if (cRes.ok && cRes.id && projectName.trim()) {
              addProject({
                customerId: cRes.id,
                name: projectName.trim(),
                siteCity: c.city,
                deliveryAddressLabel: c.addressLabel,
                notes: '',
              });
            }
            setQuickCustOpen(false);
          }}
        />
      )}
    </div>
  );
};

interface DraftItem {
  id: string;
  description: string;
  length: number;
  width: number;
  unit: MeasurementUnit;
  quantity: number;
  selectedSlabId: string;
  finishLabel: string;
  ratePerSqFt: number;
  labourCharge: number;
}

const EstimateBuilderModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
  initial?: Estimate;
}> = ({ open, onClose, onCreated, initial }) => {
  const { db, addEstimate } = useStoneWorksStore();
  const [customerId, setCustomerId] = useState(initial?.customerId ?? db.customers[0]?.id ?? '');
  const customerProjects = db.projects.filter((p) => p.customerId === customerId);
  const [projectId, setProjectId] = useState(initial?.projectId ?? customerProjects[0]?.id ?? db.projects[0]?.id ?? '');
  const [branchId, setBranchId] = useState(initial?.branchId ?? db.settings.branches[0]?.id ?? 'br_coimbatore');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [discountAmount, setDiscountAmount] = useState('0');
  const [terms, setTerms] = useState('50% advance on slab reservation; balance before dispatch. Demo quotation.');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const availableSlabs = db.slabs.filter((s) => s.status !== 'archived' && s.status !== 'rejected');

  const [items, setItems] = useState<DraftItem[]>([
    {
      id: generateId('ei'),
      description: 'Countertop Panel',
      length: 96,
      width: 30,
      unit: db.settings.defaultDimensionUnit,
      quantity: 1,
      selectedSlabId: availableSlabs[0]?.id ?? '',
      finishLabel: db.settings.dictionaries.finishes[0],
      ratePerSqFt: availableSlabs[0]?.ratePerSqFt ?? 320,
      labourCharge: round2(20 * db.settings.defaultLabourRatePerSqFt),
    },
  ]);

  const updateItem = (idx: number, patch: Partial<DraftItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, ...patch };
        if (patch.selectedSlabId !== undefined) {
          const sl = db.slabs.find((s) => s.id === patch.selectedSlabId);
          if (sl) {
            next.ratePerSqFt = sl.ratePerSqFt;
            next.finishLabel = sl.finishLabel;
          }
        }
        return next;
      })
    );
  };

  const totals = useMemo(() => {
    let area = 0;
    let mat = 0;
    let lab = 0;
    for (const it of items) {
      const a = computeAreaSqFt(it.length, it.width, it.unit, it.quantity);
      area += a;
      mat += a * it.ratePerSqFt;
      lab += it.labourCharge;
    }
    const disc = Math.max(0, Number(discountAmount) || 0);
    return {
      area: round2(area),
      mat: round2(mat),
      lab: round2(lab),
      total: round2(Math.max(0, mat + lab - disc)),
    };
  }, [items, discountAmount]);

  const handleSave = (submitImmediately: boolean) => {
    if (!customerId) return setError('Select a customer.');
    if (!projectId) return setError('Select a project.');
    if (!items.length || items.some((i) => !i.description.trim() || i.length <= 0 || i.width <= 0 || i.quantity <= 0)) {
      return setError('Each item needs a description and positive dimensions/quantity.');
    }
    const res = addEstimate({
      customerId,
      projectId,
      branchId,
      items: items.map((i) => ({ ...i, selectedSlabId: i.selectedSlabId || undefined })),
      discountAmount: Math.max(0, Number(discountAmount) || 0),
      terms,
      validUntil,
      notes,
      submitImmediately,
    });
    if (res.ok && res.id) onCreated(res.id);
    else setError(res.error || 'Could not create estimate.');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Customer Estimate"
      subtitle="Commercial area and quotation snapshot saved locally."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" onClick={() => handleSave(false)}>Save Draft</Button>
          <Button onClick={() => handleSave(true)}>Submit for Review</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Field label="Customer" required>
            <select
              value={customerId}
              onChange={(e) => {
                const cid = e.target.value;
                setCustomerId(cid);
                const firstPrj = db.projects.find((p) => p.customerId === cid);
                if (firstPrj) setProjectId(firstPrj.id);
              }}
              className={inputClass}
            >
              {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Project" required>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputClass}>
              {(customerProjects.length ? customerProjects : db.projects).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Branch" required>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputClass}>
              {db.settings.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Valid Until" required>
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputClass} />
          </Field>
        </div>

        {/* Line Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-graphite-500">Line Items &amp; Dimensions</h4>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    id: generateId('ei'),
                    description: 'Additional Stone Piece',
                    length: 48,
                    width: 24,
                    unit: 'in',
                    quantity: 1,
                    selectedSlabId: availableSlabs[0]?.id ?? '',
                    finishLabel: 'Polished',
                    ratePerSqFt: availableSlabs[0]?.ratePerSqFt ?? 320,
                    labourCharge: 800,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </Button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-sandstone-200 dark:border-graphite-800">
            <table className="w-full text-xs">
              <thead className="bg-sandstone-50 text-[10px] uppercase tracking-wider text-graphite-500 dark:bg-graphite-950/60">
                <tr>
                  <th className="px-2 py-2 text-left">Description</th>
                  <th className="px-2 py-2 text-left">Slab</th>
                  <th className="px-2 py-2 text-left">L × W / Unit</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-left">Finish</th>
                  <th className="px-2 py-2 text-right">Rate</th>
                  <th className="px-2 py-2 text-right">Labour</th>
                  <th className="px-2 py-2 text-right">Area</th>
                  <th className="px-2 py-2 text-right">Total</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
                {items.map((it, idx) => {
                  const area = computeAreaSqFt(it.length, it.width, it.unit, it.quantity);
                  const lineTot = round2(area * it.ratePerSqFt + it.labourCharge);
                  return (
                    <tr key={it.id}>
                      <td className="p-1.5 min-w-[140px]">
                        <input
                          value={it.description}
                          onChange={(e) => updateItem(idx, { description: e.target.value })}
                          className={`${inputClass} py-1 text-xs`}
                        />
                      </td>
                      <td className="p-1.5 min-w-[145px]">
                        <select
                          value={it.selectedSlabId}
                          onChange={(e) => updateItem(idx, { selectedSlabId: e.target.value })}
                          className={`${inputClass} py-1 text-xs`}
                        >
                          <option value="">(Unassigned)</option>
                          {availableSlabs.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.slabId} — {s.colourPattern}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0.1"
                            step="0.5"
                            value={it.length}
                            onChange={(e) => updateItem(idx, { length: Number(e.target.value) || 0 })}
                            className="w-14 rounded border border-sandstone-300 px-1.5 py-1 text-xs dark:border-graphite-700 dark:bg-graphite-950"
                          />
                          <span>×</span>
                          <input
                            type="number"
                            min="0.1"
                            step="0.5"
                            value={it.width}
                            onChange={(e) => updateItem(idx, { width: Number(e.target.value) || 0 })}
                            className="w-14 rounded border border-sandstone-300 px-1.5 py-1 text-xs dark:border-graphite-700 dark:bg-graphite-950"
                          />
                          <select
                            value={it.unit}
                            onChange={(e) => updateItem(idx, { unit: e.target.value as MeasurementUnit })}
                            className="rounded border border-sandstone-300 px-1 py-1 text-xs dark:border-graphite-700 dark:bg-graphite-950"
                          >
                            <option value="in">in</option>
                            <option value="ft">ft</option>
                            <option value="cm">cm</option>
                            <option value="m">m</option>
                          </select>
                        </div>
                      </td>
                      <td className="p-1.5 w-14">
                        <input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) || 1 })}
                          className="w-12 rounded border border-sandstone-300 px-1.5 py-1 text-xs text-right dark:border-graphite-700 dark:bg-graphite-950"
                        />
                      </td>
                      <td className="p-1.5 min-w-[95px]">
                        <select
                          value={it.finishLabel}
                          onChange={(e) => updateItem(idx, { finishLabel: e.target.value })}
                          className={`${inputClass} py-1 text-xs`}
                        >
                          {db.settings.dictionaries.finishes.map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                      </td>
                      <td className="p-1.5 w-20">
                        <input
                          type="number"
                          min="0"
                          value={it.ratePerSqFt}
                          onChange={(e) => updateItem(idx, { ratePerSqFt: Number(e.target.value) || 0 })}
                          className="w-16 rounded border border-sandstone-300 px-1.5 py-1 text-xs text-right dark:border-graphite-700 dark:bg-graphite-950"
                        />
                      </td>
                      <td className="p-1.5 w-20">
                        <input
                          type="number"
                          min="0"
                          value={it.labourCharge}
                          onChange={(e) => updateItem(idx, { labourCharge: Number(e.target.value) || 0 })}
                          className="w-16 rounded border border-sandstone-300 px-1.5 py-1 text-xs text-right dark:border-graphite-700 dark:bg-graphite-950"
                        />
                      </td>
                      <td className="p-1.5 text-right font-mono whitespace-nowrap">{area} sq.ft</td>
                      <td className="p-1.5 text-right font-mono font-semibold whitespace-nowrap">{formatCurrency(lineTot)}</td>
                      <td className="p-1.5">
                        {items.length > 1 && (
                          <button
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-graphite-400 hover:text-rose-600 cursor-pointer"
                            aria-label="Remove row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <Field label="Terms">
              <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Notes">
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional estimator note" className={inputClass} />
            </Field>
          </div>
          <div className="rounded-xl border border-sandstone-200 bg-sandstone-50 p-4 space-y-2 text-xs dark:border-graphite-800 dark:bg-graphite-950/60">
            <div className="flex justify-between"><span>Total Snapshot Area</span><span className="font-mono font-semibold">{totals.area} sq.ft</span></div>
            <div className="flex justify-between"><span>Material Subtotal</span><span className="font-mono">{formatCurrency(totals.mat)}</span></div>
            <div className="flex justify-between"><span>Labour Charges</span><span className="font-mono">{formatCurrency(totals.lab)}</span></div>
            <div className="flex items-center justify-between gap-2">
              <span>Discount (INR)</span>
              <input
                type="number"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-24 rounded border border-sandstone-300 bg-white px-2 py-1 text-right font-mono text-xs dark:border-graphite-700 dark:bg-graphite-900"
              />
            </div>
            <div className="flex justify-between border-t border-sandstone-300 pt-2 text-sm font-bold dark:border-graphite-700">
              <span>Quotation Total</span>
              <span className="text-bronze-700 dark:text-bronze-300 font-mono">{formatCurrency(totals.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const QuickCustomerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onAdd: (
    cust: { name: string; contactPerson: string; phone: string; city: string; addressLabel: string; notes: string },
    projectName: string
  ) => void;
}> = ({ open, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('+91 98400 00000');
  const [city, setCity] = useState('Coimbatore');
  const [addressLabel, setAddressLabel] = useState('');
  const [projectName, setProjectName] = useState('');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick Add Customer & Project"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!name.trim()}
            onClick={() =>
              onAdd(
                { name: name.trim(), contactPerson: contactPerson.trim() || name.trim(), phone, city, addressLabel: addressLabel.trim() || city, notes: 'Fictional demo customer.' },
                projectName
              )
            }
          >
            Save Customer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Customer / Studio Name" required>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Pallava Living Spaces" />
        </Field>
        <Field label="Contact Person">
          <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City"><input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} /></Field>
          <Field label="Phone"><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></Field>
        </div>
        <Field label="Address Label"><input value={addressLabel} onChange={(e) => setAddressLabel(e.target.value)} className={inputClass} /></Field>
        <Field label="Initial Project Name (optional)"><input value={projectName} onChange={(e) => setProjectName(e.target.value)} className={inputClass} /></Field>
      </div>
    </Modal>
  );
};
