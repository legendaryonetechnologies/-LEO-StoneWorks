import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  List,
  Search,
  Download,
  Upload,
  Eye,
  Copy,
  Edit2,
  Archive,
  Layers,
} from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { getSlabStockSummary } from '@/lib/selectors';
import {
  buildStonePreviewSvg,
  computeAreaSqFt,
  convertFromInches,
  formatArea,
  formatCurrency,
  formatDate,
  generateRefCode,
} from '@/lib/utils';
import { slabSchema } from '@/lib/validation';
import { exportToCsv, exportToExcel, exportToPdf, parseSpreadsheetFile } from '@/lib/exports';
import { Button, StatusBadge } from '@/components/common/ui';
import { EmptyState, Field, inputClass, Modal, PageHeader } from '@/components/common/overlays';
import type { MeasurementUnit, Slab, SlabStatus } from '@/types/domain';

export const CataloguePage: React.FC = () => {
  const {
    db,
    branchFilter,
    addSlab,
    updateSlab,
    duplicateSlab,
    setSlabStatus,
    importSlabs,
    pushToast,
  } = useStoneWorksStore();

  const canCreate = can(db.activeRole, 'catalogue', 'create');
  const canUpdate = can(db.activeRole, 'catalogue', 'update');
  const canArchive = can(db.activeRole, 'catalogue', 'archive');
  const canExport = can(db.activeRole, 'catalogue', 'export');

  const [viewMode, setViewMode] = useState<'gallery' | 'table'>('gallery');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active_all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [unitView, setUnitView] = useState<MeasurementUnit>(db.settings.defaultDimensionUnit);
  const [sortBy, setSortBy] = useState<'updatedAt' | 'slabId' | 'area' | 'rate'>('updatedAt');

  const [formOpen, setFormOpen] = useState(false);
  const [editingSlab, setEditingSlab] = useState<Slab | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<Array<Record<string, unknown>>>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.slabs
      .filter((s) => {
        if (branchFilter !== 'all' && s.branchId !== branchFilter) return false;
        if (statusFilter === 'active_all' && s.status === 'archived') return false;
        if (statusFilter !== 'active_all' && statusFilter !== 'all' && s.status !== statusFilter)
          return false;
        if (categoryFilter !== 'all' && s.stoneCategory !== categoryFilter) return false;
        if (gradeFilter !== 'all' && s.grade !== gradeFilter) return false;
        if (q) {
          const lot = db.sourceLots.find((l) => l.id === s.sourceLotId)?.lotCode ?? '';
          return (
            s.slabId.toLowerCase().includes(q) ||
            s.colourPattern.toLowerCase().includes(q) ||
            s.stoneCategory.toLowerCase().includes(q) ||
            s.yardLocation.toLowerCase().includes(q) ||
            lot.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'slabId') return a.slabId.localeCompare(b.slabId);
        if (sortBy === 'area') return b.calculatedAreaSqFt - a.calculatedAreaSqFt;
        if (sortBy === 'rate') return b.ratePerSqFt - a.ratePerSqFt;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [db.slabs, db.sourceLots, branchFilter, search, categoryFilter, statusFilter, gradeFilter, sortBy]);

  const handleExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    const rows = filtered.map((s) => {
      const lot = db.sourceLots.find((l) => l.id === s.sourceLotId)?.lotCode ?? '—';
      const stock = getSlabStockSummary(s, db.reservations);
      return {
        'Slab ID': s.slabId,
        Category: s.stoneCategory,
        'Colour / Pattern': s.colourPattern,
        'Thickness (mm)': s.thicknessMm,
        'Dimensions (in)': `${s.lengthIn} × ${s.widthIn}`,
        'Full Area (sq.ft)': s.calculatedAreaSqFt,
        'Remaining (sq.ft)': stock.remainingAvailableSqFt,
        Grade: s.grade,
        Finish: s.finishLabel,
        'Source Lot': lot,
        Location: s.yardLocation,
        'Rate (INR/sq.ft)': s.ratePerSqFt,
        Status: s.status,
      };
    });
    if (kind === 'csv') exportToCsv('leo-stoneworks-slabs.csv', rows);
    if (kind === 'xlsx') exportToExcel('leo-stoneworks-slabs.xlsx', 'Slabs', rows);
    if (kind === 'pdf') {
      exportToPdf(
        'Slab & Material Catalogue',
        `${filtered.length} slabs in current filtered view`,
        ['Slab ID', 'Category', 'Colour/Pattern', 'Thick.', 'Area (sq.ft)', 'Rem.', 'Rate', 'Status'],
        filtered.map((s) => [
          s.slabId,
          s.stoneCategory,
          s.colourPattern,
          `${s.thicknessMm}mm`,
          s.calculatedAreaSqFt,
          getSlabStockSummary(s, db.reservations).remainingAvailableSqFt,
          formatCurrency(s.ratePerSqFt),
          s.status,
        ]),
        db.settings,
        'leo-stoneworks-slabs.pdf'
      );
    }
    pushToast({ title: `Exported ${filtered.length} slabs (${kind.toUpperCase()})`, variant: 'success' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      const errs: string[] = [];
      const existing = new Set(db.slabs.map((s) => s.slabId.toLowerCase()));
      rows.forEach((r, idx) => {
        const sid = String(r.slabId || r['Slab ID'] || '').trim();
        if (!sid) errs.push(`Row ${idx + 2}: missing Slab ID`);
        else if (existing.has(sid.toLowerCase())) errs.push(`Row ${idx + 2}: duplicate Slab ID "${sid}"`);
      });
      setImportPreview(rows);
      setImportErrors(errs);
    } catch {
      pushToast({ title: 'Could not read spreadsheet file', variant: 'error' });
    }
  };

  const confirmImport = () => {
    const mapped = importPreview
      .map((r, i) => {
        const slabId = String(r.slabId || r['Slab ID'] || '').trim();
        const cat = String(r.stoneCategory || r.Category || 'Granite').trim();
        const pattern = String(r.colourPattern || r['Colour / Pattern'] || 'Imported Slab').trim();
        const lengthIn = Number(r.lengthIn || r.Length || 108) || 108;
        const widthIn = Number(r.widthIn || r.Width || 64) || 64;
        const thicknessMm = Number(r.thicknessMm || r['Thickness (mm)'] || 20) || 20;
        const ratePerSqFt = Number(r.ratePerSqFt || r['Rate (INR/sq.ft)'] || 250) || 250;
        return {
          slabId,
          stoneCategory: cat,
          colourPattern: pattern,
          thicknessMm,
          lengthIn,
          widthIn,
          grade: String(r.grade || r.Grade || 'Selected'),
          finishLabel: String(r.finishLabel || r.Finish || 'Polished'),
          sourceLotId: db.sourceLots[0]?.id || '',
          yardLocation: String(r.yardLocation || r.Location || db.settings.dictionaries.yardLocations[0]),
          branchId: db.settings.branches[0]?.id || 'br_coimbatore',
          imageUrl: buildStonePreviewSvg(`${slabId} · ${pattern}`, cat, '#555860', '#c8b69f', '#3d4047', i + 200),
          ratePerSqFt,
          status: 'available' as SlabStatus,
          notes: 'Imported via CSV/Excel preview.',
        };
      })
      .filter((r) => Boolean(r.slabId));
    const res = importSlabs(mapped);
    if (res.ok) {
      setImportOpen(false);
      setImportPreview([]);
      setImportErrors([]);
    } else {
      pushToast({ title: res.error || 'Import failed', variant: 'error' });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Slab & Material Catalogue"
        subtitle="Unique slab gallery, dimension conversions, lot lineage and stock status. No cutting or structural safety guidance."
        actions={
          <>
            {canExport && (
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
                  PDF
                </Button>
              </div>
            )}
            {canCreate && (
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Import
              </Button>
            )}
            {canCreate && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingSlab(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Register Slab
              </Button>
            )}
          </>
        }
      />

      {/* Filters toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sandstone-200 bg-white p-3 dark:border-graphite-800 dark:bg-graphite-900">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by slab ID, colour, lot or bay…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="all">All Categories</option>
          {db.settings.dictionaries.stoneCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="all">All Grades</option>
          {db.settings.dictionaries.grades.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="active_all">Active (excl. Archived)</option>
          <option value="available">Available</option>
          <option value="reserved">Reserved</option>
          <option value="partially_used">Partially Used</option>
          <option value="used">Used</option>
          <option value="held">Held</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
          <option value="all">All incl. Archived</option>
        </select>
        <select
          value={unitView}
          onChange={(e) => setUnitView(e.target.value as MeasurementUnit)}
          title="Display dimensions unit"
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="in">Dims: in</option>
          <option value="ft">Dims: ft</option>
          <option value="cm">Dims: cm</option>
          <option value="m">Dims: m</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="h-8 rounded-md border border-sandstone-300 bg-white px-2 text-xs dark:border-graphite-700 dark:bg-graphite-950"
        >
          <option value="updatedAt">Sort: Recent</option>
          <option value="slabId">Sort: Slab ID</option>
          <option value="area">Sort: Area</option>
          <option value="rate">Sort: Rate</option>
        </select>
        <div className="flex rounded-md border border-sandstone-300 overflow-hidden dark:border-graphite-700">
          <button
            onClick={() => setViewMode('gallery')}
            className={`px-2 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
              viewMode === 'gallery'
                ? 'bg-graphite-900 text-white dark:bg-bronze-600'
                : 'bg-white text-graphite-600 dark:bg-graphite-950 dark:text-sandstone-300'
            }`}
            aria-label="Gallery view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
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
          icon={<Layers className="h-5 w-5" />}
          title="No slabs match the current filters"
          description="Try clearing search text or switching status filter to view archived or held slabs."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setGradeFilter('all');
                setStatusFilter('active_all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : viewMode === 'gallery' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((s) => {
            const stock = getSlabStockSummary(s, db.reservations);
            const lot = db.sourceLots.find((l) => l.id === s.sourceLotId)?.lotCode ?? '—';
            const usedPct =
              s.calculatedAreaSqFt > 0
                ? Math.min(100, Math.round(((stock.consumedAreaSqFt + stock.activeReservedSqFt) / s.calculatedAreaSqFt) * 100))
                : 0;
            return (
              <div
                key={s.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-sandstone-200 bg-white shadow-xs hover:shadow-md hover:border-bronze-300 transition-all dark:border-graphite-800 dark:bg-graphite-900"
              >
                <Link to={`/catalogue/${s.id}`} className="relative block aspect-[12/7] overflow-hidden bg-graphite-800">
                  <img
                    src={s.imageUrl}
                    alt={`${s.slabId} ${s.colourPattern}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute top-2.5 right-2.5">
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="absolute top-2.5 left-2.5 rounded bg-graphite-950/75 px-1.5 py-0.5 text-[10px] font-mono text-sandstone-100">
                    {s.thicknessMm} mm
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-3.5 gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/catalogue/${s.id}`}
                        className="block truncate text-sm font-semibold text-graphite-900 hover:text-bronze-700 dark:text-sandstone-50 dark:hover:text-bronze-300"
                      >
                        {s.colourPattern}
                      </Link>
                      <div className="text-[11px] font-mono text-graphite-500">
                        {s.slabId} · {lot}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-bronze-700 dark:text-bronze-300">
                        {formatCurrency(s.ratePerSqFt)}
                      </div>
                      <div className="text-[10px] text-graphite-400">/sq.ft</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg bg-sandstone-50 px-2.5 py-2 text-[11px] dark:bg-graphite-950/60">
                    <span className="text-graphite-500">Dimensions</span>
                    <span className="text-right font-mono font-medium">
                      {convertFromInches(s.lengthIn, unitView)} × {convertFromInches(s.widthIn, unitView)} {unitView}
                    </span>
                    <span className="text-graphite-500">Total Area</span>
                    <span className="text-right font-medium">{formatArea(s.calculatedAreaSqFt, db.settings.defaultAreaUnit)}</span>
                    <span className="text-graphite-500">Remaining</span>
                    <span className="text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatArea(stock.remainingAvailableSqFt, db.settings.defaultAreaUnit)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-graphite-500">
                      <span>{s.stoneCategory} · {s.grade}</span>
                      <span>{usedPct}% allocated/used</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-sandstone-200 overflow-hidden dark:bg-graphite-800">
                      <div
                        className="h-full rounded-full bg-bronze-500 transition-all"
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-sandstone-100 pt-2.5 dark:border-graphite-800">
                    <span className="truncate text-[11px] text-graphite-500">{s.yardLocation}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link to={`/catalogue/${s.id}`}>
                        <Button variant="ghost" size="icon" title="View details">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      {canUpdate && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Edit slab"
                          onClick={() => {
                            setEditingSlab(s);
                            setFormOpen(true);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canCreate && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Duplicate slab"
                          onClick={() => duplicateSlab(s.id)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-sandstone-200 bg-white dark:border-graphite-800 dark:bg-graphite-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sandstone-200 bg-sandstone-50 text-[11px] font-semibold uppercase tracking-wider text-graphite-500 dark:border-graphite-800 dark:bg-graphite-950/60">
              <tr>
                <th className="px-3.5 py-2.5">Slab ID</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5">Colour / Pattern</th>
                <th className="px-3.5 py-2.5">Thick.</th>
                <th className="px-3.5 py-2.5">Dimensions ({unitView})</th>
                <th className="px-3.5 py-2.5 text-right">Calc. Area</th>
                <th className="px-3.5 py-2.5 text-right">Remaining</th>
                <th className="px-3.5 py-2.5 text-right">Rate</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Updated</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-graphite-800">
              {filtered.map((s) => {
                const stock = getSlabStockSummary(s, db.reservations);
                return (
                  <tr key={s.id} className="hover:bg-sandstone-50/70 dark:hover:bg-graphite-800/50">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-bronze-700 dark:text-bronze-300">
                      <Link to={`/catalogue/${s.id}`} className="hover:underline">
                        {s.slabId}
                      </Link>
                    </td>
                    <td className="px-3.5 py-2.5">{s.stoneCategory}</td>
                    <td className="px-3.5 py-2.5 font-medium">{s.colourPattern}</td>
                    <td className="px-3.5 py-2.5 font-mono">{s.thicknessMm} mm</td>
                    <td className="px-3.5 py-2.5 font-mono whitespace-nowrap">
                      {convertFromInches(s.lengthIn, unitView)} × {convertFromInches(s.widthIn, unitView)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{s.calculatedAreaSqFt} sq.ft</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {stock.remainingAvailableSqFt} sq.ft
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">{formatCurrency(s.ratePerSqFt)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={s.status} /></td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-graphite-500">{formatDate(s.updatedAt)}</td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Link to={`/catalogue/${s.id}`}>
                          <Button variant="ghost" size="icon" title="View">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        {canUpdate && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit"
                            onClick={() => {
                              setEditingSlab(s);
                              setFormOpen(true);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canArchive && s.status !== 'archived' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Archive"
                            onClick={() => setSlabStatus(s.id, 'archived', 'Archived from table')}
                          >
                            <Archive className="h-3.5 w-3.5" />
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

      {/* Create/Edit Slab Modal */}
      {formOpen && (
        <SlabFormModal
          open={formOpen}
          editing={editingSlab}
          onClose={() => setFormOpen(false)}
          onSave={(payload) => {
            const res = editingSlab
              ? updateSlab(editingSlab.id, payload)
              : addSlab(payload);
            if (res.ok) setFormOpen(false);
            return res;
          }}
        />
      )}

      {/* Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Slabs (CSV / Excel)"
        subtitle="Preview rows and check duplicate Slab IDs before importing into local browser storage."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button disabled={!importPreview.length} onClick={confirmImport}>
              Import Valid Rows
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-lg border border-dashed border-sandstone-300 bg-sandstone-50 p-4 text-xs dark:border-graphite-700 dark:bg-graphite-950/50">
            <p className="mb-2 text-graphite-600 dark:text-graphite-300">
              Expected columns: <code>slabId</code>, <code>stoneCategory</code>, <code>colourPattern</code>, <code>thicknessMm</code>, <code>lengthIn</code>, <code>widthIn</code>, <code>ratePerSqFt</code>, <code>grade</code>, <code>yardLocation</code>.
            </p>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleImportFile} className="text-xs" />
          </div>
          {importErrors.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <div className="font-semibold mb-1">Row-level notices ({importErrors.length}):</div>
              <ul className="list-disc pl-4 space-y-0.5 max-h-24 overflow-y-auto">
                {importErrors.slice(0, 12).map((er, i) => <li key={i}>{er}</li>)}
              </ul>
            </div>
          )}
          {importPreview.length > 0 && (
            <div className="text-xs text-graphite-600 dark:text-graphite-300">
              Previewing {importPreview.length} row(s). Duplicates will be skipped automatically.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

const SlabFormModal: React.FC<{
  open: boolean;
  editing: Slab | null;
  onClose: () => void;
  onSave: (
    payload: Omit<Slab, 'id' | 'calculatedAreaSqFt' | 'consumedAreaSqFt' | 'offcutRecoveredSqFt' | 'createdAt' | 'updatedAt'>
  ) => { ok: boolean; error?: string };
}> = ({ open, editing, onClose, onSave }) => {
  const { db } = useStoneWorksStore();
  const defaultCode = useMemo(
    () => generateRefCode(db.settings.numbering.slab, db.slabs.map((s) => s.slabId)),
    [db.settings.numbering.slab, db.slabs]
  );

  const [slabId, setSlabId] = useState(editing?.slabId ?? defaultCode);
  const [stoneCategory, setStoneCategory] = useState(editing?.stoneCategory ?? db.settings.dictionaries.stoneCategories[0]);
  const [colourPattern, setColourPattern] = useState(editing?.colourPattern ?? '');
  const [thicknessMm, setThicknessMm] = useState(String(editing?.thicknessMm ?? 20));
  const [lengthIn, setLengthIn] = useState(String(editing?.lengthIn ?? 116));
  const [widthIn, setWidthIn] = useState(String(editing?.widthIn ?? 68));
  const [grade, setGrade] = useState(editing?.grade ?? db.settings.dictionaries.grades[0]);
  const [finishLabel, setFinishLabel] = useState(editing?.finishLabel ?? db.settings.dictionaries.finishes[0]);
  const [sourceLotId, setSourceLotId] = useState(editing?.sourceLotId ?? db.sourceLots[0]?.id ?? '');
  const [yardLocation, setYardLocation] = useState(editing?.yardLocation ?? db.settings.dictionaries.yardLocations[0]);
  const [branchId, setBranchId] = useState(editing?.branchId ?? db.settings.branches[0]?.id ?? 'br_coimbatore');
  const [ratePerSqFt, setRatePerSqFt] = useState(String(editing?.ratePerSqFt ?? 320));
  const [status, setStatus] = useState<SlabStatus>(editing?.status ?? 'available');
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [error, setError] = useState('');

  const previewArea = computeAreaSqFt(Number(lengthIn) || 0, Number(widthIn) || 0, 'in', 1);

  const handleFilePreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = slabSchema.safeParse({
      slabId,
      stoneCategory,
      colourPattern,
      thicknessMm: Number(thicknessMm),
      lengthIn: Number(lengthIn),
      widthIn: Number(widthIn),
      grade,
      finishLabel,
      sourceLotId,
      yardLocation,
      branchId,
      ratePerSqFt: Number(ratePerSqFt),
      status,
      imageUrl,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Validation failed.');
      return;
    }
    const finalImg =
      imageUrl ||
      buildStonePreviewSvg(
        `${slabId} · ${colourPattern}`,
        `${stoneCategory} · ${thicknessMm}mm`,
        '#4c4f57',
        '#d5c5b2',
        '#2f3137',
        slabId.length + colourPattern.length
      );
    const res = onSave({
      ...parsed.data,
      imageUrl: finalImg,
      notes: parsed.data.notes || '',
    });
    if (!res.ok) setError(res.error || 'Could not save slab.');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Slab ${editing.slabId}` : 'Register New Slab'}
      subtitle="Recorded dimensions auto-calculate commercial area in sq.ft and sq.m."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}>{editing ? 'Save Changes' : 'Create Slab'}</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Slab ID" required>
            <input value={slabId} onChange={(e) => setSlabId(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Stone Category" required>
            <select value={stoneCategory} onChange={(e) => setStoneCategory(e.target.value)} className={inputClass}>
              {db.settings.dictionaries.stoneCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Colour / Pattern" required>
            <input
              value={colourPattern}
              onChange={(e) => setColourPattern(e.target.value)}
              placeholder="e.g. Bronze Canyon"
              className={inputClass}
            />
          </Field>
          <Field label="Length (inches)" required>
            <input type="number" min="1" step="0.5" value={lengthIn} onChange={(e) => setLengthIn(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Width (inches)" required>
            <input type="number" min="1" step="0.5" value={widthIn} onChange={(e) => setWidthIn(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Thickness (mm)" required>
            <input type="number" min="1" step="1" value={thicknessMm} onChange={(e) => setThicknessMm(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Grade Label" required>
            <select value={grade} onChange={(e) => setGrade(e.target.value)} className={inputClass}>
              {db.settings.dictionaries.grades.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Finish Label" required>
            <select value={finishLabel} onChange={(e) => setFinishLabel(e.target.value)} className={inputClass}>
              {db.settings.dictionaries.finishes.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Rate (INR / sq.ft)" required>
            <input type="number" min="0" step="1" value={ratePerSqFt} onChange={(e) => setRatePerSqFt(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Source Lot" required>
            <select value={sourceLotId} onChange={(e) => setSourceLotId(e.target.value)} className={inputClass}>
              {db.sourceLots.map((l) => <option key={l.id} value={l.id}>{l.lotCode} — {l.quarryLabel}</option>)}
            </select>
          </Field>
          <Field label="Branch" required>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputClass}>
              {db.settings.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Yard Location" required>
            <select value={yardLocation} onChange={(e) => setYardLocation(e.target.value)} className={inputClass}>
              {db.settings.dictionaries.yardLocations.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as SlabStatus)} className={inputClass}>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="partially_used">Partially Used</option>
              <option value="used">Used</option>
              <option value="held">Held</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
          <Field label="Local Image Preview (optional)" className="sm:col-span-2">
            <input type="file" accept="image/*" onChange={handleFilePreview} className="text-xs w-full" />
          </Field>
        </div>

        <div className="rounded-lg bg-sandstone-100 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs dark:bg-graphite-950/60">
          <span>
            Calculated Area:{' '}
            <strong className="font-mono text-bronze-700 dark:text-bronze-300">
              {previewArea} sq.ft
            </strong>{' '}
            ({(previewArea * 0.092903).toFixed(2)} sq.m)
          </span>
          <span>
            Est. Slab Value:{' '}
            <strong>{formatCurrency(previewArea * (Number(ratePerSqFt) || 0))}</strong>
          </span>
        </div>

        <Field label="Notes (manual record label only)">
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Visual tone notes, lot reference, surface label…"
            className={inputClass}
          />
        </Field>
      </form>
    </Modal>
  );
};
