
'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(1, { message: 'Password is required.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);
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
        await setDoc(userDocRef, newUser).catch(error => {
            const permissionError = new FirestorePermissionError({ path: userDocRef.path, operation: 'create', requestResourceData: newUser });
            errorEmitter.emit('permission-error', permissionError);
          });
        toast({ title: 'Account Created', description: 'Welcome to MedAlloc!' });
      } else {
        const updateData = { lastLogin: serverTimestamp() };
        await setDoc(userDocRef, updateData, { merge: true }).catch(error => {
            const permissionError = new FirestorePermissionError({ path: userDocRef.path, operation: 'update', requestResourceData: updateData });
            errorEmitter.emit('permission-error', permissionError);
          });
      }
      router.push('/dashboard');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Authentication Error', description: error.message || 'An unexpected error occurred. Please try again.' });
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const onEmailSignIn = async (data: LoginFormValues) => {
    setIsSigningIn(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
      const userDocRef = doc(db, 'users', userCredential.user.uid);
      await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true });
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Failed',
        description: error.code === 'auth/invalid-credential'
          ? 'Invalid email or password. Please try again.'
          : error.message,
      });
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
            <h1 className="text-3xl font-bold font-headline">Welcome Back</h1>
            <p className="text-muted-foreground">Enter your credentials to access your account.</p>
          </div>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onEmailSignIn)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="name@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isSigningIn}>
                {isSigningIn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </form>
          </Form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn || isGoogleSigningIn}
          >
            {isGoogleSigningIn ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Icons.google className="mr-3 h-5 w-5" />
            )}
            Sign in with Google
          </Button>

          <p className="px-8 text-center text-sm text-muted-foreground">
            Don't have an account?{' '}
            <Link href="/register" className="underline underline-offset-4 hover:text-primary">
              Register
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
