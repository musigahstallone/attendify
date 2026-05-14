import { inject, Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  Firestore,
  updateDoc,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';

import { StaffModel } from '../models/staff';

@Injectable({
  providedIn: 'root',
})
export class StaffService {
  private firestore = inject(Firestore);

  private staffCollection = collection(this.firestore, 'staff');

  addStaff(data: Omit<StaffModel, 'id' | 'createdAt'>) {
    return addDoc(this.staffCollection, {
      ...data,
      createdAt: Date.now(),
    });
  }

  // READ
  getStaff(): Observable<StaffModel[]> {
    return collectionData(
      this.staffCollection,
      { idField: 'id' }
    ) as Observable<StaffModel[]>;
  }

  // UPDATE
  updateStaff(id: string, data: Partial<StaffModel>) {
    const staffDoc = doc(this.firestore, `staff/${id}`);
    return updateDoc(staffDoc, data);
  }

  // DELETE
  deleteStaff(id: string) {
    const staffDoc = doc(this.firestore, `staff/${id}`);
    return deleteDoc(staffDoc);
  }
}
