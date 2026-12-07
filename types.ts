export interface Location {
  id: string;
  name: string;
  color?: string; // Hex color for location card styling
}

export interface Student {
  id: string;
  name: string;
  locationId: string;
  joinedDate: string; // ISO Date string
  isActive: boolean;
  defaultFee?: number; // Added: Fee amount for this student
}

export interface Payment {
  id: string;
  studentId: string;
  month: number; // 0-11 (Jan-Dec)
  year: number;  // e.g. 2025
  amount: number;
  datePaid: string; // ISO Date string
}

export interface AppData {
  locations: Location[];
  students: Student[];
  payments: Payment[];
  settings?: AppSettings; // Optional: absent in data/backups from v1.6.x and earlier
}

export interface AppSettings {
  defaultFee?: number; // Global default fee for new students
}

export const FALLBACK_FEE = 150;

// Navigation Types
export type ViewName = 'dashboard' | 'location_list' | 'student_detail' | 'settings' | 'add_location' | 'add_student' | 'edit_location' | 'edit_student';

export interface ViewState {
  current: ViewName;
  selectedLocationId?: string;
  selectedStudentId?: string;
  history: ViewName[]; // Simple history stack for back navigation
}