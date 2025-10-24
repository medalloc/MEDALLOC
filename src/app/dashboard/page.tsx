'use client';

import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const { user, userData } = useAuth();

  return (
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
          <CardTitle>Dashboard Overview</CardTitle>
          <CardDescription>
            Your hospital bed management dashboard is ready. More features coming soon!
          </CardDescription>
        </CardHeader>
        <CardContent className="pl-2">
            <div className="p-6 text-center text-muted-foreground">
                <p>Content area for charts and statistics.</p>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
