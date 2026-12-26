import { create } from 'zustand';
import type {
  ActivityLog,
  AppSettings,
  Customer,
  Estimate,
  EstimateLineItem,
  JobInvoice,
  JobStage,
  NotificationItem,
  PaymentEntry,
  Project,
  PurchaseEntry,
  QualityDispatchRecord,
  RoleId,
  Slab,
  SlabReservation,
  SlabStatus,
  SourceLot,
  StockMovement,
  StoneWorksDatabase,
  Supplier,
  WorkshopJob,
} from '@/types/domain';
import { createSeedDatabase } from '@/data/seedData';
import { computeAreaSqFt, generateId, generateRefCode, round2 } from '@/lib/utils';
import { ROLES } from '@/lib/permissions';
import { getSlabStockSummary } from '@/lib/selectors';
import { databaseBackupSchema } from '@/lib/validation';

const STORAGE_KEY = 'leo_stoneworks_db_v1';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

function loadInitialDb(): StoneWorksDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoneWorksDatabase;
      if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.slabs)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed if storage is unavailable or corrupted
  }
  const seed = createSeedDatabase();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore storage quota errors
  }
  return seed;
}

function persistDb(db: StoneWorksDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function applyThemeClass(theme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function createActivity(
  db: StoneWorksDatabase,
  entityType: string,
  entityId: string,
  action: string,
  summary: string,
  refId?: string
): ActivityLog {
  const roleDef = ROLES[db.activeRole];
  return {
    id: generateId('act'),
    entityType,
    entityId,
    refId,
    action,
    summary,
    actorName: roleDef.actorName,
    actorRole: db.activeRole,
    timestamp: new Date().toISOString(),
  };
}

interface StoneWorksStore {
  db: StoneWorksDatabase;
  toasts: ToastMessage[];
  branchFilter: string;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  setBranchFilter: (branchId: string) => void;

  // Role & theme & settings
  setActiveRole: (role: RoleId) => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Source lots & suppliers & customers & projects
  addSourceLot: (lot: Omit<SourceLot, 'id'>) => ActionResult;
  addSupplier: (supplier: Omit<Supplier, 'id' | 'code' | 'createdAt'>) => ActionResult;
  addCustomer: (customer: Omit<Customer, 'id' | 'code' | 'createdAt'>) => ActionResult;
  addProject: (project: Omit<Project, 'id' | 'code' | 'createdAt'>) => ActionResult;

  // Module 01: Slabs
  addSlab: (input: Omit<Slab, 'id' | 'calculatedAreaSqFt' | 'consumedAreaSqFt' | 'offcutRecoveredSqFt' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateSlab: (id: string, patch: Partial<Omit<Slab, 'id' | 'createdAt'>>) => ActionResult;
  duplicateSlab: (id: string) => ActionResult;
  setSlabStatus: (id: string, status: SlabStatus, reason: string) => ActionResult;
  importSlabs: (rows: Array<Omit<Slab, 'id' | 'calculatedAreaSqFt' | 'consumedAreaSqFt' | 'offcutRecoveredSqFt' | 'createdAt' | 'updatedAt'>>) => ActionResult;

  // Module 02: Estimates
  addEstimate: (input: {
    customerId: string;
    projectId: string;
    branchId: string;
    items: Array<Omit<EstimateLineItem, 'areaSqFt' | 'lineTotal'>>;
    discountAmount: number;
    terms: string;
    validUntil: string;
    notes: string;
    submitImmediately?: boolean;
  }) => ActionResult;
  updateEstimate: (
    id: string,
    input: {
      customerId: string;
      projectId: string;
      branchId: string;
      items: Array<Omit<EstimateLineItem, 'areaSqFt' | 'lineTotal'>>;
      discountAmount: number;
      terms: string;
      validUntil: string;
      notes: string;
    }
  ) => ActionResult;
  transitionEstimateStatus: (
    id: string,
    status: Estimate['status'],
    reason?: string
  ) => ActionResult;
  duplicateEstimate: (id: string) => ActionResult;
  convertEstimateToJob: (estimateId: string, assignedStaffId?: string) => ActionResult;

  // Module 03: Reservations
  addReservation: (input: {
    slabId: string;
    estimateId?: string;
    customerId?: string;
    reservedAreaSqFt: number;
    location: string;
    reservationReference: string;
    movementReason: string;
    reservedUntil: string;
    notes?: string;
  }) => ActionResult;
  releaseReservation: (id: string, reason: string) => ActionResult;
  consumeReservation: (id: string, amountSqFt: number, jobId?: string, reason?: string) => ActionResult;
  holdReservation: (id: string, reason: string) => ActionResult;

  // Module 04: Workshop Jobs
  addJob: (input: Omit<WorkshopJob, 'id' | 'refId' | 'comments' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateJob: (id: string, patch: Partial<Omit<WorkshopJob, 'id' | 'refId' | 'createdAt'>>) => ActionResult;
  setJobStage: (id: string, stage: JobStage, note?: string) => ActionResult;
  logJobConsumption: (
    id: string,
    actualUsedAreaSqFt: number,
    offcutAreaSqFt: number,
    wastageAreaSqFt: number,
    slabIdForOffcut?: string
  ) => ActionResult;
  addJobComment: (id: string, text: string) => ActionResult;

  // Module 05: Quality & Dispatch
  addDispatch: (input: Omit<QualityDispatchRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt'>) => ActionResult;
  updateDispatch: (id: string, patch: Partial<Omit<QualityDispatchRecord, 'id' | 'refId' | 'createdAt'>>) => ActionResult;

  // Module 06: Purchasing & Accounts
  addPurchase: (input: {
    supplierId: string;
    sourceLotId?: string;
    incomingSlabRef: string;
    slabIds: string[];
    purchaseAreaSqFt: number;
    purchaseValue: number;
    extrasCost: number;
    entryDate: string;
    notes: string;
  }) => ActionResult;
  addInvoice: (input: {
    jobId?: string;
    estimateId?: string;
    customerId: string;
    materialValue: number;
    labourValue: number;
    extrasValue: number;
    discountValue: number;
    estimatedCost: number;
    dueDate: string;
    notes: string;
    postImmediately?: boolean;
  }) => ActionResult;
  updateInvoiceStatus: (id: string, status: JobInvoice['status']) => ActionResult;
  recordPayment: (input: {
    direction: 'inflow' | 'outflow';
    linkedType: 'invoice' | 'purchase';
    linkedId: string;
    amount: number;
    method: string;
    referenceNote: string;
    date: string;
  }) => ActionResult;
  reversePayment: (paymentId: string) => ActionResult;

  // Backup & reset
  restoreDatabaseFromJson: (jsonText: string) => ActionResult;
  resetDemoData: () => void;
}

const initialDb = loadInitialDb();
applyThemeClass(initialDb.settings.theme);

export const useStoneWorksStore = create<StoneWorksStore>((set, get) => {
  const commit = (
    updater: (draft: StoneWorksDatabase) => StoneWorksDatabase,
    toast?: Omit<ToastMessage, 'id'>
  ) => {
    set((state) => {
      const next = updater(state.db);
      persistDb(next);
      return { db: next };
    });
    if (toast) get().pushToast(toast);
  };

  return {
    db: initialDb,
    toasts: [],
    branchFilter: 'all',

    pushToast: (toast) => {
      const id = generateId('toast');
      set((state) => ({ toasts: [...state.toasts.slice(-4), { ...toast, id }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },

    dismissToast: (id) => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    },

    setBranchFilter: (branchId) => set({ branchFilter: branchId }),

    setActiveRole: (role) => {
      const roleDef = ROLES[role];
      commit(
        (db) => ({ ...db, activeRole: role }),
        {
          title: `Switched role to ${roleDef.shortLabel}`,
          description: `Demo persona: ${roleDef.actorName} (simulated frontend access control)`,
          variant: 'info',
        }
      );
    },

    toggleTheme: () => {
      const nextTheme = get().db.settings.theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(nextTheme);
      commit((db) => ({
        ...db,
        settings: { ...db.settings, theme: nextTheme },
      }));
    },

    updateSettings: (patch) => {
      if (patch.theme) applyThemeClass(patch.theme);
      commit(
        (db) => ({
          ...db,
          settings: { ...db.settings, ...patch },
          activities: [
            createActivity(db, 'settings', 'settings', 'update', 'Updated application settings'),
            ...db.activities.slice(0, 199),
          ],
        }),
        { title: 'Settings saved', variant: 'success' }
      );
    },

    markNotificationRead: (id) => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },

    markAllNotificationsRead: () => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    addSourceLot: (lot) => {
      const db = get().db;
      if (db.sourceLots.some((l) => l.lotCode.toLowerCase() === lot.lotCode.toLowerCase())) {
        return { ok: false, error: `Lot code ${lot.lotCode} already exists.` };
      }
      const id = generateId('lot');
      commit(
        (curr) => ({
          ...curr,
          sourceLots: [{ ...lot, id }, ...curr.sourceLots],
          activities: [
            createActivity(curr, 'lot', id, 'create', `Created source lot ${lot.lotCode}`, lot.lotCode),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Lot ${lot.lotCode} added`, variant: 'success' }
      );
      return { ok: true, id };
    },

    addSupplier: (supplier) => {
      const id = generateId('sup');
      const code = `SUP-${String(get().db.suppliers.length + 1).padStart(3, '0')}`;
      commit(
        (curr) => ({
          ...curr,
          suppliers: [{ ...supplier, id, code, createdAt: new Date().toISOString() }, ...curr.suppliers],
          activities: [
            createActivity(curr, 'supplier', id, 'create', `Added supplier ${supplier.name}`, code),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Supplier ${supplier.name} added`, variant: 'success' }
      );
      return { ok: true, id };
    },

    addCustomer: (customer) => {
      const id = generateId('cus');
      const code = `CUS-${String(get().db.customers.length + 1).padStart(3, '0')}`;
      commit(
        (curr) => ({
          ...curr,
          customers: [{ ...customer, id, code, createdAt: new Date().toISOString() }, ...curr.customers],
          activities: [
            createActivity(curr, 'customer', id, 'create', `Added customer ${customer.name}`, code),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Customer ${customer.name} added`, variant: 'success' }
      );
      return { ok: true, id };
    },

    addProject: (project) => {
      const id = generateId('prj');
      const code = `PRJ-${String(get().db.projects.length + 1).padStart(3, '0')}`;
      commit(
        (curr) => ({
          ...curr,
          projects: [{ ...project, id, code, createdAt: new Date().toISOString() }, ...curr.projects],
          activities: [
            createActivity(curr, 'project', id, 'create', `Added project ${project.name}`, code),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Project ${project.name} added`, variant: 'success' }
      );
      return { ok: true, id };
    },

    // --- MODULE 01: SLABS ---
    addSlab: (input) => {
      const db = get().db;
      const exists = db.slabs.some(
        (s) => s.slabId.toLowerCase() === input.slabId.trim().toLowerCase()
      );
      if (exists) {
        return { ok: false, error: `Slab ID "${input.slabId}" already exists.` };
      }
      const now = new Date().toISOString();
      const id = generateId('slb');
      const area = computeAreaSqFt(input.lengthIn, input.widthIn, 'in', 1);
      const roleDef = ROLES[db.activeRole];
      const slab: Slab = {
        ...input,
        id,
        slabId: input.slabId.trim(),
        calculatedAreaSqFt: area,
        consumedAreaSqFt: 0,
        offcutRecoveredSqFt: 0,
        createdAt: now,
        updatedAt: now,
      };
      const movement: StockMovement = {
        id: generateId('mov'),
        slabId: id,
        type: 'receive',
        areaDeltaSqFt: area,
        reason: `Initial slab receipt (${input.yardLocation})`,
        referenceId: slab.slabId,
        actorRole: db.activeRole,
        actorName: roleDef.actorName,
        createdAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          slabs: [slab, ...curr.slabs],
          stockMovements: [movement, ...curr.stockMovements],
          activities: [
            createActivity(curr, 'slab', id, 'create', `Registered slab ${slab.slabId} (${slab.colourPattern}, ${area} sq.ft)`, slab.slabId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Slab ${slab.slabId} created`, description: `${area} sq.ft logged in catalogue.`, variant: 'success' }
      );
      return { ok: true, id };
    },

    updateSlab: (id, patch) => {
      const db = get().db;
      const existing = db.slabs.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Slab not found.' };
      if (patch.slabId && patch.slabId !== existing.slabId) {
        if (db.slabs.some((s) => s.id !== id && s.slabId.toLowerCase() === patch.slabId!.trim().toLowerCase())) {
          return { ok: false, error: `Slab ID "${patch.slabId}" is already in use.` };
        }
      }
      const nextLen = patch.lengthIn ?? existing.lengthIn;
      const nextWid = patch.widthIn ?? existing.widthIn;
      const nextArea = computeAreaSqFt(nextLen, nextWid, 'in', 1);
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          slabs: curr.slabs.map((s) =>
            s.id === id
              ? { ...s, ...patch, calculatedAreaSqFt: nextArea, updatedAt: now }
              : s
          ),
          activities: [
            createActivity(curr, 'slab', id, 'update', `Updated slab ${existing.slabId}`, existing.slabId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Slab ${existing.slabId} updated`, variant: 'success' }
      );
      return { ok: true, id };
    },

    duplicateSlab: (id) => {
      const db = get().db;
      const src = db.slabs.find((s) => s.id === id);
      if (!src) return { ok: false, error: 'Slab not found.' };
      const nextRef = generateRefCode(
        db.settings.numbering.slab,
        db.slabs.map((s) => s.slabId)
      );
      return get().addSlab({
        slabId: nextRef,
        stoneCategory: src.stoneCategory,
        colourPattern: src.colourPattern,
        thicknessMm: src.thicknessMm,
        lengthIn: src.lengthIn,
        widthIn: src.widthIn,
        grade: src.grade,
        finishLabel: src.finishLabel,
        sourceLotId: src.sourceLotId,
        yardLocation: src.yardLocation,
        branchId: src.branchId,
        imageUrl: src.imageUrl,
        imageCaption: src.imageCaption,
        ratePerSqFt: src.ratePerSqFt,
        status: 'available',
        notes: `Duplicated from ${src.slabId}. ${src.notes}`.trim(),
      });
    },

    setSlabStatus: (id, status, reason) => {
      const db = get().db;
      const slab = db.slabs.find((s) => s.id === id);
      if (!slab) return { ok: false, error: 'Slab not found.' };
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const movType =
        status === 'held' ? 'hold' : status === 'rejected' ? 'reject' : 'adjust';
      commit(
        (curr) => ({
          ...curr,
          slabs: curr.slabs.map((s) =>
            s.id === id ? { ...s, status, updatedAt: now } : s
          ),
          stockMovements: [
            {
              id: generateId('mov'),
              slabId: id,
              type: movType,
              areaDeltaSqFt: 0,
              reason: reason || `Status changed to ${status}`,
              referenceId: slab.slabId,
              actorRole: curr.activeRole,
              actorName: roleDef.actorName,
              createdAt: now,
            },
            ...curr.stockMovements,
          ],
          activities: [
            createActivity(curr, 'slab', id, status, `Set ${slab.slabId} to ${status}: ${reason}`, slab.slabId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${slab.slabId} marked ${status.replace('_', ' ')}`, variant: 'info' }
      );
      return { ok: true, id };
    },

    importSlabs: (rows) => {
      const db = get().db;
      const existingCodes = new Set(db.slabs.map((s) => s.slabId.toLowerCase()));
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const toInsert: Slab[] = [];
      const movs: StockMovement[] = [];
      let skipped = 0;

      for (const r of rows) {
        const key = r.slabId.trim().toLowerCase();
        if (!key || existingCodes.has(key)) {
          skipped += 1;
          continue;
        }
        existingCodes.add(key);
        const id = generateId('slb');
        const area = computeAreaSqFt(r.lengthIn, r.widthIn, 'in', 1);
        toInsert.push({
          ...r,
          id,
          calculatedAreaSqFt: area,
          consumedAreaSqFt: 0,
          offcutRecoveredSqFt: 0,
          createdAt: now,
          updatedAt: now,
        });
        movs.push({
          id: generateId('mov'),
          slabId: id,
          type: 'receive',
          areaDeltaSqFt: area,
          reason: 'Bulk spreadsheet import',
          referenceId: r.slabId,
          actorRole: db.activeRole,
          actorName: roleDef.actorName,
          createdAt: now,
        });
      }

      if (!toInsert.length) {
        return { ok: false, error: 'No new valid rows to import (all duplicates or empty).' };
      }

      commit(
        (curr) => ({
          ...curr,
          slabs: [...toInsert, ...curr.slabs],
          stockMovements: [...movs, ...curr.stockMovements],
          activities: [
            createActivity(curr, 'slab', 'import', 'import', `Imported ${toInsert.length} slabs (${skipped} skipped)`),
            ...curr.activities.slice(0, 199),
          ],
        }),
        {
          title: `Imported ${toInsert.length} slabs`,
          description: skipped ? `${skipped} duplicate/invalid rows skipped.` : undefined,
          variant: 'success',
        }
      );
      return { ok: true };
    },

    // --- MODULE 02: ESTIMATES ---
    addEstimate: (input) => {
      const db = get().db;
      const refId = generateRefCode(
        db.settings.numbering.estimate,
        db.estimates.map((e) => e.refId)
      );
      const now = new Date().toISOString();
      const id = generateId('est');
      const roleDef = ROLES[db.activeRole];
      const computedItems: EstimateLineItem[] = input.items.map((item) => {
        const areaSqFt = computeAreaSqFt(item.length, item.width, item.unit, item.quantity);
        const lineTotal = round2(areaSqFt * item.ratePerSqFt + item.labourCharge);
        return { ...item, areaSqFt, lineTotal };
      });
      const totalAreaSqFt = round2(computedItems.reduce((a, i) => a + i.areaSqFt, 0));
      const materialSubtotal = round2(computedItems.reduce((a, i) => a + i.areaSqFt * i.ratePerSqFt, 0));
      const labourTotal = round2(computedItems.reduce((a, i) => a + i.labourCharge, 0));
      const totalAmount = round2(Math.max(0, materialSubtotal + labourTotal - input.discountAmount));

      const estimate: Estimate = {
        id,
        refId,
        customerId: input.customerId,
        projectId: input.projectId,
        branchId: input.branchId,
        status: input.submitImmediately ? 'pending_review' : 'draft',
        items: computedItems,
        totalAreaSqFt,
        materialSubtotal,
        labourTotal,
        discountAmount: round2(input.discountAmount),
        totalAmount,
        terms: input.terms,
        validUntil: input.validUntil,
        measurementSnapshotAt: now,
        revisions: [
          {
            version: 1,
            timestamp: now,
            actorName: roleDef.actorName,
            summary: input.submitImmediately ? 'Created and submitted for review' : 'Initial draft created',
            totalAmount,
            totalAreaSqFt,
          },
        ],
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          estimates: [estimate, ...curr.estimates],
          activities: [
            createActivity(curr, 'estimate', id, 'create', `Created estimate ${refId} (${totalAreaSqFt} sq.ft)`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Estimate ${refId} saved`, variant: 'success' }
      );
      return { ok: true, id };
    },

    updateEstimate: (id, input) => {
      const db = get().db;
      const existing = db.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      if (existing.status === 'converted') {
        return { ok: false, error: 'Converted estimates are locked to preserve snapshot integrity.' };
      }
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const computedItems: EstimateLineItem[] = input.items.map((item) => {
        const areaSqFt = computeAreaSqFt(item.length, item.width, item.unit, item.quantity);
        const lineTotal = round2(areaSqFt * item.ratePerSqFt + item.labourCharge);
        return { ...item, areaSqFt, lineTotal };
      });
      const totalAreaSqFt = round2(computedItems.reduce((a, i) => a + i.areaSqFt, 0));
      const materialSubtotal = round2(computedItems.reduce((a, i) => a + i.areaSqFt * i.ratePerSqFt, 0));
      const labourTotal = round2(computedItems.reduce((a, i) => a + i.labourCharge, 0));
      const totalAmount = round2(Math.max(0, materialSubtotal + labourTotal - input.discountAmount));
      const nextVersion = (existing.revisions?.length ?? 0) + 1;

      commit(
        (curr) => ({
          ...curr,
          estimates: curr.estimates.map((e) =>
            e.id === id
              ? {
                  ...e,
                  customerId: input.customerId,
                  projectId: input.projectId,
                  branchId: input.branchId,
                  items: computedItems,
                  totalAreaSqFt,
                  materialSubtotal,
                  labourTotal,
                  discountAmount: round2(input.discountAmount),
                  totalAmount,
                  terms: input.terms,
                  validUntil: input.validUntil,
                  notes: input.notes,
                  measurementSnapshotAt: now,
                  revisions: [
                    ...e.revisions,
                    {
                      version: nextVersion,
                      timestamp: now,
                      actorName: roleDef.actorName,
                      summary: `Updated line items / rates (Rev ${nextVersion})`,
                      totalAmount,
                      totalAreaSqFt,
                    },
                  ],
                  updatedAt: now,
                }
              : e
          ),
          activities: [
            createActivity(curr, 'estimate', id, 'update', `Updated ${existing.refId} (Rev ${nextVersion})`, existing.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Estimate ${existing.refId} updated`, variant: 'success' }
      );
      return { ok: true, id };
    },

    transitionEstimateStatus: (id, status, reason) => {
      const db = get().db;
      const existing = db.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      commit(
        (curr) => ({
          ...curr,
          estimates: curr.estimates.map((e) =>
            e.id === id
              ? {
                  ...e,
                  status,
                  approvedBy: status === 'approved' ? roleDef.actorName : e.approvedBy,
                  approvedAt: status === 'approved' ? now : e.approvedAt,
                  rejectionReason: status === 'rejected' ? reason || 'Rejected during review' : e.rejectionReason,
                  updatedAt: now,
                }
              : e
          ),
          activities: [
            createActivity(
              curr,
              'estimate',
              id,
              status,
              `${existing.refId} marked ${status.replace('_', ' ')}${reason ? `: ${reason}` : ''}`,
              existing.refId
            ),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${existing.refId} → ${status.replace('_', ' ')}`, variant: status === 'rejected' ? 'warning' : 'success' }
      );
      return { ok: true, id };
    },

    duplicateEstimate: (id) => {
      const existing = get().db.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      return get().addEstimate({
        customerId: existing.customerId,
        projectId: existing.projectId,
        branchId: existing.branchId,
        items: existing.items.map((it) => ({ ...it, id: generateId('ei') })),
        discountAmount: existing.discountAmount,
        terms: existing.terms,
        validUntil: existing.validUntil,
        notes: `Duplicated from ${existing.refId}. ${existing.notes}`.trim(),
        submitImmediately: false,
      });
    },

    convertEstimateToJob: (estimateId, assignedStaffId = 'stf_aravind') => {
      const db = get().db;
      const est = db.estimates.find((e) => e.id === estimateId);
      if (!est) return { ok: false, error: 'Estimate not found.' };
      if (est.status === 'converted') return { ok: false, error: 'Estimate is already converted.' };
      if (db.settings.requireEstimateApproval && est.status !== 'approved') {
        return { ok: false, error: 'Estimate must be approved before converting to a workshop job.' };
      }

      const now = new Date().toISOString();
      const jobId = generateId('job');
      const jobRef = generateRefCode(
        db.settings.numbering.job,
        db.jobs.map((j) => j.refId)
      );

      const linkedSlabIds = Array.from(
        new Set(est.items.map((it) => it.selectedSlabId).filter(Boolean) as string[])
      );

      const createdReservationIds: string[] = [];
      const newReservations: SlabReservation[] = [];
      const newMovements: StockMovement[] = [];
      const roleDef = ROLES[db.activeRole];
      let updatedSlabs = [...db.slabs];

      // Auto-reserve linked slabs if available area permits
      for (const item of est.items) {
        if (!item.selectedSlabId) continue;
        const slab = updatedSlabs.find((s) => s.id === item.selectedSlabId);
        if (!slab) continue;
        const existingActive = db.reservations.filter(
          (r) => r.slabId === slab.id && (r.status === 'active' || r.status === 'held')
        );
        const alreadyReserved = [...existingActive, ...newReservations.filter((r) => r.slabId === slab.id)];
        const summary = getSlabStockSummary(slab, alreadyReserved);
        if (summary.remainingAvailableSqFt >= item.areaSqFt && item.areaSqFt > 0) {
          const rsvId = generateId('rsv');
          const rsvRef = generateRefCode(db.settings.numbering.reservation, [
            ...db.reservations.map((r) => r.refId),
            ...newReservations.map((r) => r.refId),
          ]);
          newReservations.push({
            id: rsvId,
            refId: rsvRef,
            slabId: slab.id,
            sourceLotId: slab.sourceLotId,
            estimateId: est.id,
            customerId: est.customerId,
            fullAreaSqFt: slab.calculatedAreaSqFt,
            reservedAreaSqFt: item.areaSqFt,
            consumedAreaSqFt: 0,
            remainingAreaSqFt: round2(summary.remainingAvailableSqFt - item.areaSqFt),
            location: slab.yardLocation,
            reservationReference: est.refId,
            movementReason: `Auto-reserved on conversion to ${jobRef}`,
            status: 'active',
            reservedUntil: est.validUntil,
            notes: `Linked to ${jobRef}`,
            createdAt: now,
            updatedAt: now,
          });
          newMovements.push({
            id: generateId('mov'),
            slabId: slab.id,
            reservationId: rsvId,
            jobId,
            type: 'reserve',
            areaDeltaSqFt: -item.areaSqFt,
            reason: `Reserved for ${jobRef} (${est.refId})`,
            referenceId: rsvRef,
            actorRole: db.activeRole,
            actorName: roleDef.actorName,
            createdAt: now,
          });
          createdReservationIds.push(rsvId);
          if (slab.status === 'available') {
            updatedSlabs = updatedSlabs.map((s) =>
              s.id === slab.id ? { ...s, status: 'reserved', updatedAt: now } : s
            );
          }
        }
      }

      const estDue = new Date();
      estDue.setDate(estDue.getDate() + 10);

      const newJob: WorkshopJob = {
        id: jobId,
        refId: jobRef,
        estimateId: est.id,
        customerId: est.customerId,
        projectId: est.projectId,
        branchId: est.branchId,
        reservationIds: createdReservationIds,
        slabIds: linkedSlabIds,
        requiredCutsRecorded: true,
        cutPieces: est.items.map((it) => ({
          id: generateId('cp'),
          label: it.description,
          length: it.length,
          width: it.width,
          unit: it.unit,
          quantity: it.quantity,
          areaSqFt: it.areaSqFt,
          note: `${it.finishLabel} label`,
        })),
        assignedStaffId,
        estimatedDate: estDue.toISOString().slice(0, 10),
        stage: 'queued',
        plannedAreaSqFt: est.totalAreaSqFt,
        actualUsedAreaSqFt: 0,
        offcutAreaSqFt: 0,
        wastageAreaSqFt: 0,
        priority: 'standard',
        notes: `Converted from approved quote ${est.refId}.`,
        comments: [],
        createdAt: now,
        updatedAt: now,
      };

      const notif: NotificationItem = {
        id: generateId('not'),
        title: `New Job Queued: ${jobRef}`,
        message: `Converted from ${est.refId} with ${newReservations.length} slab reservation(s).`,
        severity: 'success',
        linkTo: `/workshop/${jobId}`,
        read: false,
        createdAt: now,
      };

      commit(
        (curr) => ({
          ...curr,
          slabs: updatedSlabs,
          estimates: curr.estimates.map((e) =>
            e.id === est.id ? { ...e, status: 'converted', updatedAt: now } : e
          ),
          reservations: [...newReservations, ...curr.reservations],
          stockMovements: [...newMovements, ...curr.stockMovements],
          jobs: [newJob, ...curr.jobs],
          notifications: [notif, ...curr.notifications.slice(0, 29)],
          activities: [
            createActivity(curr, 'job', jobId, 'convert', `Converted ${est.refId} into ${jobRef} (${newReservations.length} reservation(s))`, jobRef),
            ...curr.activities.slice(0, 199),
          ],
        }),
        {
          title: `Converted to ${jobRef}`,
          description: `${newReservations.length} slab reservation(s) created atomically.`,
          variant: 'success',
        }
      );
      return { ok: true, id: jobId };
    },

    // --- MODULE 03: RESERVATIONS ---
    addReservation: (input) => {
      const db = get().db;
      const slab = db.slabs.find((s) => s.id === input.slabId);
      if (!slab) return { ok: false, error: 'Selected slab not found.' };
      if (slab.status === 'rejected' || slab.status === 'archived') {
        return { ok: false, error: `Cannot reserve a ${slab.status} slab.` };
      }
      const stock = getSlabStockSummary(slab, db.reservations);
      if (input.reservedAreaSqFt > stock.remainingAvailableSqFt + 0.01) {
        return {
          ok: false,
          error: `Over-reservation blocked: only ${stock.remainingAvailableSqFt} sq.ft remaining on ${slab.slabId}.`,
        };
      }
      const now = new Date().toISOString();
      const id = generateId('rsv');
      const refId = generateRefCode(
        db.settings.numbering.reservation,
        db.reservations.map((r) => r.refId)
      );
      const roleDef = ROLES[db.activeRole];
      const nextRemaining = round2(Math.max(0, stock.remainingAvailableSqFt - input.reservedAreaSqFt));

      const rsv: SlabReservation = {
        id,
        refId,
        slabId: slab.id,
        sourceLotId: slab.sourceLotId,
        estimateId: input.estimateId || undefined,
        customerId: input.customerId || undefined,
        fullAreaSqFt: slab.calculatedAreaSqFt,
        reservedAreaSqFt: round2(input.reservedAreaSqFt),
        consumedAreaSqFt: 0,
        remainingAreaSqFt: nextRemaining,
        location: input.location,
        reservationReference: input.reservationReference,
        movementReason: input.movementReason,
        status: 'active',
        reservedUntil: input.reservedUntil,
        notes: input.notes || '',
        createdAt: now,
        updatedAt: now,
      };
      const mov: StockMovement = {
        id: generateId('mov'),
        slabId: slab.id,
        reservationId: id,
        type: 'reserve',
        areaDeltaSqFt: -round2(input.reservedAreaSqFt),
        reason: input.movementReason,
        referenceId: refId,
        actorRole: db.activeRole,
        actorName: roleDef.actorName,
        createdAt: now,
      };

      commit(
        (curr) => ({
          ...curr,
          slabs: curr.slabs.map((s) =>
            s.id === slab.id && s.status === 'available'
              ? { ...s, status: 'reserved', updatedAt: now }
              : s
          ),
          reservations: [rsv, ...curr.reservations],
          stockMovements: [mov, ...curr.stockMovements],
          activities: [
            createActivity(curr, 'reservation', id, 'reserve', `Reserved ${rsv.reservedAreaSqFt} sq.ft on ${slab.slabId} (${refId})`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Reserved ${rsv.reservedAreaSqFt} sq.ft`, description: `${refId} created on ${slab.slabId}.`, variant: 'success' }
      );
      return { ok: true, id };
    },

    releaseReservation: (id, reason) => {
      const db = get().db;
      const rsv = db.reservations.find((r) => r.id === id);
      if (!rsv) return { ok: false, error: 'Reservation not found.' };
      if (rsv.status !== 'active' && rsv.status !== 'held') {
        return { ok: false, error: `Cannot release a ${rsv.status} reservation.` };
      }
      const unconsumed = round2(Math.max(0, rsv.reservedAreaSqFt - rsv.consumedAreaSqFt));
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      commit(
        (curr) => {
          const nextReservations = curr.reservations.map((r) =>
            r.id === id ? { ...r, status: 'released' as const, updatedAt: now } : r
          );
          const otherActive = nextReservations.some(
            (r) => r.slabId === rsv.slabId && (r.status === 'active' || r.status === 'held')
          );
          return {
            ...curr,
            reservations: nextReservations,
            slabs: curr.slabs.map((s) => {
              if (s.id !== rsv.slabId) return s;
              if (s.status === 'reserved' && !otherActive) {
                return {
                  ...s,
                  status: s.consumedAreaSqFt > 0 ? 'partially_used' : 'available',
                  updatedAt: now,
                };
              }
              return s;
            }),
            stockMovements: [
              {
                id: generateId('mov'),
                slabId: rsv.slabId,
                reservationId: id,
                type: 'release',
                areaDeltaSqFt: unconsumed,
                reason: reason || 'Reservation released',
                referenceId: rsv.refId,
                actorRole: curr.activeRole,
                actorName: roleDef.actorName,
                createdAt: now,
              },
              ...curr.stockMovements,
            ],
            activities: [
              createActivity(curr, 'reservation', id, 'release', `Released ${unconsumed} sq.ft on ${rsv.refId}`, rsv.refId),
              ...curr.activities.slice(0, 199),
            ],
          };
        },
        { title: `${rsv.refId} released`, variant: 'info' }
      );
      return { ok: true, id };
    },

    consumeReservation: (id, amountSqFt, jobId, reason) => {
      const db = get().db;
      const rsv = db.reservations.find((r) => r.id === id);
      if (!rsv) return { ok: false, error: 'Reservation not found.' };
      if (rsv.status !== 'active') {
        return { ok: false, error: 'Only active reservations can be consumed.' };
      }
      const unconsumed = round2(rsv.reservedAreaSqFt - rsv.consumedAreaSqFt);
      if (amountSqFt <= 0 || amountSqFt > unconsumed + 0.01) {
        return { ok: false, error: `Double consumption blocked: max ${unconsumed} sq.ft left on ${rsv.refId}.` };
      }
      const slab = db.slabs.find((s) => s.id === rsv.slabId);
      if (!slab) return { ok: false, error: 'Linked slab missing.' };

      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const newConsumedOnRsv = round2(rsv.consumedAreaSqFt + amountSqFt);
      const isFullyConsumed = newConsumedOnRsv >= rsv.reservedAreaSqFt - 0.01;
      const newSlabConsumed = round2(slab.consumedAreaSqFt + amountSqFt);
      const nextSlabStatus: SlabStatus =
        newSlabConsumed >= slab.calculatedAreaSqFt - 0.05 ? 'used' : 'partially_used';

      commit(
        (curr) => ({
          ...curr,
          slabs: curr.slabs.map((s) =>
            s.id === slab.id
              ? { ...s, consumedAreaSqFt: Math.min(s.calculatedAreaSqFt, newSlabConsumed), status: nextSlabStatus, updatedAt: now }
              : s
          ),
          reservations: curr.reservations.map((r) =>
            r.id === id
              ? {
                  ...r,
                  consumedAreaSqFt: newConsumedOnRsv,
                  status: isFullyConsumed ? 'consumed' : 'active',
                  updatedAt: now,
                }
              : r
          ),
          stockMovements: [
            {
              id: generateId('mov'),
              slabId: slab.id,
              reservationId: id,
              jobId,
              type: 'consume',
              areaDeltaSqFt: -round2(amountSqFt),
              reason: reason || `Consumed against ${rsv.refId}`,
              referenceId: rsv.refId,
              actorRole: curr.activeRole,
              actorName: roleDef.actorName,
              createdAt: now,
            },
            ...curr.stockMovements,
          ],
          activities: [
            createActivity(curr, 'reservation', id, 'consume', `Consumed ${round2(amountSqFt)} sq.ft from ${rsv.refId}`, rsv.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Consumed ${round2(amountSqFt)} sq.ft`, variant: 'success' }
      );
      return { ok: true, id };
    },

    holdReservation: (id, reason) => {
      const rsv = get().db.reservations.find((r) => r.id === id);
      if (!rsv) return { ok: false, error: 'Reservation not found.' };
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          reservations: curr.reservations.map((r) =>
            r.id === id ? { ...r, status: 'held', updatedAt: now } : r
          ),
          activities: [
            createActivity(curr, 'reservation', id, 'hold', `Held ${rsv.refId}: ${reason}`, rsv.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${rsv.refId} placed on hold`, variant: 'warning' }
      );
      return { ok: true, id };
    },

    // --- MODULE 04: WORKSHOP JOBS ---
    addJob: (input) => {
      const db = get().db;
      const now = new Date().toISOString();
      const id = generateId('job');
      const refId = generateRefCode(
        db.settings.numbering.job,
        db.jobs.map((j) => j.refId)
      );
      const job: WorkshopJob = {
        ...input,
        id,
        refId,
        comments: [],
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          jobs: [job, ...curr.jobs],
          activities: [
            createActivity(curr, 'job', id, 'create', `Created workshop job ${refId}`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Workshop job ${refId} created`, variant: 'success' }
      );
      return { ok: true, id };
    },

    updateJob: (id, patch) => {
      const job = get().db.jobs.find((j) => j.id === id);
      if (!job) return { ok: false, error: 'Job not found.' };
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          jobs: curr.jobs.map((j) => (j.id === id ? { ...j, ...patch, updatedAt: now } : j)),
          activities: [
            createActivity(curr, 'job', id, 'update', `Updated job ${job.refId}`, job.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Job ${job.refId} updated`, variant: 'success' }
      );
      return { ok: true, id };
    },

    setJobStage: (id, stage, note) => {
      const job = get().db.jobs.find((j) => j.id === id);
      if (!job) return { ok: false, error: 'Job not found.' };
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          jobs: curr.jobs.map((j) => (j.id === id ? { ...j, stage, updatedAt: now } : j)),
          activities: [
            createActivity(
              curr,
              'job',
              id,
              'stage',
              `${job.refId} moved to ${stage.replace(/_/g, ' ')}${note ? ` — ${note}` : ''}`,
              job.refId
            ),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${job.refId} → ${stage.replace(/_/g, ' ')}`, variant: 'info' }
      );
      return { ok: true, id };
    },

    logJobConsumption: (id, actualUsedAreaSqFt, offcutAreaSqFt, wastageAreaSqFt, slabIdForOffcut) => {
      const db = get().db;
      const job = db.jobs.find((j) => j.id === id);
      if (!job) return { ok: false, error: 'Job not found.' };
      if (actualUsedAreaSqFt < 0 || offcutAreaSqFt < 0 || wastageAreaSqFt < 0) {
        return { ok: false, error: 'Area values cannot be negative.' };
      }
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const offcutDelta = round2(offcutAreaSqFt - job.offcutAreaSqFt);
      const targetSlabId = slabIdForOffcut || job.slabIds[0];

      commit(
        (curr) => ({
          ...curr,
          jobs: curr.jobs.map((j) =>
            j.id === id
              ? {
                  ...j,
                  actualUsedAreaSqFt: round2(actualUsedAreaSqFt),
                  offcutAreaSqFt: round2(offcutAreaSqFt),
                  wastageAreaSqFt: round2(wastageAreaSqFt),
                  updatedAt: now,
                }
              : j
          ),
          slabs:
            targetSlabId && offcutDelta !== 0
              ? curr.slabs.map((s) =>
                  s.id === targetSlabId
                    ? {
                        ...s,
                        offcutRecoveredSqFt: round2(Math.max(0, s.offcutRecoveredSqFt + offcutDelta)),
                        updatedAt: now,
                      }
                    : s
                )
              : curr.slabs,
          stockMovements:
            targetSlabId && offcutDelta > 0
              ? [
                  {
                    id: generateId('mov'),
                    slabId: targetSlabId,
                    jobId: id,
                    type: 'offcut_return',
                    areaDeltaSqFt: offcutDelta,
                    reason: `Offcut logged on ${job.refId}`,
                    referenceId: job.refId,
                    actorRole: curr.activeRole,
                    actorName: roleDef.actorName,
                    createdAt: now,
                  },
                  ...curr.stockMovements,
                ]
              : curr.stockMovements,
          activities: [
            createActivity(
              curr,
              'job',
              id,
              'log_area',
              `Logged ${round2(actualUsedAreaSqFt)} used / ${round2(offcutAreaSqFt)} offcut / ${round2(wastageAreaSqFt)} waste on ${job.refId}`,
              job.refId
            ),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Reconciled areas on ${job.refId}`, variant: 'success' }
      );
      return { ok: true, id };
    },

    addJobComment: (id, text) => {
      const db = get().db;
      const job = db.jobs.find((j) => j.id === id);
      if (!job || !text.trim()) return { ok: false, error: 'Comment cannot be empty.' };
      const roleDef = ROLES[db.activeRole];
      const now = new Date().toISOString();
      commit((curr) => ({
        ...curr,
        jobs: curr.jobs.map((j) =>
          j.id === id
            ? {
                ...j,
                comments: [
                  ...j.comments,
                  {
                    id: generateId('cmt'),
                    author: roleDef.actorName,
                    role: curr.activeRole,
                    text: text.trim(),
                    createdAt: now,
                  },
                ],
                updatedAt: now,
              }
            : j
        ),
      }));
      return { ok: true, id };
    },

    // --- MODULE 05: QUALITY & DISPATCH ---
    addDispatch: (input) => {
      const db = get().db;
      const totalCheck =
        input.acceptedPiecesCount + input.reworkPiecesCount + input.rejectedPiecesCount;
      if (totalCheck > input.totalPiecesCount) {
        return {
          ok: false,
          error: `Accepted + rework + rejected (${totalCheck}) cannot exceed total pieces (${input.totalPiecesCount}).`,
        };
      }
      const now = new Date().toISOString();
      const id = generateId('dsp');
      const refId = generateRefCode(
        db.settings.numbering.dispatch,
        db.dispatches.map((d) => d.refId)
      );
      const record: QualityDispatchRecord = {
        ...input,
        id,
        refId,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          dispatches: [record, ...curr.dispatches],
          activities: [
            createActivity(curr, 'dispatch', id, 'create', `Logged QC/Dispatch ${refId} (${input.inspectionStatus})`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Dispatch record ${refId} created`, variant: 'success' }
      );
      return { ok: true, id };
    },

    updateDispatch: (id, patch) => {
      const db = get().db;
      const existing = db.dispatches.find((d) => d.id === id);
      if (!existing) return { ok: false, error: 'Record not found.' };
      const next = { ...existing, ...patch };
      if (
        db.settings.requireQcBeforeDispatch &&
        (next.dispatchStatus === 'dispatched' || next.dispatchStatus === 'delivered') &&
        next.inspectionStatus !== 'accepted' &&
        next.inspectionStatus !== 'partial_release'
      ) {
        return {
          ok: false,
          error: 'Inspection status must be Accepted or Partial Release before dispatch.',
        };
      }
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          dispatches: curr.dispatches.map((d) =>
            d.id === id ? { ...d, ...patch, updatedAt: now } : d
          ),
          jobs:
            next.dispatchStatus === 'delivered'
              ? curr.jobs.map((j) =>
                  j.id === existing.jobId ? { ...j, stage: 'completed', updatedAt: now } : j
                )
              : next.inspectionStatus === 'rework_required'
                ? curr.jobs.map((j) =>
                    j.id === existing.jobId ? { ...j, stage: 'rework', updatedAt: now } : j
                  )
                : curr.jobs,
          activities: [
            createActivity(
              curr,
              'dispatch',
              id,
              'update',
              `Updated ${existing.refId} (QC: ${next.inspectionStatus}, Dispatch: ${next.dispatchStatus})`,
              existing.refId
            ),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${existing.refId} updated`, variant: 'success' }
      );
      return { ok: true, id };
    },

    // --- MODULE 06: PURCHASING & ACCOUNTS ---
    addPurchase: (input) => {
      const db = get().db;
      const refId = generateRefCode(
        db.settings.numbering.purchase,
        db.purchases.map((p) => p.refId)
      );
      const now = new Date().toISOString();
      const id = generateId('pur');
      const totalCost = round2(input.purchaseValue + input.extrasCost);
      const entry: PurchaseEntry = {
        id,
        refId,
        supplierId: input.supplierId,
        sourceLotId: input.sourceLotId || undefined,
        incomingSlabRef: input.incomingSlabRef,
        slabIds: input.slabIds,
        purchaseAreaSqFt: round2(input.purchaseAreaSqFt),
        purchaseValue: round2(input.purchaseValue),
        extrasCost: round2(input.extrasCost),
        totalCost,
        paidAmount: 0,
        balanceAmount: totalCost,
        status: 'posted',
        entryDate: input.entryDate,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          purchases: [entry, ...curr.purchases],
          activities: [
            createActivity(curr, 'purchase', id, 'create', `Posted purchase ${refId} (₹${totalCost.toLocaleString('en-IN')})`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Purchase ${refId} posted`, variant: 'success' }
      );
      return { ok: true, id };
    },

    addInvoice: (input) => {
      const db = get().db;
      const refId = generateRefCode(
        db.settings.numbering.invoice,
        db.invoices.map((i) => i.refId)
      );
      const now = new Date().toISOString();
      const id = generateId('inv');
      const totalAmount = round2(
        Math.max(0, input.materialValue + input.labourValue + input.extrasValue - input.discountValue)
      );
      const inv: JobInvoice = {
        id,
        refId,
        jobId: input.jobId || undefined,
        estimateId: input.estimateId || undefined,
        customerId: input.customerId,
        materialValue: round2(input.materialValue),
        labourValue: round2(input.labourValue),
        extrasValue: round2(input.extrasValue),
        discountValue: round2(input.discountValue),
        totalAmount,
        advanceAmount: 0,
        paidAmount: 0,
        balanceAmount: totalAmount,
        estimatedCost: round2(input.estimatedCost),
        status: input.postImmediately ? 'posted' : 'draft',
        issuedDate: now.slice(0, 10),
        dueDate: input.dueDate,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (curr) => ({
          ...curr,
          invoices: [inv, ...curr.invoices],
          activities: [
            createActivity(curr, 'invoice', id, 'create', `Created invoice ${refId} (₹${totalAmount.toLocaleString('en-IN')})`, refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Invoice ${refId} created`, variant: 'success' }
      );
      return { ok: true, id };
    },

    updateInvoiceStatus: (id, status) => {
      const inv = get().db.invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      const now = new Date().toISOString();
      commit(
        (curr) => ({
          ...curr,
          invoices: curr.invoices.map((i) =>
            i.id === id ? { ...i, status, updatedAt: now } : i
          ),
          activities: [
            createActivity(curr, 'invoice', id, status, `Marked ${inv.refId} as ${status}`, inv.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `${inv.refId} → ${status}`, variant: 'info' }
      );
      return { ok: true, id };
    },

    recordPayment: (input) => {
      const db = get().db;
      const amount = round2(input.amount);
      if (amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
      const now = new Date().toISOString();
      const roleDef = ROLES[db.activeRole];
      const payRef = generateRefCode(
        db.settings.numbering.payment,
        db.payments.map((p) => p.refId)
      );
      const payId = generateId('pay');

      if (input.linkedType === 'invoice') {
        const inv = db.invoices.find((i) => i.id === input.linkedId);
        if (!inv) return { ok: false, error: 'Invoice not found.' };
        if (inv.status === 'voided' || inv.status === 'reversed') {
          return { ok: false, error: `Cannot pay a ${inv.status} invoice.` };
        }
        if (amount > inv.balanceAmount + 0.01) {
          return { ok: false, error: `Overpayment blocked: balance is ₹${inv.balanceAmount}.` };
        }
        const nextPaid = round2(inv.paidAmount + amount);
        const nextBal = round2(Math.max(0, inv.totalAmount - nextPaid));
        const nextStatus = nextBal <= 0.01 ? 'paid' : 'partial';
        const payment: PaymentEntry = {
          id: payId,
          refId: payRef,
          direction: 'inflow',
          linkedType: 'invoice',
          linkedId: inv.id,
          amount,
          method: input.method,
          referenceNote: input.referenceNote,
          date: input.date,
          status: 'posted',
          actorName: roleDef.actorName,
          createdAt: now,
        };
        commit(
          (curr) => ({
            ...curr,
            invoices: curr.invoices.map((i) =>
              i.id === inv.id
                ? { ...i, paidAmount: nextPaid, balanceAmount: nextBal, status: nextStatus, updatedAt: now }
                : i
            ),
            payments: [payment, ...curr.payments],
            activities: [
              createActivity(curr, 'payment', payId, 'inflow', `Recorded ${payRef} of ₹${amount.toLocaleString('en-IN')} against ${inv.refId}`, payRef),
              ...curr.activities.slice(0, 199),
            ],
          }),
          { title: `Payment ${payRef} recorded`, description: `Demo entry against ${inv.refId}`, variant: 'success' }
        );
        return { ok: true, id: payId };
      } else {
        const pur = db.purchases.find((p) => p.id === input.linkedId);
        if (!pur) return { ok: false, error: 'Purchase entry not found.' };
        if (amount > pur.balanceAmount + 0.01) {
          return { ok: false, error: `Overpayment blocked: balance is ₹${pur.balanceAmount}.` };
        }
        const nextPaid = round2(pur.paidAmount + amount);
        const nextBal = round2(Math.max(0, pur.totalCost - nextPaid));
        const nextStatus = nextBal <= 0.01 ? 'paid' : 'partial';
        const payment: PaymentEntry = {
          id: payId,
          refId: payRef,
          direction: 'outflow',
          linkedType: 'purchase',
          linkedId: pur.id,
          amount,
          method: input.method,
          referenceNote: input.referenceNote,
          date: input.date,
          status: 'posted',
          actorName: roleDef.actorName,
          createdAt: now,
        };
        commit(
          (curr) => ({
            ...curr,
            purchases: curr.purchases.map((p) =>
              p.id === pur.id
                ? { ...p, paidAmount: nextPaid, balanceAmount: nextBal, status: nextStatus, updatedAt: now }
                : p
            ),
            payments: [payment, ...curr.payments],
            activities: [
              createActivity(curr, 'payment', payId, 'outflow', `Recorded ${payRef} of ₹${amount.toLocaleString('en-IN')} for ${pur.refId}`, payRef),
              ...curr.activities.slice(0, 199),
            ],
          }),
          { title: `Supplier payment ${payRef} recorded`, variant: 'success' }
        );
        return { ok: true, id: payId };
      }
    },

    reversePayment: (paymentId) => {
      const db = get().db;
      const pay = db.payments.find((p) => p.id === paymentId);
      if (!pay) return { ok: false, error: 'Payment not found.' };
      if (pay.status === 'reversed') return { ok: false, error: 'Payment is already reversed.' };
      const now = new Date().toISOString();

      commit(
        (curr) => ({
          ...curr,
          payments: curr.payments.map((p) =>
            p.id === paymentId ? { ...p, status: 'reversed' } : p
          ),
          invoices:
            pay.linkedType === 'invoice'
              ? curr.invoices.map((i) => {
                  if (i.id !== pay.linkedId) return i;
                  const nextPaid = round2(Math.max(0, i.paidAmount - pay.amount));
                  const nextBal = round2(Math.max(0, i.totalAmount - nextPaid));
                  return {
                    ...i,
                    paidAmount: nextPaid,
                    balanceAmount: nextBal,
                    status: nextPaid === 0 ? 'posted' : 'partial',
                    updatedAt: now,
                  };
                })
              : curr.invoices,
          purchases:
            pay.linkedType === 'purchase'
              ? curr.purchases.map((p) => {
                  if (p.id !== pay.linkedId) return p;
                  const nextPaid = round2(Math.max(0, p.paidAmount - pay.amount));
                  const nextBal = round2(Math.max(0, p.totalCost - nextPaid));
                  return {
                    ...p,
                    paidAmount: nextPaid,
                    balanceAmount: nextBal,
                    status: nextPaid === 0 ? 'posted' : 'partial',
                    updatedAt: now,
                  };
                })
              : curr.purchases,
          activities: [
            createActivity(curr, 'payment', paymentId, 'reverse', `Reversed payment ${pay.refId} (₹${pay.amount.toLocaleString('en-IN')})`, pay.refId),
            ...curr.activities.slice(0, 199),
          ],
        }),
        { title: `Payment ${pay.refId} reversed`, variant: 'warning' }
      );
      return { ok: true, id: paymentId };
    },

    // --- BACKUP & RESET ---
    restoreDatabaseFromJson: (jsonText) => {
      try {
        const parsed = JSON.parse(jsonText);
        const check = databaseBackupSchema.safeParse(parsed);
        if (!check.success) {
          return {
            ok: false,
            error: `Invalid backup schema: ${check.error.issues[0]?.message || 'Unknown error'}`,
          };
        }
        const candidate = parsed as StoneWorksDatabase;
        applyThemeClass(candidate.settings.theme ?? 'light');
        persistDb(candidate);
        set({ db: candidate });
        get().pushToast({
          title: 'Backup restored',
          description: `${candidate.slabs.length} slabs and ${candidate.jobs.length} jobs loaded.`,
          variant: 'success',
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to parse JSON backup file.',
        };
      }
    },

    resetDemoData: () => {
      const seed = createSeedDatabase();
      applyThemeClass(seed.settings.theme);
      persistDb(seed);
      set({ db: seed, branchFilter: 'all' });
      get().pushToast({
        title: 'Demo data reset',
        description: 'Restored original interconnected Tamil Nadu sample dataset.',
        variant: 'info',
      });
    },
  };
});
