
'use client';

import { useState, useMemo, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo, createUserWithEmailAndPassword, updateProfile, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, setPersistence, browserSessionPersistence, browserLocalPersistence } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { useToast } from '@/hooks/use-toast';
import { auth, db } from '@/lib/firebase';
import { errorEmitter } from '@/lib/error-emitter';
import { FirestorePermissionError } from '@/lib/errors';
import type { UserProfile } from '@/types/user';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(1, { message: 'Password is required.' }),
  rememberMe: z.boolean().default(false),
});

const registerSchema = z.object({
  displayName: z.string().min(2, { message: 'Name must be at least 2 characters.' }),
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

const forgotPasswordSchema = z.object({
    email: z.string().email({ message: 'Please enter a valid email address.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;
type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;


const PasswordInput = ({ field, ...props }: { field: any, placeholder: string }) => {
    const [showPassword, setShowPassword] = useState(false);
    return (
        <div className="relative">
            <Input type={showPassword ? 'text' : 'password'} {...field} {...props} />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground"
                onClick={() => setShowPassword(prev => !prev)}
            >
                {showPassword ? <EyeOff /> : <Eye />}
            </Button>
        </div>
    );
};

const PasswordStrengthMeter = ({ password }: { password?: string }) => {
    const { strength, color } = useMemo(() => {
        let strength = 0;
        if (!password) return { strength: 0, color: '' };
        if (password.length >= 8) strength += 1;
        if (password.match(/[a-z]/) && password.match(/[A-Z]/)) strength += 1;
        if (password.match(/\d/)) strength += 1;
        if (password.match(/[^a-zA-Z0-9]/)) strength += 1;
        
        let color = 'bg-destructive';
        if (strength > 1) color = 'bg-yellow-500';
        if (strength > 2) color = 'bg-green-500';

        return { strength: strength * 25, color };
    }, [password]);

    if (!password) return null;

    return <Progress value={strength} indicatorClassName={color} className="h-1" />;
};


export function AuthDialog({ trigger, onOpenChange }: { trigger?: ReactNode, onOpenChange?: (open: boolean) => void }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [showVerificationInfo, setShowVerificationInfo] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const handleOpenChange = (open: boolean) => {
    setIsDialogOpen(open);
    if (onOpenChange) {
      onOpenChange(open);
    }
  }

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });
  
  const forgotPasswordForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const watchRegisterPassword = registerForm.watch('password');

  const handleAuthSuccess = () => {
    handleOpenChange(false);
    router.push('/dashboard');
    router.refresh();
  };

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
          isVerified: false,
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
      handleAuthSuccess();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Authentication Error', description: error.message || 'An unexpected error occurred. Please try again.' });
    } finally {
      setIsSigningIn(false);
    }
  };
  
 const onEmailSignIn = async (data: LoginFormValues) => {
    setIsSigningIn(true);
    try {
        const persistence = data.rememberMe ? browserLocalPersistence : browserSessionPersistence;
        await setPersistence(auth, persistence);

        const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
        
        if (!userCredential.user.emailVerified) {
            toast({
                variant: 'destructive',
                title: 'Email Not Verified',
                description: 'Please verify your email before logging in. Check your inbox.',
                action: (
                    <Button
                        variant="secondary"
                        onClick={async () => {
                            await sendEmailVerification(userCredential.user);
                            toast({ title: 'Verification email sent again!' });
                        }}
                    >
                        Resend Link
                    </Button>
                ),
            });
            setIsSigningIn(false);
            return;
        }

        const userDocRef = doc(db, 'users', userCredential.user.uid);
        await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true });
        handleAuthSuccess();
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Login Failed',
            description: error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password'
                ? 'Invalid email or password. Please try again.'
                : error.message,
        });
    } finally {
        setIsSigningIn(false);
    }
};

  const onEmailSignUp = async (data: RegisterFormValues) => {
    setIsSigningIn(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const authUser = userCredential.user;

      await updateProfile(authUser, { displayName: data.displayName });
      await sendEmailVerification(authUser);
      
      const userDocRef = doc(db, 'users', authUser.uid);
      const newUser: Omit<UserProfile, 'createdAt' | 'lastLogin'> & { createdAt: any, lastLogin: any } = {
        uid: authUser.uid,
        displayName: data.displayName,
        email: authUser.email,
        photoURL: authUser.photoURL,
        role: 'user',
        isVerified: false,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      };
       await setDoc(userDocRef, newUser).catch(error => {
          const permissionError = new FirestorePermissionError({ path: userDocRef.path, operation: 'create', requestResourceData: newUser });
          errorEmitter.emit('permission-error', permissionError);
        });
      
      handleOpenChange(false);
      setShowVerificationInfo(true);
      registerForm.reset();

    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Registration Failed',
        description: error.code === 'auth/email-already-in-use'
          ? 'This email address is already registered.'
          : error.message,
      });
    } finally {
      setIsSigningIn(false);
    }
  };
  
  const onForgotPassword = async (data: ForgotPasswordFormValues) => {
    setIsSigningIn(true);
    try {
        await sendPasswordResetEmail(auth, data.email);
        toast({
            title: 'Password Reset Email Sent',
            description: 'Check your inbox for a link to reset your password.',
        });
        setShowForgotPassword(false);
        forgotPasswordForm.reset();
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'Could not send password reset email. Please check the address and try again.',
        });
    } finally {
        setIsSigningIn(false);
    }
};

  return (
    <>
    <Dialog open={isDialogOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || <Button variant="outline">Login / Signup</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Welcome</DialogTitle>
          <DialogDescription>
            Access your account or create a new one to get started.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="login" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="register">Register</TabsTrigger>
          </TabsList>
          <TabsContent value="login">
            <div className="space-y-4 py-4">
              <Form {...loginForm}>
                <form onSubmit={loginForm.handleSubmit(onEmailSignIn)} className="space-y-4">
                  <FormField
                    control={loginForm.control}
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
                    control={loginForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                           <PasswordInput field={field} placeholder="••••••••" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex items-center justify-between">
                    <FormField
                      control={loginForm.control}
                      name="rememberMe"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <Label className="font-normal">Remember me</Label>
                        </FormItem>
                      )}
                    />
                     <Button variant="link" type="button" onClick={() => { handleOpenChange(false); setShowForgotPassword(true); }} className="p-0 h-auto text-sm">
                        Forgot Password?
                    </Button>
                  </div>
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
                disabled={isSigningIn}
              >
                {isSigningIn ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Icons.google className="mr-3 h-5 w-5" />
                )}
                Sign in with Google
              </Button>
            </div>
          </TabsContent>
          <TabsContent value="register">
            <div className="space-y-4 py-4">
               <Form {...registerForm}>
                <form onSubmit={registerForm.handleSubmit(onEmailSignUp)} className="space-y-4">
                  <FormField
                    control={registerForm.control}
                    name="displayName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={registerForm.control}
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
                    control={registerForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                            <PasswordInput field={field} placeholder="••••••••" />
                        </FormControl>
                         <PasswordStrengthMeter password={watchRegisterPassword} />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={isSigningIn}>
                    {isSigningIn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Account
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
                disabled={isSigningIn}
              >
                {isSigningIn ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Icons.google className="mr-3 h-5 w-5" />
                )}
                Sign up with Google
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
    <AlertDialog open={showVerificationInfo} onOpenChange={setShowVerificationInfo}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Registration Successful!</AlertDialogTitle>
                <AlertDialogDescription>
                    A verification link has been sent to your email address. Please check your inbox (and spam folder) to activate your account before logging in.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogAction onClick={() => setShowVerificationInfo(false)}>OK</AlertDialogAction>
        </AlertDialogContent>
    </AlertDialog>
     <Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
        <DialogContent className="sm:max-w-md">
            <DialogHeader>
                <DialogTitle>Forgot Password</DialogTitle>
                <DialogDescription>
                    Enter your email address and we'll send you a link to reset your password.
                </DialogDescription>
            </DialogHeader>
            <Form {...forgotPasswordForm}>
                <form onSubmit={forgotPasswordForm.handleSubmit(onForgotPassword)} className="space-y-4">
                    <FormField
                        control={forgotPasswordForm.control}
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
                     <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => setShowForgotPassword(false)}>Cancel</Button>
                        <Button type="submit" disabled={isSigningIn}>
                            {isSigningIn ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Send Reset Link'}
                        </Button>
                    </DialogFooter>
                </form>
            </Form>
        </DialogContent>
    </Dialog>
    </>
  );
}
