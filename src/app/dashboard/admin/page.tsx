
'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';
import { SecondaryNav } from '@/components/secondary-nav';

const adminNavItems = [
    { href: '/dashboard/admin', label: 'Overview' },
    { href: '/dashboard/admin/user-management', label: 'User Management' },
    { href: '/dashboard/admin/hospital-management', label: 'Hospital Management' },
    { href: '/dashboard/admin/analytics', label: 'System Analytics' },
    { href: '/dashboard/admin/reports', label: 'Reports' },
    { href: '/dashboard/admin/settings', label: 'Settings' },
];


export default function AdminDashboardPage() {
    const { user, userData } = useAuth();

  return (
    <>
      <SecondaryNav navItems={adminNavItems} />
      <div className="p-4 md:p-8 pt-6">
        <div className="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Welcome Admin</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {user?.displayName || 'Admin'}
              </div>
              <p className="text-xs text-muted-foreground">
                You are logged in with the role: <span className="font-semibold capitalize">{userData?.role || 'N/A'}</span>
              </p>
            </CardContent>
          </Card>
          <Card className="col-span-1 lg:col-span-3">
            <CardHeader>
              <CardTitle>Admin Dashboard</CardTitle>
              <CardDescription>
                Manage users and hospital data from here.
              </CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <div className="p-6 text-center text-muted-foreground">
                    <p>Admin-specific content area.</p>
                </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
