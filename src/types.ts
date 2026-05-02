export type Specialty = 'Wedding' | 'Events' | 'Street' | 'Portrait' | 'Corporate' | 'Candid';

export interface Photographer {
  id: string;
  name: string;
  bio: string;
  specialty: Specialty;
  dailyRate: number;
  profileImage: string;
  rating: number;
  portfolio: string[];
  location: string;
}

export interface Booking {
  id: string;
  photographerId: string;
  clientId: string;
  date: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  totalAmount: number;
  createdAt: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  message: string;
  type: 'info' | 'success' | 'booking_update';
  read: boolean;
  createdAt: any;
}

export interface Favorite {
  id: string;
  userId: string;
  photographerId: string;
}
