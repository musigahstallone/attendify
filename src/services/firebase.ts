import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  Auth,
  authState,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from '@angular/fire/auth';
import {Firestore} from '@angular/fire/firestore';

export interface AuthProfile {
  uid: string;
  name: string;
  email: string;
  photo: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class Firebase {
  readonly adminEmail = 'odhiambostallone73@gmail.com';

  private auth = inject(Auth);
  firestore = inject(Firestore);

  user = toSignal<User | null>(
    authState(this.auth),
    {
      initialValue: null,
    }
  );

  readonly profile = computed<AuthProfile | null>(() => {
    const user = this.user();

    if (!user) {
      return null;
    }

    return {
      uid: user.uid,
      name: user.displayName ?? user.email?.split('@')[0] ?? 'Team lead',
      email: user.email ?? '',
      photo: user.photoURL ?? null,
    };
  });

  readonly isAuthenticated = computed(() => this.user() !== null);

  readonly isAdmin = computed(() => {
    const email = this.profile()?.email?.toLowerCase() ?? '';

    return email === this.adminEmail;
  });

  readonly accessLabel = computed(() => (this.isAdmin() ? 'Admin' : 'Viewer'));

  async login() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account',
    });

    return signInWithPopup(this.auth, provider);
  }

  async logout() {
    return signOut(this.auth);
  }
}
