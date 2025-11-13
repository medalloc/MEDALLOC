
'use client';

import { useEffect, useState, useMemo } from 'react';
import { collection, doc, getDocs, setDoc, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import type { UserProfile } from '@/types/user';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function VerifyUsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const usersCollection = collection(db, 'users');
        const usersQuery = query(usersCollection);
        const querySnapshot = await getDocs(usersQuery);
        const usersList = querySnapshot.docs.map(doc => ({ ...doc.data(), uid: doc.id } as UserProfile));
        setUsers(usersList);
      } catch (error) {
        toast({
          variant: 'destructive',
          title: 'Error fetching users',
          description: 'Could not load user data. Please try again later.',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [toast]);

  const handleVerificationChange = async (userId: string, isVerified: boolean) => {
    setUpdatingId(userId);
    const userDocRef = doc(db, 'users', userId);
    try {
      await setDoc(userDocRef, { isVerified }, { merge: true });
      setUsers(users.map(user => (user.uid === userId ? { ...user, isVerified } : user)));
      toast({
        title: 'Verification Status Updated',
        description: `User has been ${isVerified ? 'verified' : 'un-verified'}.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error Updating Status',
        description: 'Failed to update verification status.',
      });
      // Revert UI change on failure
      setUsers(users.map(user => (user.uid === userId ? { ...user, isVerified: !isVerified } : user)));
    } finally {
      setUpdatingId(null);
    }
  };

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      // Sort by role: admin, hospital, user
      const roleOrder = { admin: 0, hospital: 1, user: 2 };
      const roleComparison = roleOrder[a.role] - roleOrder[b.role];
      if (roleComparison !== 0) return roleComparison;
      // Then sort by verification status: unverified first
      const verificationA = a.isVerified ? 1 : 0;
      const verificationB = b.isVerified ? 1 : 0;
      return verificationA - verificationB;
    });
  }, [users]);

  return (
    <div className="p-4 md:p-8 pt-6">
      <Card>
        <CardHeader>
          <CardTitle>Verify Users (KYC)</CardTitle>
          <CardDescription>Review and manage the verification status of all users.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Verification Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell><Skeleton className="h-6 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-6 w-24 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : sortedUsers.length > 0 ? (
                sortedUsers.map(user => (
                  <TableRow key={user.uid}>
                    <TableCell className="font-medium">{user.displayName || 'N/A'}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{user.role}</Badge></TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {updatingId === user.uid ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Label htmlFor={`verify-${user.uid}`} className="text-sm font-medium">
                              {user.isVerified ? 'Verified' : 'Unverified'}
                            </Label>
                            <Switch
                              id={`verify-${user.uid}`}
                              checked={!!user.isVerified}
                              onCheckedChange={checked => handleVerificationChange(user.uid, checked)}
                              aria-label={`Verify user ${user.displayName}`}
                            />
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-center h-24">
                    No users found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
