import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getAuth, provideAuth } from '@angular/fire/auth';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { getStorage, provideStorage } from '@angular/fire/storage';

import { routes } from './app.routes';

const firebaseConfig = {
  apiKey: 'AIzaSyB9pSZXGO3Olv-afVkvka3wUViB1alKFPo',
  appId: '1:792406727955:web:d94f25f664841df4b6cee6',
  authDomain: 'gen-lang-client-0303747103.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-f121ab03-d30b-415c-b0ca-b16d3a17cd30',
  messagingSenderId: '792406727955',
  projectId: 'gen-lang-client-0303747103',
  storageBucket: 'gen-lang-client-0303747103.firebasestorage.app',
} as const;

const firebaseApp = initializeApp(firebaseConfig);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch()),
    provideFirebaseApp(() => firebaseApp),
    provideAuth(() => getAuth(firebaseApp)),
    provideFirestore(() =>
      getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId),
    ),
    provideStorage(() => getStorage(firebaseApp)),
  ],
};
