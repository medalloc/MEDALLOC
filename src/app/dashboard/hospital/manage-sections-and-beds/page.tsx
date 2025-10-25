
'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ManageSectionsAndBedsPage() {
  return (
    <div className="p-4 md:p-8 pt-6">
      <Card>
        <CardHeader>
          <CardTitle>Manage Sections and Beds</CardTitle>
          <CardDescription>
            Add, edit, or remove hospital sections and manage the beds within them.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-6 text-center text-muted-foreground">
              <p>Section and bed management functionality will be implemented here.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
