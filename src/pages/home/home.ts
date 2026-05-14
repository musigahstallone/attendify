import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Firebase } from '../../services/firebase';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly authService = inject(Firebase);

  protected readonly currentUser = computed(() => this.authService.profile());

  protected readonly highlights = [
    {
      eyebrow: 'Roster first',
      title: 'Keep staff records tidy.',
      body:
        'Add employees, update contact details, and keep the attendance page connected to a clean roster.',
    },
    {
      eyebrow: 'One record',
      title: 'Prevent duplicate check-ins.',
      body:
        'Each staff member gets one attendance record per day, so the check-in flow stays clean and controlled.',
    },
    {
      eyebrow: 'Editable times',
      title: 'Adjust check-in and check-out times.',
      body:
        'Fix late punches, backfill check-outs, and edit attendance without creating extra records.',
    },
  ];
}
