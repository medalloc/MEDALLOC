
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
  isVerified?: boolean;
  createdAt: any; // Firestore Timestamp
  lastLogin: any; // Firestore Timestamp
}

export interface HospitalSection {
  id: string;
  name: string;
  totalBeds: number;
  availableBeds: number;
}

export interface Bed {
  id: string;
  bedNumber: string;
  status: 'available' | 'booked' | 'cleaning';
  patientName?: string;
  patientEmail?: string;
  patientUid?: string;
  bookingStartDate?: string; // ISO 8601 string
  bookingEndDate?: string; // ISO 8601 string
}
