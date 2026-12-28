export const ALL_ROLES = [
  'super_admin',
  'ketua',
  'wakil_ketua',
  'sekretaris',
  'bendahara',
  'koordinator',
  'operator',
  'pengawas',
] as const;

export type Role = (typeof ALL_ROLES)[number];

export const ASSIGNABLE_ROLES: readonly Exclude<Role, 'super_admin'>[] = [
  'ketua',
  'wakil_ketua',
  'sekretaris',
  'bendahara',
  'koordinator',
  'operator',
  'pengawas',
];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  ketua: 'Ketua BKM',
  wakil_ketua: 'Wakil Ketua',
  sekretaris: 'Sekretaris',
  bendahara: 'Bendahara',
  koordinator: 'Koordinator Bidang',
  operator: 'Operator',
  pengawas: 'Pengawas (Read-Only)',
};

export type ModulePermission = {
  read: readonly Role[];
  create: readonly Role[];
  update: readonly Role[];
  remove: readonly Role[];
};

const ADMINS: readonly Role[] = ['super_admin', 'ketua'];

export const MODULE_PERMISSIONS = {
  financial_accounts: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'pengawas'],
    create: ['super_admin', 'ketua', 'bendahara'],
    update: ['super_admin', 'ketua', 'bendahara'],
    remove: ['super_admin', 'ketua'],
  },
  transactions: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'pengawas'],
    create: ['super_admin', 'ketua', 'bendahara'],
    update: ['super_admin', 'ketua', 'bendahara'],
    remove: [],
  },
  committee_members: {
    read: [...ALL_ROLES],
    create: ['super_admin', 'ketua', 'sekretaris'],
    update: ['super_admin', 'ketua', 'sekretaris'],
    remove: [...ADMINS],
  },
  programs: {
    read: [...ALL_ROLES],
    create: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'koordinator'],
    update: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'koordinator'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
  activities: {
    read: [...ALL_ROLES],
    create: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'koordinator', 'operator'],
    update: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'koordinator', 'operator'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
  members: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'pengawas'],
    create: ['super_admin', 'ketua', 'sekretaris'],
    update: ['super_admin', 'ketua', 'sekretaris'],
    remove: [...ADMINS],
  },
  donors: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'sekretaris', 'pengawas'],
    create: ['super_admin', 'ketua', 'bendahara', 'sekretaris'],
    update: ['super_admin', 'ketua', 'bendahara', 'sekretaris'],
    remove: [...ADMINS],
  },
  social_assistance: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'koordinator', 'sekretaris', 'pengawas'],
    create: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'koordinator'],
    update: ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'koordinator'],
    remove: [...ADMINS],
  },
  assets: {
    read: [...ALL_ROLES],
    create: ['super_admin', 'ketua', 'sekretaris', 'koordinator', 'operator'],
    update: ['super_admin', 'ketua', 'sekretaris', 'koordinator', 'operator'],
    remove: [...ADMINS],
  },
  incoming_letters: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'operator', 'pengawas'],
    create: ['super_admin', 'ketua', 'sekretaris', 'operator'],
    update: ['super_admin', 'ketua', 'sekretaris', 'operator'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
  outgoing_letters: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'operator', 'pengawas'],
    create: ['super_admin', 'ketua', 'sekretaris', 'operator'],
    update: ['super_admin', 'ketua', 'sekretaris', 'operator'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
  meetings: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'koordinator', 'pengawas'],
    create: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris'],
    update: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
  documents: {
    read: ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'operator', 'pengawas'],
    create: ['super_admin', 'ketua', 'sekretaris', 'bendahara', 'operator'],
    update: ['super_admin', 'ketua', 'sekretaris', 'bendahara'],
    remove: ['super_admin', 'ketua', 'sekretaris'],
  },
} as const satisfies Record<string, ModulePermission>;

export type ManagedResource = keyof typeof MODULE_PERMISSIONS;

export function isAdminRole(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}
export function canApproveTransactions(role: string): boolean {
  return role === 'super_admin' || role === 'ketua';
}
export function canAccessReports(role: string): boolean {
  return ['super_admin', 'ketua', 'wakil_ketua', 'bendahara', 'pengawas'].includes(role);
}
export function canAccessAudit(role: string): boolean {
  return ['super_admin', 'ketua', 'pengawas'].includes(role);
}
export function canAccessUsers(role: string): boolean {
  return isAdminRole(role);
}
export function canAccessBackup(role: string): boolean {
  return isAdminRole(role);
}
export function canEditProfile(role: string): boolean {
  return isAdminRole(role);
}
export function hasModuleAction(
  role: string,
  resource: string,
  action: keyof ModulePermission
): boolean {
  const perm = (MODULE_PERMISSIONS as Record<string, ModulePermission>)[resource];
  if (!perm) return false;
  return perm[action].includes(role as Role);
}

export function canManagePublicPortal(role: string): boolean {
  return ['super_admin', 'ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'operator'].includes(role);
}

export function canEditPublicSettings(role: string): boolean {
  return ['super_admin', 'ketua', 'sekretaris', 'bendahara'].includes(role);
}
