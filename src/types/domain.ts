export type RoleId = 'owner' | 'estimator' | 'clerk' | 'supervisor' | 'dispatcher';

export type PermissionAction =
  | 'read'
  | 'create'
  | 'update'
  | 'approve'
  | 'archive'
  | 'export'
  | 'configure';

export type ModuleKey =
  | 'dashboard'
  | 'catalogue'
  | 'estimates'
  | 'reservations'
  | 'workshop'
  | 'dispatch'
  | 'accounts'
  | 'reports'
  | 'settings';

export type MeasurementUnit = 'in' | 'ft' | 'cm' | 'm';

export type SlabStatus =
  | 'available'
  | 'reserved'
  | 'partially_used'
  | 'used'
  | 'held'
  | 'rejected'
  | 'archived';

export interface SourceLot {
  id: string;
  lotCode: string;
  supplierId: string;
  quarryLabel: string;
  stoneCategory: string;
  receivedDate: string;
  blockRef: string;
  notes: string;
}

export interface Slab {
  id: string;
  slabId: string;
  stoneCategory: string;
  colourPattern: string;
  thicknessMm: number;
  lengthIn: number;
  widthIn: number;
  calculatedAreaSqFt: number;
  consumedAreaSqFt: number;
  offcutRecoveredSqFt: number;
  grade: string;
  finishLabel: string;
  sourceLotId: string;
  yardLocation: string;
  branchId: string;
  imageUrl: string;
  imageCaption?: string;
  ratePerSqFt: number;
  status: SlabStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  addressLabel: string;
  gstDemoLabel?: string;
  notes: string;
  createdAt: string;
}

export interface Project {
  id: string;
  code: string;
  customerId: string;
  name: string;
  siteCity: string;
  deliveryAddressLabel: string;
  notes: string;
  createdAt: string;
}

export type EstimateStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'converted'
  | 'archived';

export interface EstimateLineItem {
  id: string;
  description: string;
  length: number;
  width: number;
  unit: MeasurementUnit;
  quantity: number;
  selectedSlabId?: string;
  finishLabel: string;
  areaSqFt: number;
  ratePerSqFt: number;
  labourCharge: number;
  lineTotal: number;
}

export interface EstimateRevision {
  version: number;
  timestamp: string;
  actorName: string;
  summary: string;
  totalAmount: number;
  totalAreaSqFt: number;
}

