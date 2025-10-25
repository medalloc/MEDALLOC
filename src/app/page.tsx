
'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { auth, db } from '@/lib/firebase';
import placeholderImage from '@/lib/placeholder-images.json';
import { Loader2 } from 'lucide-react';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';
import type { UserProfile } from '@/types/user';

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const authUser = result.user;
      const additionalUserInfo = getAdditionalUserInfo(result);
      const userDocRef = doc(db, 'users', authUser.uid);

      if (additionalUserInfo?.isNewUser) {
        const newUser: Omit<UserProfile, 'createdAt' | 'lastLogin'> & { createdAt: any, lastLogin: any } = {
          uid: authUser.uid,
          displayName: authUser.displayName,
          email: authUser.email,
          photoURL: authUser.photoURL,
          role: 'user',
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
        };
        // Create a new user document in Firestore
        await setDoc(userDocRef, newUser)
          .catch(error => {
            const permissionError = new FirestorePermissionError({
              path: userDocRef.path,
              operation: 'create',
              requestResourceData: newUser,
            });
            errorEmitter.emit('permission-error', permissionError);
          });
        toast({
          title: 'Account Created',
          description: 'Welcome to MedAlloc!',
        });
      } else {
        const userDoc = await getDoc(userDocRef);
        // Always sync basic profile info on login and update last login time
        const updateData: {
          lastLogin: any;
          role?: string;
          displayName?: string | null;
          email?: string | null;
          photoURL?: string | null;
         } = { 
          lastLogin: serverTimestamp(),
          displayName: authUser.displayName,
          email: authUser.email,
          photoURL: authUser.photoURL,
        };

        if (userDoc.exists() && !userDoc.data().role) {
          updateData.role = 'user';
        }

        // Update last login time and role if needed for existing user
        await setDoc(userDocRef, updateData, { merge: true })
          .catch(error => {
            const permissionError = new FirestorePermissionError({
              path: userDocRef.path,
              operation: 'update',
              requestResourceData: updateData
            });
            errorEmitter.emit('permission-error', permissionError);
          });
      }
      
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Authentication Error',
        description: error.message || 'An unexpected error occurred. Please try again.',
      });
      console.error('Google Sign-In Error:', error);
    } finally {
      setIsSigningIn(false);
    }
  };
  
  const loginHeroImage = placeholderImage.placeholderImages.find(p => p.id === 'login-hero');

  if (loading || user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="grid h-screen w-full lg:grid-cols-2">
      <div className="relative hidden lg:block">
        {loginHeroImage && (
            <Image
              src={loginHeroImage.imageUrl}
              alt={loginHeroImage.description}
              data-ai-hint={loginHeroImage.imageHint}
              fill
              className="object-cover"
              priority
            />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
        <div className="absolute bottom-8 left-8">
            <h1 className="text-4xl font-bold text-white font-headline">MedAlloc</h1>
            <p className="mt-2 text-lg text-white/90">Efficient Bed Management for Modern Healthcare.</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center bg-background p-8">
        <div className="mx-auto flex w-full max-w-sm flex-col justify-center space-y-6">
          <div className="flex flex-col items-center space-y-2 text-center">
            
            <h1 className="text-3xl font-bold font-headline">Welcome to MedAlloc</h1>
            <p className="text-muted-foreground">
              Sign in to manage and allocate hospital beds with ease.
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full text-base py-6"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
          >
            {isSigningIn ? (
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            ) : (
              <Icons.google className="mr-3 h-6 w-6" />
            )}
            Sign in with Google
          </Button>
          <p className="px-8 text-center text-sm text-muted-foreground">
            By clicking continue, you agree to our{' '}
            <a href="#" className="underline underline-offset-4 hover:text-primary">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="#" className="underline underline-offset-4 hover:text-primary">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
