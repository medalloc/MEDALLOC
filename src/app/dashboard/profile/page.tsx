
'use client';

import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import indianStates from '@/lib/indian-states.json';
import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';
import { Label } from '@/components/ui/label';
import { useRouter } from 'next/navigation';

const profileFormSchema = z.object({
  displayName: z.string().min(2, { message: "Name must be at least 2 characters." }),
  alternativeEmail: z.string().email({ message: "Invalid email address." }).or(z.literal('')),
  mobileNumbers: z.array(z.string().min(10, { message: "Mobile number must be at least 10 digits." })).optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    district: z.string().optional(),
    zip: z.string().optional(),
  }).optional(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function ProfilePage() {
  const { user, userData } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [districts, setDistricts] = useState<string[]>([]);
  const router = useRouter();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: userData?.displayName || user?.displayName || '',
      alternativeEmail: userData?.alternativeEmail || '',
      mobileNumbers: userData?.mobileNumbers || [''],
      address: userData?.address || { street: '', city: '', state: '', district: '', zip: '' },
    },
  });

  useEffect(() => {
    if (userData) {
      form.reset({
        displayName: userData.displayName || user?.displayName || '',
        alternativeEmail: userData.alternativeEmail || '',
        mobileNumbers: userData.mobileNumbers && userData.mobileNumbers.length > 0 ? userData.mobileNumbers : [''],
        address: userData.address || { street: '', city: '', state: '', district: '', zip: '' },
      });
      const selectedState = indianStates.states.find(s => s.state === (userData.address?.state || ''));
      setDistricts(selectedState?.districts || []);
    }
  }, [userData, user, form]);

  const selectedState = form.watch('address.state');

  useEffect(() => {
      if (selectedState) {
          const stateData = indianStates.states.find(s => s.state === selectedState);
          setDistricts(stateData?.districts || []);
      } else {
          setDistricts([]);
      }
  }, [selectedState]);


  const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase();
  };
  
  const handleBackToDashboard = () => {
    if (userData?.role) {
      router.push(`/dashboard/${userData.role}`);
    } else {
      router.push('/dashboard');
    }
  };

  const onSubmit = async (data: ProfileFormValues) => {
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    try {
      const updateData = {
        displayName: data.displayName,
        alternativeEmail: data.alternativeEmail,
        mobileNumbers: data.mobileNumbers?.filter(m => m), // Remove empty strings
        address: data.address,
      };

      await setDoc(userDocRef, updateData, { merge: true })
        .catch(error => {
          const permissionError = new FirestorePermissionError({
            path: userDocRef.path,
            operation: 'update',
            requestResourceData: updateData,
          });
          errorEmitter.emit('permission-error', permissionError);
        });

      toast({
        title: 'Profile Updated',
        description: 'Your profile has been successfully updated.',
      });
      setIsEditing(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update profile.',
      });
    }
  };

  if (!user) {
    return null;
  }
  
  const { fields, append, remove } = useForm({
    control: form.control,
    name: "mobileNumbers"
  });


  return (
    <div className="max-w-4xl mx-auto">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>User Profile</CardTitle>
                  <CardDescription>
                    {isEditing ? 'Update your personal details.' : 'This is your personal profile page.'}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={handleBackToDashboard}>
                      <ArrowLeft className="mr-2 h-4 w-4" />
                      Back to Dashboard
                    </Button>
                    {!isEditing && (
                      <Button variant="outline" onClick={() => setIsEditing(true)}>Edit Profile</Button>
                    )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center space-x-4">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={user.photoURL || ''} alt={user.displayName || 'User'} />
                  <AvatarFallback>{getInitials(user.displayName)}</AvatarFallback>
                </Avatar>
                <div className="space-y-1">
                    {isEditing ? (
                        <FormField
                            control={form.control}
                            name="displayName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Your Name" {...field} className="text-2xl font-bold p-2 h-auto" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    ) : (
                       <h2 className="text-2xl font-bold">{userData?.displayName || user.displayName}</h2>
                    )}
                  <p className="text-muted-foreground">{user.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                     <div className="space-y-2">
                        <Label>Role</Label>
                        <Input value={userData?.role?.charAt(0).toUpperCase() + userData?.role?.slice(1) || 'N/A'} disabled className="capitalize"/>
                    </div>
                    <FormField
                      control={form.control}
                      name="alternativeEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Alternative Email</FormLabel>
                          <FormControl>
                            <Input placeholder="alternative@example.com" {...field} disabled={!isEditing} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                </div>
                 <div className="space-y-4">
                  <FormLabel>Mobile Numbers</FormLabel>
                  {form.getValues('mobileNumbers')?.map((mobileNumber, index) => (
                    <FormField
                      key={index}
                      control={form.control}
                      name={`mobileNumbers.${index}`}
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center gap-2">
                             <FormControl>
                              <Input placeholder="Enter mobile number" {...field} disabled={!isEditing} />
                            </FormControl>
                            {isEditing && (
                              <Button type="button" variant="ghost" size="icon" onClick={() => form.setValue('mobileNumbers', form.getValues('mobileNumbers')?.filter((_, i) => i !== index) )}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                  {isEditing && (
                     <Button type="button" variant="outline" size="sm" onClick={() => form.setValue('mobileNumbers', [...(form.getValues('mobileNumbers') || []), ''])}>
                       <Plus className="mr-2 h-4 w-4" /> Add Number
                    </Button>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Address</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border p-4">
                  <FormField
                    control={form.control}
                    name="address.street"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>Street Address</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Main St" {...field} disabled={!isEditing} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address.city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City</FormLabel>
                        <FormControl>
                          <Input placeholder="Anytown" {...field} disabled={!isEditing} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField
                    control={form.control}
                    name="address.zip"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ZIP / Postal Code</FormLabel>
                        <FormControl>
                          <Input placeholder="12345" {...field} disabled={!isEditing} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address.state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value} disabled={!isEditing}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {indianStates.states.map(state => (
                              <SelectItem key={state.state} value={state.state}>{state.state}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address.district"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>District</FormLabel>
                         <Select onValueChange={field.onChange} value={field.value} disabled={!isEditing || districts.length === 0}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a district" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {districts.map(district => (
                              <SelectItem key={district} value={district}>{district}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

            </CardContent>
            {isEditing && (
              <CardFooter className="justify-end gap-2">
                <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                   {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </CardFooter>
            )}
          </Card>
        </form>
      </Form>
    </div>
  );
}

    