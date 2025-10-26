
'use client';

import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState } from 'react';
import { collectionGroup, query, where, onSnapshot, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Bed, Building, Calendar, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import type { Bed as BedType } from '@/types/user';
import { Badge } from '@/components/ui/badge';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';


interface Booking extends BedType {
    hospitalId: string;
    hospitalName?: string;
    sectionId: string;
    sectionName?: string;
}

export default function MyBookingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const bedsRef = collectionGroup(db, 'beds');
    const q = query(bedsRef, where('patientUid', '==', user.uid));

    const unsubscribe = onSnapshot(q, async (querySnapshot) => {
        try {
            const bookingsPromises = querySnapshot.docs.map(async (doc) => {
                const data = doc.data() as BedType;
                const pathParts = doc.ref.path.split('/');
                const hospitalId = pathParts[1];
                const sectionId = pathParts[3];

                let hospitalName = 'Unknown Hospital';
                let sectionName = 'Unknown Section';
                
                try {
                    const hospitalDocRef = doc.ref.parent.parent?.parent?.parent;
                    if(hospitalDocRef) {
                        const hospitalDoc = await getDoc(hospitalDocRef);
                        if (hospitalDoc.exists()) {
                            hospitalName = hospitalDoc.data().displayName || 'Unnamed Hospital';
                        }
                    }

                    const sectionDocRef = doc.ref.parent.parent;
                    if(sectionDocRef) {
                        const sectionDoc = await getDoc(sectionDocRef);
                        if (sectionDoc.exists()) {
                            sectionName = sectionDoc.data().name || 'Unnamed Section';
                        }
                    }
                } catch(e) {
                    console.error("Error fetching parent details:", e);
                }

                return {
                    ...data,
                    id: doc.id,
                    hospitalId,
                    sectionId,
                    hospitalName,
                    sectionName,
                    bookingStartDate: data.bookingStartDate,
                    bookingEndDate: data.bookingEndDate,
                } as Booking;
            });
            const resolvedBookings = await Promise.all(bookingsPromises);
            setBookings(resolvedBookings.sort((a,b) => new Date(b.bookingStartDate!).getTime() - new Date(a.bookingStartDate!).getTime()));
        } catch (error) {
            console.error("Error processing bookings:", error);
            toast({ variant: 'destructive', title: 'Error', description: 'Could not process bookings data.'});
        } finally {
            setLoading(false);
        }
    }, (error) => {
        if (error.code === 'permission-denied') {
            const permissionError = new FirestorePermissionError({
              path: bedsRef.path,
              operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        toast({ variant: 'destructive', title: 'Error fetching bookings', description: 'You do not have permission to view bookings.' });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [user, toast]);

 const formatBookingDate = (isoString?: string) => {
    if (!isoString) return 'N/A';
    try {
        const date = new Date(isoString);
        return format(date, "EEE, MMM d, yyyy 'at' h:mm a");
    } catch(e) {
        return 'Invalid Date';
    }
  };

  return (
    <div className="p-4 md:p-8 pt-6">
      <Card>
          <CardHeader>
            <CardTitle>My Bookings</CardTitle>
            <CardDescription>
              Here are all your active and past bed bookings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {loading ? (
                Array.from({length: 2}).map((_, i) => (
                    <Card key={i} className="p-4"><Skeleton className="h-24 w-full" /></Card>
                ))
            ) : bookings.length > 0 ? (
                bookings.map(booking => (
                    <Card key={booking.id} className="p-4">
                        <div className="flex flex-col md:flex-row gap-4">
                            <div className="flex-1 space-y-2">
                                <div className="flex items-center gap-2 text-lg font-semibold">
                                    <Building className="h-5 w-5 text-primary"/>
                                    <span>{booking.hospitalName}</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Bed className="h-4 w-4"/>
                                    <span>{booking.sectionName} / Bed: {booking.bedNumber}</span>
                                </div>
                            </div>
                            <div className="flex-1 space-y-2 text-sm">
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground"/>
                                    <strong>From:</strong>
                                    <span>{formatBookingDate(booking.bookingStartDate)}</span>
                                </div>
                                 <div className="flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-muted-foreground"/>
                                    <strong>To:</strong>
                                    <span>{formatBookingDate(booking.bookingEndDate)}</span>
                                </div>
                            </div>
                             <div className="flex items-center justify-end">
                                <Badge className="capitalize">{booking.status}</Badge>
                            </div>
                        </div>
                    </Card>
                ))
            ) : (
                <div className="text-center py-10">
                    <p className="text-muted-foreground">You have no bookings yet.</p>
                </div>
            )}
          </CardContent>
        </Card>
    </div>
  );
}
