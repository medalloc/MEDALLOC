
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, doc, runTransaction, query, getDoc, getDocs, Timestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Bed, BedDouble, BedSingle, Calendar as CalendarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { UserProfile, Bed as BedType, HospitalSection } from '@/types/user';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, addHours, startOfHour } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';

interface Section extends HospitalSection {
  beds: BedType[];
}

const bedStatusConfig = {
  available: {
    icon: Bed,
    color: 'bg-green-100 dark:bg-green-900 border-green-500 dark:border-green-400',
    textColor: 'text-green-800 dark:text-green-200',
    label: 'Available',
  },
  booked: {
    icon: BedDouble,
    color: 'bg-red-100 dark:bg-red-900 border-red-500 dark:border-red-400',
    textColor: 'text-red-800 dark:text-red-200',
    label: 'Booked',
  },
  cleaning: {
    icon: BedSingle,
    color: 'bg-yellow-100 dark:bg-yellow-900 border-yellow-500 dark:border-yellow-400',
    textColor: 'text-yellow-800 dark:text-yellow-200',
    label: 'Cleaning',
  },
};

const timeOptions = Array.from({ length: 24 }, (_, i) => {
    const hour = i.toString().padStart(2, '0');
    return `${hour}:00`;
});

function formatBookingDate(isoString?: string) {
    if (!isoString) return 'N/A';
    try {
        return format(new Date(isoString), "MMM d, yyyy 'at' h:mm a");
    } catch (e) {
        return 'Invalid Date';
    }
}

