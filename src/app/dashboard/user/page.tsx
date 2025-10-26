
'use client';

import { useEffect, useState, useMemo } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Hospital, Search } from 'lucide-react';
import indianStates from '@/lib/indian-states.json';
import Link from 'next/link';
import type { UserProfile } from '@/types/user';

export default function FindHospitalsPage() {
  const [hospitals, setHospitals] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedDistrict, setSelectedDistrict] = useState('all');
  const [districts, setDistricts] = useState<string[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    const fetchHospitals = async () => {
      setLoading(true);
      try {
        const usersCollection = collection(db, 'users');
        const q = query(usersCollection, where('role', '==', 'hospital'));
        const querySnapshot = await getDocs(q);
        const hospitalList = querySnapshot.docs.map(doc => ({ ...doc.data(), uid: doc.id } as UserProfile));
        setHospitals(hospitalList);
      } catch (error) {
        console.error("Error fetching hospitals:", error);
        toast({
          variant: 'destructive',
          title: 'Error',
          description: 'Could not load hospital data. Please try again later.',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchHospitals();
  }, [toast]);

  useEffect(() => {
    if (selectedState && selectedState !== 'all') {
      const stateData = indianStates.states.find(s => s.state === selectedState);
      setDistricts(stateData?.districts || []);
    } else {
      setDistricts([]);
    }
    setSelectedDistrict('all'); // Reset district when state changes
  }, [selectedState]);

  const filteredHospitals = useMemo(() => {
    return hospitals.filter(hospital => {
      const matchesSearch = hospital.displayName?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesState = selectedState === 'all' || hospital.address?.state === selectedState;
      const matchesDistrict = selectedDistrict === 'all' || hospital.address?.district === selectedDistrict;
      return matchesSearch && matchesState && matchesDistrict;
    });
  }, [hospitals, searchTerm, selectedState, selectedDistrict]);

  return (
    <div className="p-4 md:p-8 pt-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Find a Hospital</CardTitle>
          <CardDescription>Search and filter to find the right hospital for your needs.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Search by hospital name..."
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select value={selectedState} onValueChange={setSelectedState}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by State" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {indianStates.states.map(state => (
                  <SelectItem key={state.state} value={state.state}>{state.state}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedDistrict} onValueChange={setSelectedDistrict} disabled={!districts.length}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by District" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Districts</SelectItem>
                {districts.map(district => (
                  <SelectItem key={district} value={district}>{district}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4 mt-2" />
              </CardContent>
            </Card>
          ))
        ) : filteredHospitals.length > 0 ? (
          filteredHospitals.map(hospital => (
            <Link key={hospital.uid} href={`/hospitals/${hospital.uid}`} passHref>
              <Card className="hover:shadow-md hover:border-primary transition-all cursor-pointer h-full">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <Hospital className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">{hospital.displayName}</CardTitle>
                    <p className="text-sm text-muted-foreground">{hospital.address?.city || 'City not available'}</p>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {hospital.address?.street}, {hospital.address?.district}, {hospital.address?.state}, {hospital.address?.zip}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center py-10">
            <p className="text-muted-foreground">No hospitals found matching your criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
}
