import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'configurar',
    loadComponent: () => import('./configurar/configurar.page').then((m) => m.ConfigurarPage),
  },
  {
    path: 'captura',
    loadComponent: () => import('./captura/captura.page').then((m) => m.CapturaPage),
  },
  {
    path: 'resumen',
    loadComponent: () => import('./resumen/resumen.page').then((m) => m.ResumenPage),
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: '',
    redirectTo: 'configurar',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'configurar',
  },
];
