
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, doc, updateDoc, runTransaction, getDocs, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bed, BedDouble, BedSingle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface Bed {
  id: string;
  bedNumber: string;
  status: 'available' | 'booked' | 'cleaning';
}

interface Section {
  id: string;
  name: string;
  totalBeds: number;
  availableBeds: number;
  beds: Bed[];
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

const nextStatus: Record<Bed['status'], Bed['status']> = {
  available: 'booked',
  booked: 'cleaning',
  cleaning: 'available',
};

export default function HospitalDashboardPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [sections, setSections] = useState<Section[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) {
            setLoading(false);
            return;
        }

        setLoading(true);
        const sectionsCollection = collection(db, 'users', user.uid, 'sections');
        const sectionsQuery = query(sectionsCollection);

        const unsubscribe = onSnapshot(sectionsQuery, (sectionsSnapshot) => {
            const promises = sectionsSnapshot.docs.map(async (sectionDoc) => {
                const sectionData = sectionDoc.data();
                const bedsCollection = collection(sectionDoc.ref, 'beds');
                const bedsQuery = query(bedsCollection);
                const bedsSnapshot = await getDocs(bedsQuery);
                const beds = bedsSnapshot.docs.map(bedDoc => ({
                    id: bedDoc.id,
                    ...bedDoc.data()
                } as Bed));
                
                return {
                    id: sectionDoc.id,
                    name: sectionData.name,
                    totalBeds: sectionData.totalBeds,
                    availableBeds: sectionData.availableBeds,
                    beds: beds.sort((a, b) => parseInt(a.bedNumber.split(' ')[1]) - parseInt(b.bedNumber.split(' ')[1])),
                };
            });

            Promise.all(promises).then(sectionsData => {
                setSections(sectionsData);
                setLoading(false);
            });
        }, (error) => {
            console.error("Error fetching sections: ", error);
            toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch sections.' });
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user, toast]);
    

    const handleBedStatusChange = async (sectionId: string, bedId: string, currentStatus: Bed['status']) => {
        if (!user) return;
        
        const newStatus = nextStatus[currentStatus];
        const bedDocRef = doc(db, 'users', user.uid, 'sections', sectionId, 'beds', bedId);
        const sectionDocRef = doc(db, 'users', user.uid, 'sections', sectionId);

        try {
            await runTransaction(db, async (transaction) => {
                const sectionDoc = await transaction.get(sectionDocRef);
                if (!sectionDoc.exists()) {
                    throw "Section does not exist!";
                }

                let availableBeds = sectionDoc.data().availableBeds;
                if (currentStatus === 'available' && newStatus !== 'available') {
                    availableBeds = Math.max(0, availableBeds - 1);
                } else if (currentStatus !== 'available' && newStatus === 'available') {
                    availableBeds = Math.min(sectionDoc.data().totalBeds, availableBeds + 1);
                }
                
                transaction.update(bedDocRef, { status: newStatus });
                transaction.update(sectionDocRef, { availableBeds: availableBeds });
            });
            
            // Optimistically update UI
             setSections(prevSections => prevSections.map(section => {
                if (section.id === sectionId) {
                    let availableBeds = section.availableBeds;
                    if (currentStatus === 'available' && newStatus !== 'available') {
                         availableBeds = Math.max(0, availableBeds - 1);
                    } else if (currentStatus !== 'available' && newStatus === 'available') {
                        availableBeds = Math.min(section.totalBeds, availableBeds + 1);
                    }
                    
                    return {
                        ...section,
                        availableBeds: availableBeds,
                        beds: section.beds.map(bed => {
                            if (bed.id === bedId) {
                                return { ...bed, status: newStatus };
                            }
                            return bed;
                        })
                    };
                }
                return section;
            }));

        } catch (error) {
            console.error("Error updating bed status: ", error);
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to update bed status.',
            });
        }
    };


  return (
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
             <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
                {Array.from({length: 3}).map((_, i) => (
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
            <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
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
                                <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-6 xl:grid-cols-10 gap-2">
                                    {section.beds.map(bed => {
                                        const config = bedStatusConfig[bed.status];
                                        const Icon = config.icon;
                                        return (
                                            <Tooltip key={bed.id} delayDuration={100}>
                                                <TooltipTrigger asChild>
                                                    <button
                                                        onClick={() => handleBedStatusChange(section.id, bed.id, bed.status)}
                                                        className={cn(
                                                            "flex flex-col items-center justify-center aspect-square rounded-md border-2 transition-transform hover:scale-105",
                                                            config.color,
                                                            config.textColor,
                                                        )}
                                                    >
                                                        <Icon className="h-5 w-5 md:h-6 md:w-6" />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p className="font-semibold">{bed.bedNumber} - {config.label}</p>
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
  );
}
