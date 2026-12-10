import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'captura',
    loadComponent: () => import('./captura/captura.page').then((m) => m.CapturaPage),
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: '',
    redirectTo: 'captura',
    pathMatch: 'full',
  },
];
