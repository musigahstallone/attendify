import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { StaffModel } from '../../models/staff';
import { Firebase } from '../../services/firebase';
import { StaffService } from '../../services/staff';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './staff.html',
  styleUrl: './staff.css',
})
export class Staff {
  private readonly staffService = inject(StaffService);
  private readonly authService = inject(Firebase);
  private readonly fb = inject(FormBuilder);

  protected readonly currentUser = computed(() => this.authService.profile());
  protected readonly isAdmin = computed(() => this.authService.isAdmin());
  protected readonly accessLabel = computed(() => this.authService.accessLabel());
  protected readonly staff = toSignal(this.staffService.getStaff(), {
    initialValue: [] as StaffModel[],
  });

  protected readonly staffFormOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly deleteTarget = signal<StaffModel | null>(null);
  protected readonly busy = signal(false);
  protected readonly banner = signal('');

  protected readonly departmentOptions = [
    'Operations',
    'Finance',
    'Human Resources',
    'Sales',
    'IT',
  ];

  protected readonly roleOptions = ['Staff', 'Supervisor', 'Manager'];

  protected readonly staffMembers = computed(() =>
    [...this.staff()].sort((left, right) => {
      const leftName = left.fullName.toLowerCase();
      const rightName = right.fullName.toLowerCase();
      return leftName.localeCompare(rightName);
    }),
  );

  protected readonly linkedStaffMember = computed(() => {
    const email = this.currentUser()?.email?.toLowerCase() ?? '';

    return this.staffMembers().find((member) => member.email.toLowerCase() === email) ?? null;
  });

  protected readonly visibleStaffMembers = computed(() => {
    if (this.isAdmin()) {
      return this.staffMembers();
    }

    const linked = this.linkedStaffMember();
    return linked ? [linked] : [];
  });

  protected readonly departmentCount = computed(
    () => new Set(this.visibleStaffMembers().map((member) => member.department)).size,
  );

  protected readonly staffForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.minLength(7)]],
    department: ['Operations', Validators.required],
    role: ['Staff', Validators.required],
  });

  protected readonly formTitle = computed(() =>
    this.editingId() ? 'Edit staff member' : 'Add staff member',
  );

  protected readonly profileHelper = computed(() => {
    if (this.isAdmin()) {
      return 'Admin access is enabled. You can add, edit, and delete staff in a modal.';
    }

    const linked = this.linkedStaffMember();
    return linked
      ? `Read-only profile for ${linked.fullName}.`
      : 'Your email is not linked to a staff profile yet.';
  });

  protected openCreateStaffModal() {
    if (!this.isAdmin()) {
      return;
    }

    this.resetForm();
    this.staffFormOpen.set(true);
    this.banner.set('');
  }

  protected closeStaffModal() {
    this.staffFormOpen.set(false);
    this.resetForm();
  }

  protected async submitStaff() {
    if (!this.currentUser()) {
      this.banner.set('Sign in before managing the staff list.');
      return;
    }

    if (!this.isAdmin()) {
      this.banner.set('Only the admin account can edit staff records.');
      return;
    }

    if (this.staffForm.invalid) {
      this.staffForm.markAllAsTouched();
      this.banner.set('Please complete the form before saving.');
      return;
    }

    this.busy.set(true);
    this.banner.set('');

    try {
      const payload = this.staffForm.getRawValue();
      const member = {
        fullName: payload.fullName ?? '',
        email: payload.email ?? '',
        phone: payload.phone ?? '',
        department: payload.department ?? 'Operations',
        role: payload.role ?? 'Staff',
      };

      if (this.editingId()) {
        await this.staffService.updateStaff(this.editingId()!, member);
        this.banner.set('Staff member updated successfully.');
      } else {
        await this.staffService.addStaff(member);
        this.banner.set('Staff member added successfully.');
      }

      this.closeStaffModal();
    } catch (error) {
      this.banner.set(
        error instanceof Error ? error.message : 'Unable to save staff member.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected editStaff(member: StaffModel) {
    if (!this.isAdmin()) {
      return;
    }

    this.editingId.set(member.id ?? null);
    this.staffForm.setValue({
      fullName: member.fullName,
      email: member.email,
      phone: member.phone,
      department: member.department,
      role: member.role,
    });
    this.staffFormOpen.set(true);
    this.banner.set(`Editing ${member.fullName}.`);
  }

  protected cancelEdit() {
    this.closeStaffModal();
  }

  protected deleteStaff(member: StaffModel) {
    if (!this.isAdmin()) {
      return;
    }

    this.deleteTarget.set(member);
    this.banner.set('');
  }

  protected async confirmDeleteStaff() {
    const member = this.deleteTarget();

    if (!member?.id) {
      return;
    }

    this.busy.set(true);
    this.banner.set('');

    try {
      await this.staffService.deleteStaff(member.id);
      if (this.editingId() === member.id) {
        this.closeStaffModal();
      }
      this.banner.set('Staff member deleted.');
      this.deleteTarget.set(null);
    } catch (error) {
      this.banner.set(
        error instanceof Error ? error.message : 'Unable to delete staff member.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected dismissDeleteModal() {
    this.deleteTarget.set(null);
  }

  protected resetForm() {
    this.editingId.set(null);
    this.staffForm.reset({
      fullName: '',
      email: '',
      phone: '',
      department: 'Operations',
      role: 'Staff',
    });
  }
}
