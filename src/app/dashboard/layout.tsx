
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Loader2, Menu, LogOut, User as UserIcon, Home, Sun, Moon, Search, BookMarked, Hospital, Users, Bed, LayoutGrid, ShieldCheck } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import Link from 'next/link';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useTheme } from 'next-themes';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"


function SidebarMenu() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { userData } = useAuth();

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/');
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon">
          <Menu />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[280px]">
        <SheetHeader>
            <SheetTitle>MEDALLOC</SheetTitle>
            <SheetDescription className="sr-only">A navigation menu for the user dashboard.</SheetDescription>
        </SheetHeader>
        <Separator className="my-4" />

        <div className="space-y-4 py-4">
            <Card>
                <CardHeader className="p-4">
                    <CardTitle className="text-base">Services</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                    <Button asChild variant="ghost" className="w-full justify-start">
                        <Link href="/dashboard/user">
                            <Search className="mr-2 h-4 w-4" />
                            Find a Hospital
                        </Link>
                    </Button>
                     <Button asChild variant="ghost" className="w-full justify-start">
                        <Link href="/dashboard/user/my-bookings">
                            <BookMarked className="mr-2 h-4 w-4" />
                            My Bookings
                        </Link>
                    </Button>
                </CardContent>
            </Card>

            {(userData?.role === 'hospital' || userData?.role === 'admin') && (
              <Card>
                  <CardHeader className="p-4">
                      <CardTitle className="text-base">Hospital Access</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 space-y-2">
                      <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href="/dashboard/hospital">
                              <LayoutGrid className="mr-2 h-4 w-4" />
                              Dashboard
                          </Link>
                      </Button>
                      <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href="/dashboard/hospital/manage-sections-and-beds">
                              <Bed className="mr-2 h-4 w-4" />
                              Manage Sections
                          </Link>
                      </Button>
                  </CardContent>
              </Card>
            )}

            {userData?.role === 'admin' && (
               <Card>
                  <CardHeader className="p-4">
                      <CardTitle className="text-base">Admin Access</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 space-y-2">
                      <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href="/dashboard/admin">
                              <LayoutGrid className="mr-2 h-4 w-4" />
                              Dashboard
                          </Link>
                      </Button>
                      <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href="/dashboard/admin/manage-users">
                              <Users className="mr-2 h-4 w-4" />
                              Manage Users
                          </Link>
                      </Button>
                       <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href="/dashboard/admin/verify-users">
                              <ShieldCheck className="mr-2 h-4 w-4" />
                              Verify Users
                          </Link>
                      </Button>
                  </CardContent>
              </Card>
            )}

            <Card>
                <CardContent className="p-2">
                <div className="flex items-center justify-around">
                    <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" onClick={() => setTheme('light')}>
                            <Sun />
                            <span className="sr-only">Light Mode</span>
                        </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                        <p>Light Mode</p>
                        </TooltipContent>
                    </Tooltip>
                    
                    <Tooltip>
                        <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" onClick={() => setTheme('dark')}>
                            <Moon />
                            <span className="sr-only">Dark Mode</span>
                        </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                        <p>Dark Mode</p>
                        </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                        <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" onClick={handleSignOut}>
                            <LogOut />
                            <span className="sr-only">Logout</span>
                        </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                        <p>Logout</p>
                        </TooltipContent>
                    </Tooltip>
                    </TooltipProvider>
                </div>
                </CardContent>
            </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function KycButton() {
  const { userData } = useAuth();
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  if (userData?.isVerified) {
    return (
      <Button variant="secondary" disabled className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 cursor-not-allowed">
        <ShieldCheck className="mr-2 h-4 w-4" />
        Verified
      </Button>
    )
  }

  return (
    <>
      <Button variant="outline" onClick={() => setIsAlertOpen(true)}>Complete KYC</Button>
      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>KYC Process</AlertDialogTitle>
            <AlertDialogDescription>
              Thank you for your interest. To complete the KYC process, our team will contact you soon.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setIsAlertOpen(false)}>OK</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}


export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="sticky top-0 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6 z-50">
        <nav className="flex items-center w-full justify-between">
            <div className="flex items-center gap-4">
                <SidebarMenu />
                <div className="flex items-center gap-2 text-lg font-semibold md:text-base">
                    <span className="font-headline font-bold text-primary">MEDALLOC</span>
                </div>
            </div>
            <div className="flex items-center gap-2">
              <KycButton />
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild variant="ghost" size="icon">
                      <Link href="/dashboard">
                        <Home />
                        <span className="sr-only">Dashboard</span>
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Dashboard</p>
                  </TooltipContent>
                </Tooltip>
                 <Tooltip>
                    <TooltipTrigger asChild>
                       <Button asChild variant="ghost" size="icon">
                        <Link href="/dashboard/profile">
                          <UserIcon />
                          <span className="sr-only">Profile</span>
                        </Link>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Profile</p>
                    </TooltipContent>
                  </Tooltip>
              </TooltipProvider>
            </div>
        </nav>
      </header>
      <main className="flex-1 bg-muted/40">
        {children}
      </main>
    </div>
  );
}
