
export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  alternativeEmail?: string;
  photoURL?: string;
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
