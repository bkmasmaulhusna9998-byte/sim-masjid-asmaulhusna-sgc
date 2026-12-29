export const ROLES = [
  'super_admin',
  'ketua',
  'bendahara',
  'sekretaris',
  'operator',
  'wakil_ketua',
  'koordinator',
  'pengawas',
] as const;

export type Role = (typeof ROLES)[number];

export const ASSIGNABLE_ROLES = [
  'ketua',
  'bendahara',
  'sekretaris',
  'operator',
] as const;

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  ketua: 'Ketua BKM',
  bendahara: 'Bendahara',
  sekretaris: 'Sekretaris',
  operator: 'Operator / Media',
  wakil_ketua: 'Wakil Ketua',
  koordinator: 'Koordinator',
  pengawas: 'Pengawas',
};

export type ModuleAction = 'read' | 'create' | 'update' | 'remove';

export type ModulePermission = {
  read: readonly Role[];
  create: readonly Role[];
  update: readonly Role[];
  remove: readonly Role[];
};

const ALL_ROLES: readonly Role[] = [...ROLES];
const ADMIN_ROLES: readonly Role[] = ['super_admin', 'ketua'];
const FINANCE_EDIT: readonly Role[] = ['super_admin', 'ketua', 'bendahara'];
const SEC_EDIT: readonly Role[] = ['super_admin', 'ketua', 'sekretaris', 'operator', 'wakil_ketua'];
const OPS_EDIT: readonly Role[] = ['super_admin', 'ketua', 'sekretaris', 'bendahara', 'operator', 'wakil_ketua', 'koordinator'];

export const MODULE_PERMISSIONS = {
  financial_accounts: { read: ALL_ROLES, create: FINANCE_EDIT, update: FINANCE_EDIT, remove: ADMIN_ROLES },
  transactions: { read: ALL_ROLES, create: FINANCE_EDIT, update: FINANCE_EDIT, remove: [] },
  committee_members: { read: ALL_ROLES, create: SEC_EDIT, update: SEC_EDIT, remove: ADMIN_ROLES },
  programs: { read: ALL_ROLES, create: OPS_EDIT, update: OPS_EDIT, remove: ADMIN_ROLES },
  activities: { read: ALL_ROLES, create: OPS_EDIT, update: OPS_EDIT, remove: ADMIN_ROLES },
  members: { read: ALL_ROLES, create: OPS_EDIT, update: OPS_EDIT, remove: ADMIN_ROLES },
  donors: { read: ALL_ROLES, create: FINANCE_EDIT, update: FINANCE_EDIT, remove: ADMIN_ROLES },
  social_assistance: { read: ALL_ROLES, create: OPS_EDIT, update: OPS_EDIT, remove: ADMIN_ROLES },
  assets: { read: ALL_ROLES, create: OPS_EDIT, update: OPS_EDIT, remove: ADMIN_ROLES },
  incoming_letters: { read: ALL_ROLES, create: SEC_EDIT, update: SEC_EDIT, remove: ADMIN_ROLES },
  outgoing_letters: { read: ALL_ROLES, create: SEC_EDIT, update: SEC_EDIT, remove: ADMIN_ROLES },
  meetings: { read: ALL_ROLES, create: SEC_EDIT, update: SEC_EDIT, remove: ADMIN_ROLES },
  documents: { read: ALL_ROLES, create: SEC_EDIT, update: SEC_EDIT, remove: ADMIN_ROLES },
} as const satisfies Record<string, ModulePermission>;

export type ManagedResource = keyof typeof MODULE_PERMISSIONS;

export function isAdminRole(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}

export function canApproveTransactions(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}

export function canAccessUsers(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}

export function canAccessAudit(role: string): boolean {
  return role === 'super_admin' || role === 'ketua' || role === 'pengawas';
}

export function canAccessBackup(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}

export function canEditProfile(role: string): boolean {
  return role === 'super_admin' || role === 'ketua' || role === 'sekretaris';
}

export function canAccessReports(role: string): boolean {
  return ALL_ROLES.includes(role as Role);
}

export function canManagePublicPortal(role: string): boolean {
  return ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'operator', 'koordinator'].includes(role);
}

export function canEditPublicSettings(role: string): boolean {
  return ['super_admin', 'ketua', 'sekretaris', 'bendahara'].includes(role);
}

export function hasModuleAction(role: string, resource: string, action: ModuleAction): boolean {
  const perm = (MODULE_PERMISSIONS as Record<string, ModulePermission>)[resource];
  if (!perm) return false;
  return perm[action].includes(role as Role);
}