export interface Estimate {
  id: string;
  refId: string;
  customerId: string;
  projectId: string;
  branchId: string;
  status: EstimateStatus;
  items: EstimateLineItem[];
  totalAreaSqFt: number;
  materialSubtotal: number;
  labourTotal: number;
  discountAmount: number;
  totalAmount: number;
  terms: string;
  validUntil: string;
  measurementSnapshotAt: string;
  revisions: EstimateRevision[];
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ReservationStatus = 'active' | 'consumed' | 'released' | 'held' | 'archived';

export interface SlabReservation {
  id: string;
  refId: string;
  slabId: string;
  sourceLotId: string;
  estimateId?: string;
  customerId?: string;
  fullAreaSqFt: number;
  reservedAreaSqFt: number;
  consumedAreaSqFt: number;
  remainingAreaSqFt: number;
  location: string;
  reservationReference: string;
  movementReason: string;
  status: ReservationStatus;
  reservedUntil: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'receive'
  | 'reserve'
  | 'release'
  | 'consume'
  | 'offcut_return'
  | 'adjust'
  | 'hold'
  | 'reject';

export interface StockMovement {
  id: string;
  slabId: string;
  reservationId?: string;
  jobId?: string;
  type: StockMovementType;
  areaDeltaSqFt: number;
  reason: string;
  referenceId: string;
  actorRole: RoleId;
  actorName: string;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: RoleId;
  title: string;
  branchId: string;
  phone: string;
  active: boolean;
}

export type JobStage =
  | 'queued'
  | 'measuring'
  | 'in_progress'
  | 'finishing'
  | 'ready_for_qc'
  | 'rework'
  | 'completed'
  | 'cancelled'
  | 'archived';

export interface CutPieceRecord {
  id: string;
  label: string;
  length: number;
  width: number;
  unit: MeasurementUnit;
  quantity: number;
  areaSqFt: number;
  note: string;
}

export interface WorkshopJob {
  id: string;
  refId: string;
  estimateId?: string;
  customerId: string;
  projectId?: string;
  branchId: string;
  reservationIds: string[];
  slabIds: string[];
  requiredCutsRecorded: boolean;
  cutPieces: CutPieceRecord[];
  assignedStaffId: string;
  estimatedDate: string;
  stage: JobStage;
  plannedAreaSqFt: number;
  actualUsedAreaSqFt: number;
  offcutAreaSqFt: number;
  wastageAreaSqFt: number;
  priority: 'standard' | 'urgent';
  notes: string;
  comments: Array<{
    id: string;
    author: string;
    role: RoleId;
    text: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export type InspectionStatus =
  | 'pending'
  | 'accepted'
  | 'held'
  | 'rework_required'
  | 'rejected'
  | 'partial_release';

export type DispatchStatus =
  | 'awaiting_qc'
  | 'ready_to_dispatch'
  | 'partially_dispatched'
  | 'dispatched'
  | 'delivered'
  | 'returned'
  | 'archived';

export interface QualityDispatchRecord {
  id: string;
  refId: string;
  jobId: string;
  finishedPiecesLabel: string;
  totalPiecesCount: number;
  acceptedPiecesCount: number;
  reworkPiecesCount: number;
  rejectedPiecesCount: number;
  dispatchedPiecesCount: number;
  conditionNote: string;
  inspectionStatus: InspectionStatus;
  packing: string;
  deliveryAddressLabel: string;
  deliveryCity: string;
  handoverBy: string;
  receivedBy: string;
  dispatchDate?: string;
  dispatchStatus: DispatchStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  state: string;
  materialFocus: string;
  notes: string;
  createdAt: string;
}

export type FinancialStatus =
  | 'draft'
  | 'posted'
  | 'partial'
  | 'paid'
  | 'overdue'
  | 'voided'
  | 'reversed'
  | 'archived';

export interface PurchaseEntry {
  id: string;
  refId: string;
  supplierId: string;
  sourceLotId?: string;
  incomingSlabRef: string;
  slabIds: string[];
  purchaseAreaSqFt: number;
  purchaseValue: number;
  extrasCost: number;
  totalCost: number;
  paidAmount: number;
  balanceAmount: number;
  status: FinancialStatus;
  entryDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobInvoice {
  id: string;
  refId: string;
  jobId?: string;
  estimateId?: string;
  customerId: string;
  materialValue: number;
  labourValue: number;
  extrasValue: number;
  discountValue: number;
  totalAmount: number;
  advanceAmount: number;
  paidAmount: number;
  balanceAmount: number;
  estimatedCost: number;
  status: FinancialStatus;
  issuedDate: string;
  dueDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntry {
  id: string;
  refId: string;
  direction: 'inflow' | 'outflow';
  linkedType: 'invoice' | 'purchase';
  linkedId: string;
  amount: number;
  method: string;
  referenceNote: string;
  date: string;
  status: 'posted' | 'reversed';
  actorName: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  entityType: string;
  entityId: string;
  refId?: string;
  action: string;
  summary: string;
  actorName: string;
  actorRole: RoleId;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success' | 'danger';
  linkTo?: string;
  read: boolean;
  createdAt: string;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  type: 'Showroom' | 'Yard & Workshop' | 'Warehouse';
  addressLabel: string;
}

export interface NumberingFormat {
  slab: string;
  estimate: string;
  reservation: string;
  job: string;
  dispatch: string;
  purchase: string;
  invoice: string;
  payment: string;
}

export interface AppSettings {
  businessName: string;
  tagline: string;
  website: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  gstDemoLabel: string;
  currency: string;
  defaultAreaUnit: 'sqft' | 'sqm';
  defaultDimensionUnit: MeasurementUnit;
  theme: 'light' | 'dark';
  defaultLabourRatePerSqFt: number;
  maxWasteWarningPercent: number;
  requireEstimateApproval: boolean;
  requireQcBeforeDispatch: boolean;
  printFooterNote: string;
  workingHours: string;
  notificationAlertsEnabled: boolean;
  branches: Branch[];
  numbering: NumberingFormat;
  dictionaries: {
    stoneCategories: string[];
    grades: string[];
    finishes: string[];
    packingOptions: string[];
    yardLocations: string[];
    paymentMethods: string[];
  };
}

export interface StoneWorksDatabase {
  schemaVersion: number;
  activeRole: RoleId;
  settings: AppSettings;
  staff: StaffMember[];
  suppliers: Supplier[];
  sourceLots: SourceLot[];
  slabs: Slab[];
  customers: Customer[];
  projects: Project[];
  estimates: Estimate[];
  reservations: SlabReservation[];
  stockMovements: StockMovement[];
  jobs: WorkshopJob[];
  dispatches: QualityDispatchRecord[];
  purchases: PurchaseEntry[];
  invoices: JobInvoice[];
  payments: PaymentEntry[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
}
