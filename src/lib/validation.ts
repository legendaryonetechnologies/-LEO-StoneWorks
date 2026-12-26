import { z } from 'zod';

export const slabSchema = z.object({
  slabId: z.string().trim().min(3, 'Slab ID is required (min 3 chars)'),
  stoneCategory: z.string().trim().min(1, 'Stone category is required'),
  colourPattern: z.string().trim().min(2, 'Colour / pattern is required'),
  thicknessMm: z.number().positive('Thickness must be > 0').max(200, 'Thickness seems unusually high'),
  lengthIn: z.number().positive('Length must be > 0').max(400, 'Length exceeds bounds'),
  widthIn: z.number().positive('Width must be > 0').max(250, 'Width exceeds bounds'),
  grade: z.string().trim().min(1, 'Grade label is required'),
  finishLabel: z.string().trim().min(1, 'Finish label is required'),
  sourceLotId: z.string().trim().min(1, 'Source lot is required'),
  yardLocation: z.string().trim().min(1, 'Yard location is required'),
  branchId: z.string().trim().min(1, 'Branch is required'),
  ratePerSqFt: z.number().min(0, 'Rate cannot be negative'),
  status: z.enum(['available', 'reserved', 'partially_used', 'used', 'held', 'rejected', 'archived']),
  imageUrl: z.string().optional(),
  imageCaption: z.string().optional(),
  notes: z.string().optional(),
});

export const estimateItemSchema = z.object({
  id: z.string(),
  description: z.string().trim().min(1, 'Item description is required'),
  length: z.number().positive('Length must be > 0'),
  width: z.number().positive('Width must be > 0'),
  unit: z.enum(['in', 'ft', 'cm', 'm']),
  quantity: z.number().positive('Quantity must be > 0'),
  selectedSlabId: z.string().optional(),
  finishLabel: z.string().trim().min(1, 'Finish label is required'),
  ratePerSqFt: z.number().min(0, 'Rate cannot be negative'),
  labourCharge: z.number().min(0, 'Labour cannot be negative'),
});

export const estimateSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer is required'),
  projectId: z.string().trim().min(1, 'Project is required'),
  branchId: z.string().trim().min(1, 'Branch is required'),
  validUntil: z.string().trim().min(1, 'Validity date is required'),
  discountAmount: z.number().min(0, 'Discount cannot be negative'),
  terms: z.string().trim().min(3, 'Terms are required'),
  notes: z.string().optional(),
  items: z.array(estimateItemSchema).min(1, 'Add at least one line item'),
});

export const reservationSchema = z.object({
  slabId: z.string().trim().min(1, 'Select a slab'),
  estimateId: z.string().optional(),
  customerId: z.string().optional(),
  reservedAreaSqFt: z.number().positive('Reserved area must be > 0'),
  location: z.string().trim().min(1, 'Location is required'),
  reservationReference: z.string().trim().min(2, 'Reference is required'),
  movementReason: z.string().trim().min(3, 'Reason is required'),
  reservedUntil: z.string().trim().min(1, 'Hold-until date is required'),
  notes: z.string().optional(),
});

export const jobSchema = z.object({
  estimateId: z.string().optional(),
  customerId: z.string().trim().min(1, 'Customer is required'),
  projectId: z.string().optional(),
  branchId: z.string().trim().min(1, 'Branch is required'),
  slabIds: z.array(z.string()).min(1, 'Link at least one slab'),
  assignedStaffId: z.string().trim().min(1, 'Assign a staff member'),
  estimatedDate: z.string().trim().min(1, 'Estimated completion date is required'),
  priority: z.enum(['standard', 'urgent']),
  requiredCutsRecorded: z.boolean(),
  plannedAreaSqFt: z.number().min(0, 'Area cannot be negative'),
  actualUsedAreaSqFt: z.number().min(0, 'Used area cannot be negative'),
  offcutAreaSqFt: z.number().min(0, 'Offcut area cannot be negative'),
  wastageAreaSqFt: z.number().min(0, 'Wastage area cannot be negative'),
  notes: z.string().optional(),
});

export const dispatchSchema = z.object({
  jobId: z.string().trim().min(1, 'Link a workshop job'),
  finishedPiecesLabel: z.string().trim().min(2, 'Describe finished pieces'),
  totalPiecesCount: z.number().int().positive('Total pieces must be >= 1'),
  acceptedPiecesCount: z.number().int().min(0),
  reworkPiecesCount: z.number().int().min(0),
  rejectedPiecesCount: z.number().int().min(0),
  dispatchedPiecesCount: z.number().int().min(0),
  conditionNote: z.string().trim().min(2, 'Condition note is required'),
  inspectionStatus: z.enum(['pending', 'accepted', 'held', 'rework_required', 'rejected', 'partial_release']),
  packing: z.string().trim().min(1, 'Packing type is required'),
  deliveryAddressLabel: z.string().trim().min(2, 'Delivery address label is required'),
  deliveryCity: z.string().trim().min(2, 'City is required'),
  handoverBy: z.string().trim().min(1, 'Handover person is required'),
  receivedBy: z.string().optional(),
  dispatchDate: z.string().optional(),
  notes: z.string().optional(),
});

export const databaseBackupSchema = z.object({
  schemaVersion: z.number().int().positive(),
  activeRole: z.enum(['owner', 'estimator', 'clerk', 'supervisor', 'dispatcher']),
  settings: z.record(z.unknown()),
  staff: z.array(z.record(z.unknown())),
  suppliers: z.array(z.record(z.unknown())),
  sourceLots: z.array(z.record(z.unknown())),
  slabs: z.array(z.record(z.unknown())),
  customers: z.array(z.record(z.unknown())),
  projects: z.array(z.record(z.unknown())),
  estimates: z.array(z.record(z.unknown())),
  reservations: z.array(z.record(z.unknown())),
  stockMovements: z.array(z.record(z.unknown())),
  jobs: z.array(z.record(z.unknown())),
  dispatches: z.array(z.record(z.unknown())),
  purchases: z.array(z.record(z.unknown())),
  invoices: z.array(z.record(z.unknown())),
  payments: z.array(z.record(z.unknown())),
  activities: z.array(z.record(z.unknown())),
  notifications: z.array(z.record(z.unknown())),
});
