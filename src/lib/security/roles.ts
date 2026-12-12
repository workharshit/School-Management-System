export type StaffRole =
  | 'superadmin'
  | 'admin'
  | 'teacher'
  | 'accountant'
  | 'it_support'
  | 'app_admin'
  | 'admissions_officer'
  | 'counsellor'
  | 'registrar';

export const STAFF_ROLES_LIST: StaffRole[] = [
  'superadmin',
  'admin',
  'teacher',
  'accountant',
  'it_support',
  'app_admin',
  'admissions_officer',
  'counsellor',
  'registrar',
];

export const STAFF_ROLE_SET = new Set<string>(STAFF_ROLES_LIST);

/** Roles that SuperAdmin is allowed to assign when creating/updating admin & staff accounts. */
export const CREATABLE_STAFF_ROLES: {
  value: Exclude<StaffRole, 'superadmin'>;
  label: string;
  description: string;
}[] = [
  {
    value: 'teacher',
    label: 'Teacher',
    description: 'Assigned Class Folders, own-class Students, Attendance, Admit Cards & Results',
  },
  {
    value: 'accountant',
    label: 'Finance Admin',
    description: 'Fee Ledger, Invoices, Payment Collection & Financial Reports',
  },
  {
    value: 'admin',
    label: 'General Admin',
    description: 'Admissions, Classes, Students, Bulk Import, Exams, Reports & Fee Management',
  },
  {
    value: 'it_support',
    label: 'Support Admin',
    description: 'Student Helpdesk Lookup, Admissions Status View & Audit Logs (Read-Only)',
  },
  {
    value: 'app_admin',
    label: 'Android App Admin',
    description: 'Notice Board, School Campus Feed, Photo Gallery & App Push Notifications',
  },
];

export const ROLE_ALLOWED_ROUTES: Record<StaffRole, string[]> = {
  superadmin: [
    '/admin',
    '/admin/approvals',
    '/admin/classes',
    '/admin/students',
    '/admin/students/import',
    '/admin/admissions',
    '/admin/academics',
    '/admin/fees',
    '/admin/cms',
    '/admin/staff',
    '/admin/audit',
    '/admin/reports',
    '/admin/settings',
  ],
  admin: [
    '/admin',
    '/admin/classes',
    '/admin/students',
    '/admin/students/import',
    '/admin/admissions',
    '/admin/academics',
    '/admin/tests',
    '/admin/fees',
    '/admin/reports',
  ],
  teacher: ['/admin', '/admin/classes', '/admin/students', '/admin/academics'],
  accountant: ['/admin', '/admin/fees', '/admin/students', '/admin/reports'],
  it_support: ['/admin', '/admin/students', '/admin/admissions', '/admin/audit'],
  app_admin: ['/admin', '/admin/cms', '/admin/tests'],
  admissions_officer: ['/admin', '/admin/admissions', '/admin/reports'],
  counsellor: ['/admin', '/admin/students'],
  registrar: [
    '/admin',
    '/admin/classes',
    '/admin/students',
    '/admin/students/import',
    '/admin/reports',
  ],
};

export const DEFAULT_ADMIN_HOME: Record<StaffRole, string> = {
  superadmin: '/admin',
  admin: '/admin',
  teacher: '/admin/classes',
  accountant: '/admin/fees',
  it_support: '/admin/students',
  app_admin: '/admin/cms',
  admissions_officer: '/admin/admissions',
  counsellor: '/admin/students',
  registrar: '/admin/classes',
};

export function isStaffRole(role: string | undefined | null): role is StaffRole {
  return Boolean(role && STAFF_ROLE_SET.has(role));
}

export function getDefaultAdminHome(role: string): string {
  if (isStaffRole(role)) {
    return DEFAULT_ADMIN_HOME[role];
  }
  return '/admin';
}

export function isAdminRouteAllowed(role: string, pathname: string): boolean {
  if (!isStaffRole(role)) return false;
  if (role === 'superadmin') return true;

  const cleanPath = pathname.replace(/\/+$/, '') || '/admin';
  if (
    cleanPath.startsWith('/admin/counseling') ||
    cleanPath.startsWith('/admin/communications')
  ) {
    return false;
  }

  const allowed = ROLE_ALLOWED_ROUTES[role];
  return allowed.some((prefix) => {
    if (prefix === '/admin') return cleanPath === '/admin';
    return cleanPath === prefix || cleanPath.startsWith(`${prefix}/`);
  });
}

export function canCreateAdminAccounts(role: string): boolean {
  return role === 'superadmin';
}

export function canWriteFinance(role: string): boolean {
  return role === 'superadmin' || role === 'accountant' || role === 'admin';
}

export function canViewFinance(role: string): boolean {
  return role === 'superadmin' || role === 'accountant' || role === 'admin';
}

export function canManageCms(role: string): boolean {
  return role === 'superadmin' || role === 'app_admin';
}

export function canManageTests(role: string): boolean {
  return role === 'superadmin' || role === 'admin' || role === 'app_admin';
}

export function canManageStudentPasswords(role: string): boolean {
  return role === 'superadmin' || role === 'admin';
}

export function canEditAdmissions(role: string): boolean {
  return role === 'superadmin' || role === 'admin' || role === 'admissions_officer';
}

export function canEditStudents(role: string): boolean {
  return (
    role === 'superadmin' ||
    role === 'admin' ||
    role === 'teacher' ||
    role === 'registrar'
  );
}

export function formatAdminRoleLabel(role: string): string {
  const labels: Record<string, string> = {
    superadmin: 'SuperAdmin',
    admin: 'General Admin',
    teacher: 'Teacher',
    accountant: 'Finance Admin',
    it_support: 'Support Admin',
    app_admin: 'Android App Admin',
    admissions_officer: 'Admissions Officer',
    counsellor: 'Counsellor',
    registrar: 'Registrar',
  };
  return labels[role] || 'Staff Member';
}
