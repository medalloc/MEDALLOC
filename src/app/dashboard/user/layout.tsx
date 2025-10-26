
'use client';

import { SecondaryNav } from '@/components/secondary-nav';
import type { NavItem } from '@/components/secondary-nav';

const userNavItems: NavItem[] = [
  { label: 'Find a Hospital', href: '/dashboard/user' },
  { label: 'My Bookings', href: '/dashboard/user/my-bookings' },
];

export default function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SecondaryNav navItems={userNavItems} />
      {children}
    </>
  );
}
