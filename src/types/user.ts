
export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  alternativeEmail?: string;
  photoURL?: string | null;
  mobileNumbers?: string[];
  address?: {
    street?: string;
    city?: string;
    state?: string;
    district?: string;
    zip?: string;
  };
  role: 'user' | 'admin' | 'hospital';
  createdAt: any; // Firestore Timestamp
  lastLogin: any; // Firestore Timestamp
}
