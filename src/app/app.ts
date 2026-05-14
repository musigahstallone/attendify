import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Firebase } from '../services/firebase';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private authService = inject(Firebase);

  protected loading = signal(false);
  protected errorMessage = signal('');
  protected currentUser = computed(() => this.authService.profile());
  protected isAdmin = computed(() => this.authService.isAdmin());
  protected accessLabel = computed(() => this.authService.accessLabel());
  protected userInitials = computed(() => {
    const user = this.currentUser();
    const source = user?.name || user?.email || 'AT';

    return (
      source
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0] ?? '')
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'AT'
    );
  });

  async logInBtn() {
    this.loading.set(true);
    this.errorMessage.set('');

    try {
      await this.authService.login();
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'Unable to sign in.',
      );
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }

  async logOutBtn() {
    this.loading.set(true);
    this.errorMessage.set('');

    try {
      await this.authService.logout();
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'Unable to sign out.',
      );
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }
}
