import { Routes } from '@angular/router';
import { Home } from '../pages/home/home';
import { Attendance } from '../pages/attendance/attendance';
import { Staff } from '../pages/staff/staff';

export const routes: Routes = [
  {
    path: '',
    component: Home,
  },
  {
    path: 'staff',
    component: Staff,
  },
  {
    path: 'attendance',
    component: Attendance,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
