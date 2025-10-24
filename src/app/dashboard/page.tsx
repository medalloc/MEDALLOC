'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function DashboardRedirectPage() {
  const { userData, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && userData) {
      const { role } = userData;
      if (role === 'admin') {
        router.replace('/dashboard/admin');
      } else if (role === 'hospital') {
        router.replace('/dashboard/hospital');
      } else {
        router.replace('/dashboard/user');
      }
    }
  }, [userData, loading, router]);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-background fixed top-0 left-0">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
    </div>
  );
}
