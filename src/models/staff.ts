export interface StaffModel {
  id?: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  createdAt: number;
}

export type AttendanceStatus = 'Present' | 'Late' | 'Absent';

export interface AttendanceModel {
  id?: string;
  staffId: string;
  dateKey?: string;
  date: string;
  checkIn: number;
  checkOut?: number | null;
  status: AttendanceStatus;
  workedHours?: number | null;
  createdAt?: number;
  updatedAt?: number;
}
