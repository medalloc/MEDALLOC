
'use client';

import { SecondaryNav } from '@/components/secondary-nav';
import type { NavItem } from '@/components/secondary-nav';

const adminNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard/admin' },
  { label: 'Manage Users', href: '/dashboard/admin/manage-users' },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SecondaryNav navItems={adminNavItems} />
      {children}
    </>
  );
}
