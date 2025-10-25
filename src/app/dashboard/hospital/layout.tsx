
'use client';

import { SecondaryNav } from '@/components/secondary-nav';
import type { NavItem } from '@/components/secondary-nav';

const hospitalNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard/hospital' },
  { label: 'Manage Section and Beds', href: '/dashboard/hospital/manage-sections-and-beds' },
];

export default function HospitalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SecondaryNav navItems={hospitalNavItems} />
      {children}
    </>
  );
}
