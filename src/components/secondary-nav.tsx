
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

export interface NavItem {
  href: string;
  label: string;
}

interface SecondaryNavProps {
  navItems: NavItem[];
}

export function SecondaryNav({ navItems }: SecondaryNavProps) {
  const pathname = usePathname();

  return (
    <div className="relative border-b">
      <ScrollArea className="max-w-full whitespace-nowrap">
        <nav className="flex items-center px-4">
          {navItems.map((item) => (
            <Link
              key={`${item.href}-${item.label}`}
              href={item.href}
              className={cn(
                'flex items-center h-10 px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-primary focus:outline-none',
                pathname === item.href ? 'text-primary' : ''
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <ScrollBar orientation="horizontal" className="invisible" />
      </ScrollArea>
    </div>
  );
}
