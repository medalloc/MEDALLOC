
'use client';

import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SecondaryNav } from '@/components/secondary-nav';

const userNavItems = [
    { href: '/dashboard/user', label: 'Overview' },
    { href: '/dashboard/user/find-hospital', label: 'Find a Hospital' },
    { href: '/dashboard/user/bookings', label: 'My Bookings' },
    { href: '/dashboard/user/medical-history', label: 'Medical History' },
    { href: '/dashboard/user/dependents', label: 'Dependents' },
];


export default function UserDashboardPage() {
  const { user, userData } = useAuth();

  return (
    <>
      <SecondaryNav navItems={userNavItems} />
      <div className="p-4 md:p-8 pt-6">
        <div className="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Welcome</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {user?.displayName || 'User'}
              </div>
              <p className="text-xs text-muted-foreground">
                You are logged in with the role: <span className="font-semibold capitalize">{userData?.role || 'N/A'}</span>
              </p>
            </CardContent>
          </Card>
          <Card className="col-span-1 lg:col-span-3">
            <CardHeader>
              <CardTitle>User Dashboard</CardTitle>
              <CardDescription>
                This is your personal dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <div className="p-6 text-center text-muted-foreground">
                    <p>User-specific content area.</p>
                </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
