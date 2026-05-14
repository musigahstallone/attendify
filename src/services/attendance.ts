import { inject, Injectable } from '@angular/core';
import {
  collection,
  collectionData,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  Firestore,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { AttendanceModel, AttendanceStatus } from '../models/staff';

export interface AttendanceDraft {
  staffId: string;
  dateKey: string;
  checkIn: number;
  checkOut?: number | null;
  status?: AttendanceStatus;
  createdAt?: number;
}

type AttendancePayload = Omit<AttendanceModel, 'id'>;

const pad = (value: number) => String(value).padStart(2, '0');

export function toDateKey(date: Date) {
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}

export function labelFromDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0).toDateString();
}

export function attendanceDocId(staffId: string, dateKey: string) {
  return `${staffId}__${dateKey}`;
}

export function timeFromTimestamp(timestamp: number | null | undefined) {
  if (typeof timestamp !== 'number') {
    return '';
  }

  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function timestampFromDateAndTime(dateKey: string, timeValue: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = timeValue.split(':').map(Number);

  return new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
}

export function statusFromCheckIn(checkInTimestamp?: number | null): AttendanceStatus {
  // No check-in recorded
  if (!checkInTimestamp) {
    return 'Absent';
  }

  const checkIn = new Date(checkInTimestamp);

  // 8:15 AM cutoff
  const cutoff = new Date(checkIn);
  cutoff.setHours(8, 15, 0, 0);

  return checkIn.getTime() > cutoff.getTime() ? 'Late' : 'Present';
}

export function workedHoursFromRange(
  checkInTimestamp: number,
  checkOutTimestamp: number | null | undefined,
) {
  if (typeof checkOutTimestamp !== 'number') {
    return undefined;
  }

  return Number(((checkOutTimestamp - checkInTimestamp) / (1000 * 60 * 60)).toFixed(2));
}

@Injectable({
  providedIn: 'root',
})
export class Attendance {
  private firestore = inject(Firestore);

  private attendanceCollection = collection(this.firestore, 'attendance');

  private attendanceDoc(staffId: string, dateKey: string) {
    return doc(this.firestore, `attendance/${attendanceDocId(staffId, dateKey)}`);
  }

  private buildRecord(draft: AttendanceDraft, base?: Partial<AttendanceModel>): AttendancePayload {
    const checkIn = draft.checkIn;
    const createdAt = base?.createdAt ?? draft.createdAt ?? Date.now();
    const status = draft.status ?? base?.status ?? statusFromCheckIn(checkIn);
    const checkOut = draft.checkOut ?? null;
    const updatedAt = Date.now();

    return {
      staffId: draft.staffId,
      dateKey: draft.dateKey,
      date: labelFromDateKey(draft.dateKey),
      checkIn,
      checkOut,
      status,
      workedHours: typeof checkOut === 'number' ? workedHoursFromRange(checkIn, checkOut) : null,
      createdAt,
      updatedAt,
    };
  }

  async checkIn(draft: AttendanceDraft) {
    const attendanceDoc = this.attendanceDoc(draft.staffId, draft.dateKey);
    const snapshot = await getDoc(attendanceDoc);

    if (snapshot.exists()) {
      throw new Error('This staff member already has an attendance record for this date.');
    }

    return setDoc(attendanceDoc, this.buildRecord(draft));
  }

  async updateAttendance(id: string, draft: AttendanceDraft) {
    const attendanceDoc = doc(this.firestore, `attendance/${id}`);
    const snapshot = await getDoc(attendanceDoc);

    if (!snapshot.exists()) {
      throw new Error('Attendance record not found.');
    }

    return setDoc(attendanceDoc, this.buildRecord(draft, snapshot.data()), {
      merge: true,
    });
  }

  async markCheckOut(id: string, checkOutTimestamp = Date.now()) {
    const attendanceDoc = doc(this.firestore, `attendance/${id}`);
    const snapshot = await getDoc(attendanceDoc);

    if (!snapshot.exists()) {
      throw new Error('Attendance record not found.');
    }

    const existing = snapshot.data() as AttendanceModel;

    return setDoc(
      attendanceDoc,
      {
        checkOut: checkOutTimestamp,
        workedHours: workedHoursFromRange(existing.checkIn, checkOutTimestamp),
        updatedAt: Date.now(),
      },
      { merge: true },
    );
  }

  deleteAttendance(id: string) {
    return deleteDoc(doc(this.firestore, `attendance/${id}`));
  }

  getAttendance(): Observable<AttendanceModel[]> {
    const results = collectionData(this.attendanceCollection, { idField: 'id' });

    return results as Observable<AttendanceModel[]>;
  }
}
