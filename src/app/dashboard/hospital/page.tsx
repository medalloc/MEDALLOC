
'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';
import { SecondaryNav } from '@/components/secondary-nav';


const hospitalNavItems = [
    { href: '/dashboard/hospital', label: 'Overview' },
    { href: '/dashboard/hospital/bed-management', label: 'Bed Management' },
    { href: '/dashboard/hospital/patient-records', label: 'Patient Records' },
    { href: '/dashboard/hospital/staff-schedule', label: 'Staff Schedule' },
    { href: '/dashboard/hospital/analytics', label: 'Ward Analytics' },
    { href: '/dashboard/hospital/inventory', label: 'Inventory' },
];

export default function HospitalDashboardPage() {
    const { user, userData } = useAuth();

  return (
    <>
      <SecondaryNav navItems={hospitalNavItems} />
      <div className="p-4 md:p-8 pt-6">
        <div className="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Welcome Hospital Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {user?.displayName || 'Staff'}
              </div>
              <p className="text-xs text-muted-foreground">
                You are logged in with the role: <span className="font-semibold capitalize">{userData?.role || 'N/A'}</span>
              </p>
            </CardContent>
          </Card>
          <Card className="col-span-1 lg:col-span-3">
            <CardHeader>
              <CardTitle>Hospital Dashboard</CardTitle>
              <CardDescription>
                Manage beds and patient allocation.
              </CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <div className="p-6 text-center text-muted-foreground">
                    <p>Hospital-specific content area.</p>
                </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
