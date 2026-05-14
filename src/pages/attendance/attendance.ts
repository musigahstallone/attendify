import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { startWith } from 'rxjs';

import { AttendanceModel, AttendanceStatus, StaffModel } from '../../models/staff';
import {
  Attendance as AttendanceService,
  labelFromDateKey,
  statusFromCheckIn,
  timeFromTimestamp,
  timestampFromDateAndTime,
  toDateKey,
  workedHoursFromRange,
} from '../../services/attendance';
import { Firebase } from '../../services/firebase';
import { StaffService } from '../../services/staff';

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './attendance.html',
  styleUrl: './attendance.css',
})
export class Attendance {
  private readonly attendanceService = inject(AttendanceService);
  private readonly authService = inject(Firebase);
  private readonly fb = inject(FormBuilder);
  private readonly staffService = inject(StaffService);

  protected readonly currentUser = computed(() => this.authService.profile());
  protected readonly isAdmin = computed(() => this.authService.isAdmin());
  protected readonly accessLabel = computed(() => this.authService.accessLabel());
  protected readonly todayKey = toDateKey(new Date());
  protected readonly nowTime = timeFromTimestamp(Date.now());

  protected readonly staff = toSignal(this.staffService.getStaff(), {
    initialValue: [] as StaffModel[],
  });

  protected readonly attendance = toSignal(this.attendanceService.getAttendance(), {
    initialValue: [] as AttendanceModel[],
  });

  protected readonly attendanceForm = this.fb.group({
    staffId: ['', Validators.required],
    dateKey: [this.todayKey, Validators.required],
    checkInTime: [this.nowTime, Validators.required],
    checkOutTime: [''],
    status: ['Present' as AttendanceStatus, Validators.required],
  });

  private readonly formValue = toSignal(
    this.attendanceForm.valueChanges.pipe(startWith(this.attendanceForm.getRawValue())),
    {
      initialValue: this.attendanceForm.getRawValue(),
    },
  );

  protected readonly attendanceFormOpen = signal(false);
  protected readonly attendanceMode = signal<'create' | 'edit' | 'checkout'>('create');
  protected readonly editingAttendanceId = signal<string | null>(null);
  protected readonly deleteTarget = signal<AttendanceModel | null>(null);
  protected readonly busy = signal(false);
  protected readonly banner = signal('');

  protected readonly staffMembers = computed(() =>
    [...this.staff()].sort((left, right) =>
      left.fullName.toLowerCase().localeCompare(right.fullName.toLowerCase()),
    ),
  );

  protected readonly currentStaffMember = computed(() => {
    const email = this.currentUser()?.email?.toLowerCase() ?? '';

    return this.staffMembers().find((member) => member.email.toLowerCase() === email) ?? null;
  });

  protected readonly staffLookup = computed(
    () => new Map(this.staffMembers().map((member) => [member.id ?? '', member])),
  );

  protected readonly attendanceRows = computed(() =>
    [...this.attendance()].sort((left, right) => right.checkIn - left.checkIn),
  );

  protected readonly visibleAttendanceRows = computed(() => {
    if (this.isAdmin()) {
      return this.attendanceRows();
    }

    const linkedStaffId = this.currentStaffMember()?.id ?? '';
    return linkedStaffId
      ? this.attendanceRows().filter((record) => record.staffId === linkedStaffId)
      : [];
  });

  protected readonly currentRecord = computed(() => {
    const editingId = this.editingAttendanceId();

    if (editingId) {
      return this.attendanceRows().find((record) => record.id === editingId) ?? null;
    }

    const value = this.formValue();
    const staffId = value.staffId ?? '';
    const dateKey = value.dateKey ?? '';

    if (!staffId || !dateKey) {
      return null;
    }

    return (
      this.attendanceRows().find(
        (record) =>
          record.staffId === staffId && this.recordDateKey(record) === dateKey,
      ) ?? null
    );
  });

  protected readonly todayRows = computed(() =>
    this.visibleAttendanceRows().filter((record) => this.recordDateKey(record) === this.todayKey),
  );

  protected readonly todayCount = computed(() => this.todayRows().length);

  protected readonly lateCount = computed(
    () => this.todayRows().filter((record) => record.status === 'Late').length,
  );

  protected readonly openCount = computed(
    () => this.todayRows().filter((record) => !record.checkOut).length,
  );

  protected readonly formActionLabel = computed(() => {
    if (this.attendanceMode() === 'checkout') {
      return 'Save check-out';
    }

    return this.editingAttendanceId() ? 'Save changes' : 'Check in';
  });

  protected readonly modalTitle = computed(() => {
    if (this.attendanceMode() === 'checkout') {
      return 'Update check-out';
    }

    return this.editingAttendanceId() ? 'Edit attendance' : 'Check in staff';
  });

  protected readonly modalHelper = computed(() => {
    if (this.isAdmin()) {
      if (this.attendanceMode() === 'checkout') {
        return 'The modal is prefilled with the selected attendance row and the current check-out time.';
      }

      return 'Admin access is enabled. Use the modal to create, edit, or delete attendance.';
    }

    const linked = this.currentStaffMember();
    return linked
      ? `Read-only attendance for ${linked.fullName}.`
      : 'Your email is not linked to a staff profile yet.';
  });

  protected readonly canEditIdentityFields = computed(
    () => this.isAdmin() && this.attendanceMode() === 'create',
  );

  protected readonly statusOptions: AttendanceStatus[] = ['Present', 'Late', 'Absent'];

  protected staffName(staffId: string) {
    return this.staffLookup().get(staffId)?.fullName ?? 'Unknown staff';
  }