function BookingDialog({
  isOpen,
  onClose,
  onBook,
  bed,
  patient,
}: {
  isOpen: boolean;
  onClose: () => void;
  onBook: (startDate: Date, endDate: Date) => void;
  bed: BedType | null;
  patient: UserProfile | null;
}) {
  const { toast } = useToast();
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [startTime, setStartTime] = useState<string>('00:00');
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [endTime, setEndTime] = useState<string>('00:00');
  
  useEffect(() => {
    if (isOpen) {
      const defaultStart = startOfHour(new Date());
      const defaultEnd = addHours(defaultStart, 24);
      setStartDate(defaultStart);
      setStartTime(format(defaultStart, 'HH:00'));
      setEndDate(defaultEnd);
      setEndTime(format(defaultEnd, 'HH:00'));
    }
  }, [isOpen]);

  const handleBook = () => {
    if (!patient) {
      toast({ variant: 'destructive', title: 'Error', description: 'Patient information is not available.'});
      return;
    }
    if (!startDate || !endDate) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select a valid start and end date.' });
      return;
    }
    const [startHour] = startTime.split(':').map(Number);
    const finalStartDate = new Date(startDate);
    finalStartDate.setHours(startHour, 0, 0, 0);

    const [endHour] = endTime.split(':').map(Number);
    const finalEndDate = new Date(endDate);
    finalEndDate.setHours(endHour, 0, 0, 0);

    if (finalEndDate <= finalStartDate) {
      toast({ variant: 'destructive', title: 'Error', description: 'End date and time must be after start date and time.' });
      return;
    }
    onBook(finalStartDate, finalEndDate);
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Book Bed: {bed?.bedNumber}</DialogTitle>
          <DialogDescription>Select the booking start and end date for {patient?.displayName}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <p className="text-sm font-medium">Start Date & Time</p>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                "w-full justify-start text-left font-normal",
                                !startDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {startDate ? format(startDate, "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={startDate} onSelect={setStartDate} initialFocus />
                        </PopoverContent>
                    </Popover>
                    <Select value={startTime} onValueChange={setStartTime}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {timeOptions.map(time => <SelectItem key={`start-${time}`} value={time}>{time}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <p className="text-sm font-medium">End Date & Time</p>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                "w-full justify-start text-left font-normal",
                                !endDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {endDate ? format(endDate, "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={endDate} onSelect={setEndDate} initialFocus />
                        </PopoverContent>
                    </Popover>
                    <Select value={endTime} onValueChange={setEndTime}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {timeOptions.map(time => <SelectItem key={`end-${time}`} value={time}>{time}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleBook} disabled={!patient}>
            Confirm Booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function HospitalPublicPage() {
    const { user: currentUser, userData: currentUserData } = useAuth();
    const { toast } = useToast();
    const router = useRouter();
    const params = useParams();
    const [hospital, setHospital] = useState<UserProfile | null>(null);
    const [sections, setSections] = useState<Section[]>([]);
    const [loading, setLoading] = useState(true);
    const [bookingBed, setBookingBed] = useState<{ sectionId: string; bed: BedType } | null>(null);

    const hospitalId = params.hospitalId as string;

    useEffect(() => {
        if (!hospitalId) return;
        setLoading(true);

        // Fetch hospital profile
        const hospitalDocRef = doc(db, 'users', hospitalId);
        const unsubProfile = onSnapshot(hospitalDocRef, (docSnap) => {
            if (docSnap.exists()) {
                setHospital({ ...docSnap.data(), uid: docSnap.id } as UserProfile);
            } else {
                toast({ variant: 'destructive', title: 'Error', description: 'Hospital not found.' });
                setHospital(null);
            }
        }, (error) => {
            if (error.code === 'permission-denied') {
                const permissionError = new FirestorePermissionError({
                    path: hospitalDocRef.path,
                    operation: 'get',
                });
                errorEmitter.emit('permission-error', permissionError);
            }
            toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch hospital data.' });
            setHospital(null);
        });

        // Fetch sections and beds
        const sectionsCollection = collection(db, 'users', hospitalId, 'sections');
        const sectionsQuery = query(sectionsCollection);
        const unsubSections = onSnapshot(sectionsQuery, async (sectionsSnapshot) => {
            const sectionsDataPromises = sectionsSnapshot.docs.map(async (sectionDoc) => {
                const sectionData = sectionDoc.data() as HospitalSection;
                const bedsCollection = collection(db, 'users', hospitalId, 'sections', sectionDoc.id, 'beds');
                const bedsSnapshot = await getDocs(bedsCollection);
                const beds = bedsSnapshot.docs.map(bedDoc => {
                    const bedData = bedDoc.data();
                    return {
                        id: bedDoc.id,
                        ...bedData,
                        bookingStartDate: bedData.bookingStartDate?.toDate ? bedData.bookingStartDate.toDate().toISOString() : bedData.bookingStartDate,
                        bookingEndDate: bedData.bookingEndDate?.toDate ? bedData.bookingEndDate.toDate().toISOString() : bedData.bookingEndDate,
                    } as BedType;
                }).sort((a, b) => {
                    const aNum = parseInt((a.bedNumber || '0').replace(/[^0-9]/g, ''), 10);
                    const bNum = parseInt((b.bedNumber || '0').replace(/[^0-9]/g, ''), 10);
                    return aNum - bNum;
                });
                return { id: sectionDoc.id, ...sectionData, beds };
            });

            const resolvedSections = await Promise.all(sectionsDataPromises);
            setSections(resolvedSections);
            setLoading(false);
        }, (error) => {
             if (error.code === 'permission-denied') {
                const permissionError = new FirestorePermissionError({
                    path: sectionsCollection.path,
                    operation: 'list',
                });
                errorEmitter.emit('permission-error', permissionError);
            }
            toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch hospital section data.' });
            setLoading(false);
        });

        return () => {
            unsubProfile();
            unsubSections();
        };
    }, [hospitalId, toast]);
    
    const handleBedClick = (sectionId: string, bed: BedType) => {
        if (bed.status === 'available') {
            setBookingBed({ sectionId, bed });
        } else {
            toast({
                variant: 'default',
                title: 'Bed Not Available',
                description: `This bed is currently ${bed.status}.`,
            });
        }
    };
    
    const handleBookBed = async (startDate: Date, endDate: Date) => {
        if (!currentUserData || !bookingBed) return;

        const { sectionId, bed } = bookingBed;
        const bedDocRef = doc(db, 'users', hospitalId, 'sections', sectionId, 'beds', bed.id);
        const sectionDocRef = doc(db, 'users', hospitalId, 'sections', sectionId);
        
        const updateData = {
          status: 'booked' as const,
          patientName: currentUserData.displayName,
          patientEmail: currentUserData.email,
          patientUid: currentUserData.uid,
          bookingStartDate: Timestamp.fromDate(startDate),
          bookingEndDate: Timestamp.fromDate(endDate),
        };
        
        try {
            await runTransaction(db, async (transaction) => {
                const sectionDoc = await transaction.get(sectionDocRef);
                if (!sectionDoc.exists()) throw "Section does not exist!";
                const bedDoc = await transaction.get(bedDocRef);
                if (!bedDoc.exists() || bedDoc.data().status !== 'available') throw "Bed is no longer available.";

                let availableBeds = sectionDoc.data().availableBeds - 1;
                
                transaction.update(bedDocRef, updateData);
                transaction.update(sectionDocRef, { availableBeds: Math.max(0, availableBeds) });
            });

            toast({ title: 'Success', description: `Bed ${bed.bedNumber} booked successfully.` });
            router.push('/dashboard/user/my-bookings');
        } catch (error: any) {
             if (error.code === 'permission-denied') {
                const permissionError = new FirestorePermissionError({
                    path: bedDocRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                });
                errorEmitter.emit('permission-error', permissionError);
             } else {
                toast({ variant: 'destructive', title: 'Booking Failed', description: error.message || 'Could not complete the booking.' });
             }
        } finally {
            setBookingBed(null);
        }
    };

    const getInitials = (name: string | null | undefined) => {
        if (!name) return 'H';
        return name.split(' ').map((n) => n[0]).join('').toUpperCase();
    };

    return (
        <>
            <BookingDialog 
                isOpen={!!bookingBed}
                onClose={() => setBookingBed(null)}
                onBook={handleBookBed}
                bed={bookingBed?.bed ?? null}
                patient={currentUserData as UserProfile}
            />
            <div className="p-4 md:p-8 pt-6 space-y-6">
                {loading ? (
                    <Card><CardContent className="p-6"><Skeleton className="h-24 w-full" /></CardContent></Card>
                ) : hospital ? (
                    <Card>
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-4">
                                    <Avatar className="h-16 w-16">
                                        <AvatarImage src={hospital.photoURL || ''} alt={hospital.displayName || 'Hospital'} />
                                        <AvatarFallback>{getInitials(hospital.displayName)}</AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <CardTitle className="text-3xl">{hospital.displayName}</CardTitle>
                                        <CardDescription>{hospital.address?.city}, {hospital.address?.state}</CardDescription>
                                    </div>
                                </div>
                                <Button variant="outline" onClick={() => router.back()}>
                                    <ArrowLeft className="mr-2 h-4 w-4" /> Go Back
                                </Button>
                            </div>
                        </CardHeader>
                    </Card>
                ) : (
                    <Card>
                        <CardContent className="p-10 text-center">
                            <p className="text-muted-foreground">Hospital data could not be loaded.</p>
                        </CardContent>
                    </Card>
                )}

                <div className="flex justify-end items-center gap-4">
                    {Object.entries(bedStatusConfig).map(([status, config]) => (
                        <Badge key={status} variant="outline" className={cn("text-sm", config.textColor)}>
                            <config.icon className="mr-2 h-4 w-4" />
                            {config.label}
                        </Badge>
                    ))}
                </div>

                {loading ? (
                    <div className="space-y-6">
                        {Array.from({length: 2}).map((_, i) => (
                            <Card key={i}>
                                <CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader>
                                <CardContent><Skeleton className="h-24 w-full" /></CardContent>
                            </Card>
                        ))}
                    </div>
                ) : sections.length > 0 ? (
                    <div className="space-y-6">
                        {sections.map(section => (
                            <Card key={section.id}>
                                <CardHeader>
                                    <CardTitle className="flex justify-between items-center">
                                        <span>{section.name}</span>
                                        <Badge variant="secondary">{section.availableBeds} / {section.totalBeds} Available</Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <TooltipProvider>
                                        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-15 gap-3">
                                            {section.beds.map(bed => {
                                                const config = bedStatusConfig[bed.status];
                                                const Icon = config.icon;
                                                return (
                                                    <Tooltip key={bed.id} delayDuration={100}>
                                                        <TooltipTrigger asChild>
                                                            <button
                                                                onClick={() => handleBedClick(section.id, bed)}
                                                                disabled={bed.status !== 'available'}
                                                                className={cn(
                                                                    "flex flex-col items-center justify-center aspect-square rounded-md border-2 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100",
                                                                    config.color,
                                                                    config.textColor,
                                                                )}
                                                            >
                                                                <Icon className="h-5 w-5 md:h-6 md:w-6" />
                                                                <span className="text-xs font-mono">{bed.bedNumber}</span>
                                                            </button>
                                                        </TooltipTrigger>
                                                        <TooltipContent className="text-sm">
                                                            <p className="font-semibold">{bed.bedNumber} - {config.label}</p>
                                                            {bed.status === 'booked' && <p className="text-xs">This bed is currently occupied.</p>}
                                                            {bed.status === 'cleaning' && <p className="text-xs">This bed is being cleaned.</p>}
                                                            {bed.status === 'available' && <p className="text-xs">Click to book this bed.</p>}
                                                        </TooltipContent>
                                                    </Tooltip>
                                                )
                                            })}
                                        </div>
                                    </TooltipProvider>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="col-span-full">
                        <CardContent className="p-10 text-center">
                            <p className="text-muted-foreground">This hospital has not set up any sections or beds yet.</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </>
    );
}

