
'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Hospital, Shield } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserProfile } from '@/types/user';

export default function AdminDashboardPage() {
  const [userCounts, setUserCounts] = useState<{ [key: string]: number }>({
    user: 0,
    hospital: 0,
    admin: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const usersCollection = collection(db, 'users');
    const usersQuery = query(usersCollection);

    const unsubscribe = onSnapshot(
      usersQuery,
      (querySnapshot) => {
        const counts = { user: 0, hospital: 0, admin: 0 };
        querySnapshot.forEach((doc) => {
          const user = doc.data() as UserProfile;
          if (user.role && counts.hasOwnProperty(user.role)) {
            counts[user.role]++;
          }
        });
        setUserCounts(counts);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching user counts:', error);
        setLoading(false);
      }
    );

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  return (
    <div className="p-4 md:p-8 pt-6">
      <div className="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-1/4 mt-1" />
            ) : (
              <div className="text-2xl font-bold">{userCounts.user}</div>
            )}
            <p className="text-xs text-muted-foreground">
              Registered application users
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Hospitals
            </CardTitle>
            <Hospital className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {loading ? (
              <Skeleton className="h-8 w-1/4 mt-1" />
            ) : (
              <div className="text-2xl font-bold">{userCounts.hospital}</div>
            )}
            <p className="text-xs text-muted-foreground">
              Registered hospital accounts
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Admins</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {loading ? (
              <Skeleton className="h-8 w-1/4 mt-1" />
            ) : (
              <div className="text-2xl font-bold">{userCounts.admin}</div>
            )}
            <p className="text-xs text-muted-foreground">
              System administrators
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
