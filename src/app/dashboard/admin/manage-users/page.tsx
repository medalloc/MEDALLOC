
'use client';

import { useEffect, useState, useMemo } from 'react';
import { collection, doc, getDocs, setDoc, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';
import type { UserProfile } from '@/types/user';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Search } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const roleCodes: { [key: string]: 'user' | 'hospital' | 'admin' } = {
  'us642531': 'user',
  'ho642531': 'hospital',
  'ad642531': 'admin',
};

export default function ManageUsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [secretCode, setSecretCode] = useState('');
  const [popoverOpenStates, setPopoverOpenStates] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'user' | 'hospital' | 'admin'>('user');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResult, setSearchResult] = useState<'found' | 'not-found' | 'idle'>('idle');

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
  
  const handlePopoverOpenChange = (userId: string, open: boolean) => {
    setPopoverOpenStates(prev => ({ ...prev, [userId]: open }));
    if (!open) {
      setSecretCode(''); // Reset code on close
    }
  };

  const handleRoleChange = async (userId: string) => {
    const newRole = roleCodes[secretCode];

    if (!newRole) {
      toast({
        variant: 'destructive',
        title: 'Invalid Code',
        description: 'The secret code you entered is not valid.',
      });
      return;
    }

    setUpdatingId(userId);
    const userDocRef = doc(db, 'users', userId);
    try {
      const updateData = { role: newRole };
      await setDoc(userDocRef, updateData, { merge: true })
        .catch(error => {
          const permissionError = new FirestorePermissionError({
            path: userDocRef.path,
            operation: 'update',
            requestResourceData: updateData,
          });
          errorEmitter.emit('permission-error', permissionError);
          throw error;
        });

      setUsers(users.map(user => user.uid === userId ? { ...user, role: newRole } : user));
      toast({
        title: 'Role Updated',
        description: `User role has been successfully changed to ${newRole}.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error updating role',
        description: 'Failed to update user role. You may not have the required permissions.',
      });
    } finally {
      setUpdatingId(null);
      setSecretCode('');
      handlePopoverOpenChange(userId, false);
    }
  };
  
  const handleSearch = () => {
    setSearchQuery(searchTerm.toLowerCase());
    const foundUser = users.find(user => user.email?.toLowerCase() === searchTerm.toLowerCase());
    if (foundUser) {
      setActiveTab(foundUser.role);
      setSearchResult('found');
    } else {
      setSearchResult('not-found');
    }
  };
  
  const handleTabChange = (value: string) => {
    setActiveTab(value as 'user' | 'hospital' | 'admin');
    setSearchQuery('');
    setSearchTerm('');
    setSearchResult('idle');
  };

  const filteredUsers = useMemo(() => {
    return users
      .filter(user => user.role === activeTab)
      .filter(user => searchQuery ? user.email?.toLowerCase() === searchQuery : true);
  }, [users, activeTab, searchQuery]);

  const renderUserTable = (userList: UserProfile[], role: string) => {
    if (loading) {
      return Array.from({ length: 3 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell><Skeleton className="h-6 w-32" /></TableCell>
          <TableCell><Skeleton className="h-6 w-48" /></TableCell>
          <TableCell><Skeleton className="h-9 w-28" /></TableCell>
        </TableRow>
      ));
    }

    if (searchQuery && searchResult === 'not-found') {
      return (
         <TableRow>
          <TableCell colSpan={3} className="text-center h-24">
            User with email "{searchTerm}" not found in {role}s.
          </TableCell>
        </TableRow>
      );
    }

    if (userList.length === 0) {
      return (
        <TableRow>
          <TableCell colSpan={3} className="text-center h-24">
            No {role}s found.
          </TableCell>
        </TableRow>
      );
    }

    return userList.map((user) => (
      <TableRow key={user.uid}>
        <TableCell className="font-medium">{user.displayName || 'N/A'}</TableCell>
        <TableCell>{user.email}</TableCell>
        <TableCell>
           <Popover open={popoverOpenStates[user.uid] || false} onOpenChange={(open) => handlePopoverOpenChange(user.uid, open)}>
            <PopoverTrigger asChild>
               <Button variant="outline" className="capitalize w-[120px]">
                {user.role}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">Change Role</h4>
                  <p className="text-sm text-muted-foreground">
                    Enter the secret code to assign a new role.
                  </p>
                </div>
                <div className="grid gap-2">
                   <div className="grid grid-cols-3 items-center gap-4">
                    <Label htmlFor="secret-code">Secret Code</Label>
                    <Input
                      id="secret-code"
                      value={secretCode}
                      onChange={(e) => setSecretCode(e.target.value)}
                      className="col-span-2 h-8"
                      placeholder="e.g., ad642531"
                    />
                  </div>
                    <Button onClick={() => handleRoleChange(user.uid)} disabled={updatingId === user.uid}>
                      {updatingId === user.uid && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Update Role
                    </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </TableCell>
      </TableRow>
    ));
  }

  return (
    <div className="p-4 md:p-8 pt-6">
      <Card>
        <CardHeader>
          <CardTitle>Manage Users</CardTitle>
          <CardDescription>View and manage roles for all registered users.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-4">
            <Input 
              placeholder="Search by email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="max-w-sm"
            />
            <Button onClick={handleSearch}><Search className="mr-2 h-4 w-4" /> Search</Button>
          </div>
          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="user">Users</TabsTrigger>
              <TabsTrigger value="hospital">Hospitals</TabsTrigger>
              <TabsTrigger value="admin">Admins</TabsTrigger>
            </TabsList>
            <TabsContent value="user">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>{renderUserTable(filteredUsers, 'user')}</TableBody>
              </Table>
            </TabsContent>
            <TabsContent value="hospital">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>{renderUserTable(filteredUsers, 'hospital')}</TableBody>
              </Table>
            </TabsContent>
            <TabsContent value="admin">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>{renderUserTable(filteredUsers, 'admin')}</TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
