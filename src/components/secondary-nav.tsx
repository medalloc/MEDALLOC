
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface NavItem {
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
                'inline-block px-3 py-2 text-sm font-medium rounded-t-md',
                pathname === item.href
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-muted-foreground hover:text-foreground'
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
