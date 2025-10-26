
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, doc, runTransaction, query, where, getDocs, writeBatch, Timestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Bed, BedDouble, BedSingle, Loader2, Search, Calendar as CalendarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { UserProfile, Bed as BedType, HospitalSection } from '@/types/user';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, addHours, startOfHour } from 'date-fns';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"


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

function BedStatusDialog({
    isOpen,
    onClose,
    onStatusChange,
    bedInfo,
}: {
    isOpen: boolean;
    onClose: () => void;
    onStatusChange: (newStatus: BedType['status']) => void;
    bedInfo: { sectionId: string; bed: BedType } | null;
}) {
    if (!bedInfo) return null;

    const { bed } = bedInfo;
    const config = bedStatusConfig[bed.status];

    const handleAction = () => {
        if (bed.status === 'booked') {
            onStatusChange('cleaning');
        } else if (bed.status === 'cleaning') {
            onStatusChange('available');
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center">
                        <config.icon className="mr-2 h-5 w-5" />
                        Bed Details: {bed.bedNumber}
                    </DialogTitle>
                     <DialogDescription>
                        Current status: <span className={cn("font-semibold", config.textColor)}>{config.label}</span>
                    </DialogDescription>
                </DialogHeader>

                {bed.status === 'booked' && (
                    <div className="py-4 text-sm space-y-2">
                        <h4 className="font-semibold text-foreground">Booking Information</h4>
                        <div className="p-4 bg-muted rounded-lg space-y-1">
                            <p><strong>Patient:</strong> {bed.patientName || 'N/A'}</p>
                            <p><strong>Email:</strong> {bed.patientEmail || 'N/A'}</p>
                            <p><strong>From:</strong> {formatBookingDate(bed.bookingStartDate)}</p>
                            <p><strong>To:</strong> {formatBookingDate(bed.bookingEndDate)}</p>
                        </div>
                    </div>
                )}
                
                {bed.status === 'cleaning' && (
                     <div className="py-4 text-sm space-y-2 text-center">
                        <p className="text-muted-foreground">This bed is currently undergoing cleaning and sanitization.</p>
                     </div>
                )}

                <DialogFooter>
                    <Button variant="ghost" onClick={onClose}>Close</Button>
                    {(bed.status === 'booked' || bed.status === 'cleaning') && (
                         <Button onClick={handleAction}>
                            {bed.status === 'booked' ? 'End Booking & Start Cleaning' : 'Mark as Available'}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function BookingDialog({
  isOpen,
  onClose,
  onBook,
  bed,
}: {
  isOpen: boolean;
  onClose: () => void;
  onBook: (user: UserProfile, startDate: Date, endDate: Date) => void;
  bed: BedType | null;
}) {
  const [email, setEmail] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<UserProfile | null>(null);
  const [notFound, setNotFound] = useState(false);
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
    } else {
      // Reset state when dialog closes
      setEmail('');
      setSearchResult(null);
      setNotFound(false);
      setStartDate(undefined);
      setStartTime('00:00');
      setEndDate(undefined);
      setEndTime('00:00');
    }
  }, [isOpen]);

  const handleSearch = async () => {
    if (!email) return;
    setIsSearching(true);
    setNotFound(false);
    setSearchResult(null);
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('email', '==', email));
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        setNotFound(true);
      } else {
        const userData = querySnapshot.docs[0].data() as UserProfile;
        setSearchResult({ ...userData, uid: querySnapshot.docs[0].id });
      }
    } catch (error) {
      console.error('Error searching for user:', error);
      toast({
        variant: 'destructive',
        title: 'Search Error',
        description: 'Could not perform user search.',
      });
    } finally {
      setIsSearching(false);
    }
  };
  
  const handleBook = () => {
    if (!searchResult) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please search and select a patient.'});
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
    onBook(searchResult, finalStartDate, finalEndDate);
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Book Bed: {bed?.bedNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
                <Input
                    placeholder="Search patient by email..."
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                <Button onClick={handleSearch} disabled={isSearching} size="icon">
                    {isSearching ? <Loader2 className="animate-spin" /> : <Search />}
                </Button>
            </div>
            {notFound && <p className="text-sm text-center text-muted-foreground">No user found with that email.</p>}
            {searchResult && (
                <Card>
                    <CardContent className="pt-6 text-sm">
                        <p><strong>Name:</strong> {searchResult.displayName}</p>
                        <p><strong>Email:</strong> {searchResult.email}</p>
                    </CardContent>
                </Card>
            )}
            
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
                        <SelectTrigger><SelectValue /></SelectValue>
                        <SelectContent>
                            {timeOptions.map(time => <SelectItem key={`end-${time}`} value={time}>{time}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>

        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleBook} disabled={!searchResult}>
            Book Bed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


export default function HospitalDashboardPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [sections, setSections] = useState<Section[]>([]);
    const [loading, setLoading] = useState(true);
    const [bookingBed, setBookingBed] = useState<{ sectionId: string; bed: BedType } | null>(null);
    const [statusBed, setStatusBed] = useState<{ sectionId: string; bed: BedType } | null>(null);

    const checkAndReleaseBeds = useCallback((currentSections: Section[]) => {
        if (!user || currentSections.length === 0) return;
        const now = new Date();
        const batch = writeBatch(db);
        let releasedCount = 0;
        
        currentSections.forEach(section => {
            section.beds.forEach(bed => {
                if (bed.status === 'booked' && bed.bookingEndDate) {
                    try {
                        const endDate = new Date(bed.bookingEndDate);
                        if (now > endDate) {
                            const bedDocRef = doc(db, 'users', user.uid, 'sections', section.id, 'beds', bed.id);
                            batch.update(bedDocRef, {
                                status: 'cleaning',
                                patientName: null,
                                patientEmail: null,
                                patientUid: null,
                                bookingStartDate: null,
                                bookingEndDate: null,
                            });
                            releasedCount++;
                        }
                    } catch (e) {
                        console.error("Invalid booking end date for bed:", bed.bedNumber, bed.bookingEndDate);
                    }
                }
            });
        });

        if (releasedCount > 0) {
            batch.commit().then(() => {
                toast({
                    title: "Beds Released",
                    description: `${releasedCount} bed(s) have finished their booking period and are now cleaning.`,
                });
            }).catch(error => {
                console.error("Error auto-releasing beds:", error);
            });
        }
    }, [user, toast]);
    
    useEffect(() => {
        if (!user) {
            setLoading(false);
            return;
        }
        setLoading(true);

        const sectionsCollection = collection(db, 'users', user.uid, 'sections');
        const sectionsQuery = query(sectionsCollection);

        const unsubscribe = onSnapshot(sectionsQuery, async (sectionsSnapshot) => {
            const sectionsDataPromises = sectionsSnapshot.docs.map(async (sectionDoc) => {
                const sectionData = sectionDoc.data() as HospitalSection;
                const bedsCollection = collection(db, 'users', user.uid, 'sections', sectionDoc.id, 'beds');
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
                    const aNum = parseInt(a.bedNumber.replace(/[^0-9]/g, ''), 10);
                    const bNum = parseInt(b.bedNumber.replace(/[^0-9]/g, ''), 10);
                    return aNum - bNum;
                });
                return { id: sectionDoc.id, ...sectionData, beds };
            });

            const resolvedSections = await Promise.all(sectionsDataPromises);
            setSections(resolvedSections);
            setLoading(false);
            checkAndReleaseBeds(resolvedSections);
        }, (error) => {
            console.error("Error fetching sections: ", error);
            toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch hospital data.' });
            setLoading(false);
        });

        const interval = setInterval(() => {
            // We need to use the functional form of setSections to get the latest state
            setSections(currentSections => {
                checkAndReleaseBeds(currentSections);
                // Return the same state to avoid re-render if not needed, though onSnapshot will likely do it anyway
                return currentSections;
            });
        }, 60000); // Check every minute

        return () => {
            unsubscribe();
            clearInterval(interval);
        };
    }, [user, toast, checkAndReleaseBeds]);
    

    const handleBedClick = (sectionId: string, bed: BedType) => {
        if (bed.status === 'available') {
            setBookingBed({ sectionId, bed });
        } else {
            setStatusBed({ sectionId, bed });
        }
    };
    
    const handleStatusChangeFromDialog = async (newStatus: BedType['status']) => {
        if (!user || !statusBed) return;

        const { sectionId, bed } = statusBed;
        const bedDocRef = doc(db, 'users', user.uid, 'sections', sectionId, 'beds', bed.id);
        const sectionDocRef = doc(db, 'users', user.uid, 'sections', sectionId);

        try {
            await runTransaction(db, async (transaction) => {
                const sectionDoc = await transaction.get(sectionDocRef);
                if (!sectionDoc.exists()) throw "Section does not exist!";

                const currentSectionData = sectionDoc.data() as HospitalSection;
                let availableBeds = currentSectionData.availableBeds;
                
                const updateData: Partial<BedType> & { [key: string]: any } = { status: newStatus };

                if (newStatus === 'available') {
                    availableBeds = Math.min(currentSectionData.totalBeds, availableBeds + 1);
                    updateData.patientName = null;
                    updateData.patientEmail = null;
                    updateData.patientUid = null;
                    updateData.bookingStartDate = null;
                    updateData.bookingEndDate = null;
                } else if (newStatus === 'cleaning') {
                    // When a bed moves from 'booked' to 'cleaning', the number of available beds does not change.
                    updateData.patientName = null;
                    updateData.patientEmail = null;
                    updateData.patientUid = null;
                    updateData.bookingStartDate = null;
                    updateData.bookingEndDate = null;
                }

                transaction.update(bedDocRef, updateData);
                if (availableBeds !== currentSectionData.availableBeds) {
                    transaction.update(sectionDocRef, { availableBeds });
                }
            });
            toast({ title: 'Success', description: `Bed ${bed.bedNumber} is now ${newStatus}.` });
        } catch (error) {
            console.error("Error updating bed status:", error);
            toast({ variant: 'destructive', title: 'Error', description: 'Failed to update bed status.' });
        } finally {
            setStatusBed(null);
        }
    };
    
    const handleBookBed = async (patient: UserProfile, startDate: Date, endDate: Date) => {
        if (!user || !bookingBed) return;

        const { sectionId, bed } = bookingBed;
        const bedDocRef = doc(db, 'users', user.uid, 'sections', sectionId, 'beds', bed.id);
        const sectionDocRef = doc(db, 'users', user.uid, 'sections', sectionId);
        
        try {
            await runTransaction(db, async (transaction) => {
                const sectionDoc = await transaction.get(sectionDocRef);
                if (!sectionDoc.exists()) throw "Section does not exist!";
                const bedDoc = await transaction.get(bedDocRef);
                if (!bedDoc.exists() || bedDoc.data().status !== 'available') throw "Bed is no longer available.";

                let availableBeds = sectionDoc.data().availableBeds - 1;
                
                transaction.update(bedDocRef, { 
                    status: 'booked',
                    patientName: patient.displayName,
                    patientEmail: patient.email,
                    patientUid: patient.uid,
                    bookingStartDate: Timestamp.fromDate(startDate),
                    bookingEndDate: Timestamp.fromDate(endDate),
                });
                transaction.update(sectionDocRef, { availableBeds: Math.max(0, availableBeds) });
            });

            toast({ title: 'Success', description: `Bed ${bed.bedNumber} booked for ${patient.displayName}.` });
        } catch (error: any) {
            console.error("Error booking bed:", error);
            toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to book bed.' });
        } finally {
            setBookingBed(null);
        }
    };
    

  return (
    <>
      <BookingDialog 
        isOpen={!!bookingBed}
        onClose={() => setBookingBed(null)}
        onBook={handleBookBed}
        bed={bookingBed?.bed ?? null}
      />
      <BedStatusDialog
        isOpen={!!statusBed}
        onClose={() => setStatusBed(null)}
        onStatusChange={handleStatusChangeFromDialog}
        bedInfo={statusBed}
      />
      <div className="p-4 md:p-8 pt-6 space-y-6">
        <div className="flex justify-between items-center">
            <div>
                <h1 className="text-3xl font-bold">Bed Management Dashboard</h1>
                <p className="text-muted-foreground">Live overview of all hospital sections and bed statuses.</p>
            </div>
             <div className="flex items-center gap-4">
                {Object.entries(bedStatusConfig).map(([status, config]) => (
                    <Badge key={status} variant="outline" className={cn("text-sm", config.textColor)}>
                        <config.icon className="mr-2 h-4 w-4" />
                        {config.label}
                    </Badge>
                ))}
            </div>
        </div>

        {loading ? (
             <div className="space-y-6">
                {Array.from({length: 2}).map((_, i) => (
                    <Card key={i}>
                        <CardHeader>
                          <Skeleton className="h-6 w-3/4" />
                          <Skeleton className="h-4 w-1/2" />
                        </CardHeader>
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
                                                        className={cn(
                                                            "flex flex-col items-center justify-center aspect-square rounded-md border-2 transition-transform hover:scale-105",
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
                                                    {bed.status === 'booked' && (
                                                      <div className="text-xs space-y-1 mt-2 border-t pt-2">
                                                          <p><strong>Patient:</strong> {bed.patientName || 'N/A'}</p>
                                                          <p><strong>Email:</strong> {bed.patientEmail || 'N/A'}</p>
                                                          <p><strong>From:</strong> {formatBookingDate(bed.bookingStartDate)}</p>
                                                          <p><strong>To:</strong> {formatBookingDate(bed.bookingEndDate)}</p>
                                                      </div>
                                                    )}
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
                    <p className="text-muted-foreground">No sections created yet.</p>
                    <p className="text-muted-foreground">Go to "Manage Section and Beds" to add your first section.</p>
                </CardContent>
            </Card>
        )}
    </div>
    </>
  );
}


    