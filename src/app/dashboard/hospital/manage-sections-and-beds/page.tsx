
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Trash2, Pencil, GripVertical } from 'lucide-react';
import predefinedSections from '@/lib/hospital-sections.json';
import { Skeleton } from '@/components/ui/skeleton';

const sectionSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Section name is required'),
  totalBeds: z.coerce.number().min(1, 'Total beds must be at least 1'),
});

type SectionFormValues = z.infer<typeof sectionSchema>;

interface HospitalSection extends SectionFormValues {
  id: string;
  availableBeds: number;
}

// Helper to generate a short code for the section name
const generateSectionCode = (name: string) => {
  if (!name) return 'SEC';
  const words = name.split(/\s+/);
  if (words.length > 1) {
    return words.map(word => word[0]).join('').toUpperCase().slice(0, 3);
  }
  return name.slice(0, 3).toUpperCase();
};

export default function ManageSectionsAndBedsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sections, setSections] = useState<HospitalSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<HospitalSection | null>(null);
  const [customSectionName, setCustomSectionName] = useState('');
  const [selectedPredefined, setSelectedPredefined] = useState('');

  const form = useForm<SectionFormValues>({
    resolver: zodResolver(sectionSchema),
    defaultValues: {
      name: '',
      totalBeds: 1,
    },
  });

  const editForm = useForm<SectionFormValues>({
    resolver: zodResolver(sectionSchema),
    defaultValues: {
      name: '',
      totalBeds: 1,
    },
  });

  const fetchSections = useCallback(() => {
    if (!user) return;
    setLoading(true);
    const sectionsCollection = collection(db, 'users', user.uid, 'sections');
    const unsubscribe = onSnapshot(sectionsCollection, (snapshot) => {
      const sectionsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as HospitalSection));
      setSections(sectionsList);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching sections: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch sections.' });
      setLoading(false);
    });
    return unsubscribe;
  }, [user, toast]);

  useEffect(() => {
    const unsubscribe = fetchSections();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [fetchSections]);

  const handlePredefinedChange = (value: string) => {
    setSelectedPredefined(value);
    if (value !== 'custom') {
      form.setValue('name', value);
      setCustomSectionName('');
    } else {
      form.setValue('name', '');
    }
  };

  const handleAddSubmit = async (data: SectionFormValues) => {
    if (!user) return;
    setIsSubmitting(true);
    const finalData = { ...data, name: customSectionName || data.name };
    if (!finalData.name) {
        toast({ variant: 'destructive', title: 'Error', description: 'Section name cannot be empty.' });
        setIsSubmitting(false);
        return;
    }
    
    try {
      const sectionsCollection = collection(db, 'users', user.uid, 'sections');
      const sectionDocRef = await addDoc(sectionsCollection, {
        ...finalData,
        availableBeds: finalData.totalBeds,
      });

      // Batch write beds
      const batch = writeBatch(db);
      const bedsCollection = collection(db, 'users', user.uid, 'sections', sectionDocRef.id, 'beds');
      const sectionCode = generateSectionCode(finalData.name);
      for (let i = 1; i <= finalData.totalBeds; i++) {
        const bedDoc = doc(bedsCollection);
        const bedNumber = `${sectionCode}${(i).toString().padStart(2, '0')}`;
        batch.set(bedDoc, { bedNumber, status: 'available' });
      }
      await batch.commit();

      toast({ title: 'Success', description: 'Section and beds added successfully.' });
      form.reset({ name: '', totalBeds: 1 });
      setCustomSectionName('');
      setSelectedPredefined('');
      setIsAddDialogOpen(false);
    } catch (error) {
      console.error("Error adding section: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to add section.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (data: SectionFormValues) => {
    if (!user || !selectedSection) return;
    setIsSubmitting(true);

    try {
      const batch = writeBatch(db);
      const sectionDocRef = doc(db, 'users', user.uid, 'sections', selectedSection.id);
      const bedsCollectionRef = collection(db, 'users', user.uid, 'sections', selectedSection.id, 'beds');

      const oldTotalBeds = selectedSection.totalBeds ?? 0;
      const newTotalBeds = data.totalBeds;

      let newAvailableBeds = selectedSection.availableBeds;

      if (newTotalBeds > oldTotalBeds) {
        // Add new beds
        const sectionCode = generateSectionCode(selectedSection.name);
        for (let i = oldTotalBeds + 1; i <= newTotalBeds; i++) {
          const bedDoc = doc(bedsCollectionRef);
          const bedNumber = `${sectionCode}${i.toString().padStart(2, '0')}`;
          batch.set(bedDoc, { bedNumber, status: 'available' });
        }
        newAvailableBeds += (newTotalBeds - oldTotalBeds);
      } else if (newTotalBeds < oldTotalBeds) {
        // Delete extra beds, preferring to delete available ones first
        const bedsSnapshot = await getDocs(query(bedsCollectionRef));
        const beds = bedsSnapshot.docs.map(d => ({id: d.id, ...d.data()}));
        
        // Smart deletion: find beds with the highest numbers that are available
        const allBedNumbers = Array.from({length: oldTotalBeds}, (_, i) => i + 1);
        const existingBedNumbers = beds.map(b => parseInt(b.bedNumber.replace(/[^0-9]/g, ''), 10));
        const highestExistingBedNumber = Math.max(0, ...existingBedNumbers);

        // Sort beds to delete: available beds with highest numbers first
        const bedsToDelete = beds.filter(bed => {
            const bedNum = parseInt(bed.bedNumber.replace(/[^0-9]/g, ''), 10);
            return bedNum > newTotalBeds;
        })
        .sort((a, b) => {
            const aNum = parseInt(a.bedNumber.replace(/[^0-9]/g, ''), 10);
            const bNum = parseInt(b.bedNumber.replace(/[^0-9]/g, ''), 10);
            if (a.status === 'available' && b.status !== 'available') return -1;
            if (a.status !== 'available' && b.status === 'available') return 1;
            return bNum - aNum; // Higher numbers first
        })
        .slice(0, oldTotalBeds - newTotalBeds);

        let availableBedsDeleted = 0;
        bedsToDelete.forEach(bed => {
          if (bed.status === 'available') {
            availableBedsDeleted++;
          }
          batch.delete(doc(bedsCollectionRef, bed.id));
        });
        newAvailableBeds -= availableBedsDeleted;
      }
      
      batch.update(sectionDocRef, { 
        totalBeds: newTotalBeds,
        availableBeds: newAvailableBeds
      });

      await batch.commit();
      
      toast({ title: 'Success', description: 'Section updated successfully.' });
      setIsEditDialogOpen(false);
      setSelectedSection(null);
    } catch (error) {
      console.error("Error updating section: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to update section.' });
    } finally {
      setIsSubmitting(false);
    }
};

  const handleDelete = async () => {
    if (!user || !selectedSection) return;
    setIsSubmitting(true);
    try {
      // First, delete all beds in the subcollection
      const bedsQuery = query(collection(db, 'users', user.uid, 'sections', selectedSection.id, 'beds'));
      const bedsSnapshot = await getDocs(bedsQuery);
      const batch = writeBatch(db);
      bedsSnapshot.docs.forEach(bedDoc => {
        batch.delete(bedDoc.ref);
      });
      
      // Then, delete the section document itself
      const sectionDoc = doc(db, 'users', user.uid, 'sections', selectedSection.id);
      batch.delete(sectionDoc);

      await batch.commit();
      
      toast({ title: 'Success', description: 'Section and all its beds deleted successfully.' });
      setIsDeleteDialogOpen(false);
      setSelectedSection(null);
    } catch (error) {
      console.error("Error deleting section: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete section.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditDialog = (section: HospitalSection) => {
    setSelectedSection(section);
    editForm.reset({ name: section.name, totalBeds: section.totalBeds });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (section: HospitalSection) => {
    setSelectedSection(section);
    setIsDeleteDialogOpen(true);
  };
  
  return (
    <div className="p-4 md:p-8 pt-6">
      <Card>
        <CardHeader className="flex flex-row justify-between items-start">
          <div>
            <CardTitle>Manage Sections and Beds</CardTitle>
            <CardDescription>
              Add, edit, or remove hospital sections and manage the beds within them.
            </CardDescription>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" /> Add Section
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add New Section</DialogTitle>
                <DialogDescription>
                  Choose a predefined section or create a custom one.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleAddSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Section Type</FormLabel>
                        <Select onValueChange={handlePredefinedChange} value={selectedPredefined}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a department" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {predefinedSections.departments.map(dept => (
                              <SelectItem key={dept.name} value={dept.name}>{dept.name}</SelectItem>
                            ))}
                            <SelectItem value="custom">Custom...</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {selectedPredefined === 'custom' && (
                     <FormItem>
                        <FormLabel>Custom Section Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Advanced Radiology" value={customSectionName} onChange={(e) => setCustomSectionName(e.target.value)} />
                        </FormControl>
                      </FormItem>
                  )}

                  <FormField
                    control={form.control}
                    name="totalBeds"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Total Beds</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="e.g., 20" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="ghost">Cancel</Button>
                    </DialogClose>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Add Section
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Section Name</TableHead>
                <TableHead className="text-center">Total Beds</TableHead>
                <TableHead className="text-center">Available Beds</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : sections.length > 0 ? (
                sections.map(section => (
                  <TableRow key={section.id}>
                    <TableCell className="font-medium">{section.name}</TableCell>
                    <TableCell className="text-center">{section.totalBeds}</TableCell>
                    <TableCell className="text-center">{section.availableBeds}</TableCell>
                    <TableCell className="text-right space-x-2">
                       <Button variant="ghost" size="icon" onClick={() => openEditDialog(section)}>
                        <Pencil className="h-4 w-4" />
                       </Button>
                       <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(section)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                       </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    No sections added yet. Click "Add Section" to get started.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Section</DialogTitle>
             <DialogDescription>
              Update the bed count for "{selectedSection?.name}". Name cannot be changed.
            </DialogDescription>
          </DialogHeader>
           <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-4 pt-4">
              <FormField
                control={editForm.control}
                name="totalBeds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Beds</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
                <Button type="submit" disabled={isSubmitting}>
                   {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the 
              <span className="font-semibold"> {selectedSection?.name} </span> 
              section and all associated data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
               {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

    