  protected staffDepartment(staffId: string) {
    return this.staffLookup().get(staffId)?.department ?? 'Unknown department';
  }

  protected recordDateKey(record: AttendanceModel) {
    return record.dateKey ?? toDateKey(new Date(record.checkIn));
  }

  protected recordDateLabel(record: AttendanceModel) {
    return record.date || labelFromDateKey(this.recordDateKey(record));
  }

  protected recordTimeRange(record: AttendanceModel) {
    const checkIn = timeFromTimestamp(record.checkIn);
    const checkOut = timeFromTimestamp(record.checkOut);

    return {
      checkIn,
      checkOut,
    };
  }

  protected recordWorkedHours(record: AttendanceModel) {
    return workedHoursFromRange(record.checkIn, record.checkOut) ?? record.workedHours ?? null;
  }

  protected openCreateAttendanceModal() {
    if (!this.isAdmin()) {
      return;
    }

    const nowTime = timeFromTimestamp(Date.now());

    this.attendanceMode.set('create');
    this.editingAttendanceId.set(null);
    this.attendanceForm.reset({
      staffId: '',
      dateKey: this.todayKey,
      checkInTime: nowTime,
      checkOutTime: '',
      status: 'Present',
    });
    this.attendanceFormOpen.set(true);
    this.banner.set('');
  }

  protected openEditAttendanceModal(record: AttendanceModel) {
    if (!this.isAdmin()) {
      return;
    }

    this.attendanceMode.set('edit');
    this.editingAttendanceId.set(record.id ?? null);
    this.attendanceForm.reset({
      staffId: record.staffId,
      dateKey: this.recordDateKey(record),
      checkInTime: timeFromTimestamp(record.checkIn),
      checkOutTime: timeFromTimestamp(record.checkOut),
      status: record.status,
    });
    this.attendanceFormOpen.set(true);
    this.banner.set(`Editing attendance for ${this.staffName(record.staffId)}.`);
  }

  protected openCheckoutAttendanceModal(record: AttendanceModel) {
    if (!this.isAdmin()) {
      return;
    }

    this.attendanceMode.set('checkout');
    this.editingAttendanceId.set(record.id ?? null);
    this.attendanceForm.reset({
      staffId: record.staffId,
      dateKey: this.recordDateKey(record),
      checkInTime: timeFromTimestamp(record.checkIn),
      checkOutTime: timeFromTimestamp(Date.now()),
      status: record.status,
    });
    this.attendanceFormOpen.set(true);
    this.banner.set(`Updating check-out for ${this.staffName(record.staffId)}.`);
  }

  protected closeAttendanceModal() {
    this.attendanceFormOpen.set(false);
    this.editingAttendanceId.set(null);
    this.attendanceMode.set('create');
    this.attendanceForm.reset({
      staffId: '',
      dateKey: this.todayKey,
      checkInTime: timeFromTimestamp(Date.now()),
      checkOutTime: '',
      status: 'Present',
    });
  }

  protected async submitAttendance() {
    if (!this.currentUser()) {
      this.banner.set('Sign in before logging attendance.');
      return;
    }

    if (!this.isAdmin()) {
      this.banner.set('Only the admin email can edit attendance.');
      return;
    }

    if (this.attendanceForm.invalid) {
      this.attendanceForm.markAllAsTouched();
      this.banner.set('Please choose a staff member, date, and check-in time.');
      return;
    }

    const raw = this.attendanceForm.getRawValue();
    const staffId = raw.staffId ?? '';
    const dateKey = raw.dateKey ?? '';
    const checkInTime = raw.checkInTime ?? '';
    const checkIn = timestampFromDateAndTime(dateKey, checkInTime);
    const checkOut = raw.checkOutTime
      ? timestampFromDateAndTime(dateKey, raw.checkOutTime)
      : null;

    if (typeof checkOut === 'number' && checkOut < checkIn) {
      this.banner.set('Check-out time cannot be earlier than check-in time.');
      return;
    }

    const draft = {
      staffId,
      dateKey,
      checkIn,
      checkOut,
      status: raw.status === 'Absent' ? 'Absent' : statusFromCheckIn(checkIn),
      createdAt: this.currentRecord()?.createdAt,
    };

    this.busy.set(true);
    this.banner.set('');

    try {
      const current = this.currentRecord();

      if (this.editingAttendanceId()) {
        await this.attendanceService.updateAttendance(this.editingAttendanceId()!, draft);
        this.banner.set('Attendance updated successfully.');
      } else if (current?.id) {
        await this.attendanceService.updateAttendance(current.id, draft);
        this.banner.set('Existing attendance record updated.');
      } else {
        await this.attendanceService.checkIn(draft);
        this.banner.set('Attendance check-in recorded.');
      }

      this.closeAttendanceModal();
    } catch (error) {
      this.banner.set(
        error instanceof Error ? error.message : 'Unable to save attendance.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected deleteAttendance(record: AttendanceModel) {
    if (!this.isAdmin()) {
      return;
    }

    this.deleteTarget.set(record);
    this.banner.set('');
  }

  protected async confirmDeleteAttendance() {
    const record = this.deleteTarget();

    if (!record?.id) {
      return;
    }

    this.busy.set(true);
    this.banner.set('');

    try {
      await this.attendanceService.deleteAttendance(record.id);

      if (this.editingAttendanceId() === record.id) {
        this.closeAttendanceModal();
      }

      this.banner.set('Attendance record deleted.');
      this.deleteTarget.set(null);
    } catch (error) {
      this.banner.set(
        error instanceof Error ? error.message : 'Unable to delete attendance.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected dismissDeleteAttendance() {
    this.deleteTarget.set(null);
  }
}
