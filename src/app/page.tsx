
'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Bed, UserCheck, Search, LayoutGrid } from 'lucide-react';
import placeholderImage from '@/lib/placeholder-images.json';
import { AuthDialog } from '@/components/auth-dialog';
import { useAuth } from '@/hooks/use-auth';
import { UserNav } from '@/components/user-nav';
import Link from 'next/link';
import { useState } from 'react';

const features = [
  {
    icon: Bed,
    title: 'Real-Time Bed Management',
    description: 'Hospitals can manage bed availability across all sections in real-time, reducing manual work and errors.',
  },
  {
    icon: UserCheck,
    title: 'Seamless Patient Booking',
    description: 'Users can easily search for hospitals and book available beds in just a few clicks, with instant confirmation.',
  },
  {
    icon: LayoutGrid,
    title: 'Role-Based Dashboards',
    description: 'Dedicated dashboards for Admins, Hospitals, and Users, providing tailored tools and views for each role.',
  },
  {
    icon: Search,
    title: 'Advanced Hospital Search',
    description: 'Filter hospitals by state and district to quickly find the healthcare you need, right where you need it.',
  },
];

export default function RootPage() {
  const heroImage = placeholderImage.placeholderImages.find(p => p.id === 'login-hero');
  const { user } = useAuth();
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-primary">MEDALLOC</span>
          </div>
          <nav className="pr-4">
            { user ? <UserNav /> : <AuthDialog trigger={<Button>Login</Button>} onOpenChange={setIsAuthDialogOpen} /> }
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative h-[50vh] flex items-center justify-center text-center">
          {heroImage && (
            <Image
              src={heroImage.imageUrl}
              alt={heroImage.description}
              fill
              className="object-cover"
              priority
              data-ai-hint={heroImage.imageHint}
            />
          )}
          <div className="absolute inset-0 bg-black/50"></div>
          <div className="relative z-10 max-w-4xl px-4 text-white">
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
              Efficient Bed Management for Modern Healthcare
            </h1>
            <p className="mt-6 text-lg md:text-xl text-white/90">
              MedAlloc provides a centralized platform for hospitals to manage bed allocation and for patients to find and book beds seamlessly.
            </p>
            <div className="mt-8 flex justify-center gap-4">
               <AuthDialog trigger={<Button size="lg">Get Started</Button>} onOpenChange={setIsAuthDialogOpen} />
               <AuthDialog trigger={<Button variant="secondary" size="lg">Get service</Button>} onOpenChange={setIsAuthDialogOpen} />
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="container py-12 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Everything You Need in One Platform
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              From real-time updates to role-specific views, MedAlloc streamlines the entire hospital bed management process.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => (
              <Card key={index} className="flex flex-col items-center text-center">
                <CardHeader>
                  <div className="p-4 bg-primary/10 rounded-full">
                    <feature.icon className="h-8 w-8 text-primary" />
                  </div>
                </CardHeader>
                <CardContent>
                  <CardTitle className="text-xl mb-2">{feature.title}</CardTitle>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t">
        <div className="container flex h-16 items-center justify-between">
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} MedAlloc. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link href="#" className="hover:text-primary">Privacy Policy</Link>
            <Link href="#" className="hover:text-primary">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
