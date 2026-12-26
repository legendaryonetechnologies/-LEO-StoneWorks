import type { ModuleKey, PermissionAction, RoleId } from '@/types/domain';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  shortLabel: string;
  description: string;
  actorName: string;
  branchId: string;
  permissions: Record<ModuleKey, PermissionAction[]>;
}

const ALL_ACTIONS: PermissionAction[] = [
  'read',
  'create',
  'update',
  'approve',
  'archive',
  'export',
  'configure',
];

export const ROLES: Record<RoleId, RoleDefinition> = {
  owner: {
    id: 'owner',
    label: 'Showroom / Factory Owner',
    shortLabel: 'Owner (Admin)',
    description: 'Full operational visibility, approvals, accounts, settings and backups.',
    actorName: 'Karthik Sundaram',
    branchId: 'br_coimbatore',
    permissions: {
      dashboard: ['read', 'export'],
      catalogue: ALL_ACTIONS,
      estimates: ALL_ACTIONS,
      reservations: ALL_ACTIONS,
      workshop: ALL_ACTIONS,
      dispatch: ALL_ACTIONS,
      accounts: ALL_ACTIONS,
      reports: ['read', 'export'],
      settings: ALL_ACTIONS,
    },
  },
  estimator: {
    id: 'estimator',
    label: 'Estimator',
    shortLabel: 'Estimator',
    description: 'Builds customer quotations, checks slab availability and requests reservations.',
    actorName: 'Meenakshi Raj',
    branchId: 'br_chennai',
    permissions: {
      dashboard: ['read'],
      catalogue: ['read'],
      estimates: ['read', 'create', 'update', 'export'],
      reservations: ['read', 'create'],
      workshop: ['read'],
      dispatch: ['read'],
      accounts: ['read'],
      reports: ['read', 'export'],
      settings: ['read'],
    },
  },
  clerk: {
    id: 'clerk',
    label: 'Slab Inventory Clerk',
    shortLabel: 'Inventory Clerk',
    description: 'Receives and tags slabs, manages reservations, stock movements and locations.',
    actorName: 'Senthil Murugan',
    branchId: 'br_coimbatore',
    permissions: {
      dashboard: ['read'],
      catalogue: ['read', 'create', 'update', 'archive', 'export'],
      estimates: ['read'],
      reservations: ['read', 'create', 'update', 'approve', 'export'],
      workshop: ['read'],
      dispatch: ['read'],
      accounts: ['read', 'create'],
      reports: ['read', 'export'],
      settings: ['read'],
    },
  },
  supervisor: {
    id: 'supervisor',
    label: 'Workshop Supervisor',
    shortLabel: 'Workshop Lead',
    description: 'Runs cut-job queue, records used area, offcuts and wastage, updates stages.',
    actorName: 'Aravind Narayanan',
    branchId: 'br_coimbatore',
    permissions: {
      dashboard: ['read'],
      catalogue: ['read'],
      estimates: ['read'],
      reservations: ['read', 'update'],
      workshop: ['read', 'create', 'update', 'approve', 'export'],
      dispatch: ['read', 'create', 'update'],
      accounts: [],
      reports: ['read', 'export'],
      settings: ['read'],
    },
  },
  dispatcher: {
    id: 'dispatcher',
    label: 'Dispatcher',
    shortLabel: 'Dispatcher',
    description: 'Logs quality acceptance labels, packing details, handover and dispatch status.',
    actorName: 'Prakash Velu',
    branchId: 'br_madurai',
    permissions: {
      dashboard: ['read'],
      catalogue: ['read'],
      estimates: ['read'],
      reservations: ['read'],
      workshop: ['read'],
      dispatch: ['read', 'create', 'update', 'approve', 'export'],
      accounts: ['read'],
      reports: ['read', 'export'],
      settings: ['read'],
    },
  },
};

export function can(role: RoleId, module: ModuleKey, action: PermissionAction): boolean {
  const def = ROLES[role];
  if (!def) return false;
  return def.permissions[module]?.includes(action) ?? false;
}

export function getRoleList(): RoleDefinition[] {
  return Object.values(ROLES);
}
