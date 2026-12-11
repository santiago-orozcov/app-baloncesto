import { Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons, IonFooter, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowBack } from 'ionicons/icons';
import { SesionService } from '../services/sesion.service';
import { quitarFoco } from '../utils/foco';

@Component({
  selector: 'app-resumen',
  templateUrl: 'resumen.page.html',
  styleUrl: 'resumen.page.scss',
  imports: [DatePipe, DecimalPipe, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons, IonFooter, IonIcon],
})
export class ResumenPage {
  private readonly router = inject(Router);
  readonly sesion = inject(SesionService);
  readonly config = this.sesion.config;

  /** Jugadores ordenados por efectividad (solo los que lanzaron). */
  readonly ranking = computed(() =>
    this.sesion
      .resumenJugadores()
      .filter((r) => r.intentos > 0)
      .sort((a, b) => b.efectividad - a.efectividad),
  );

  readonly sinTiros = computed(() => this.sesion.resumenJugadores().filter((r) => r.intentos === 0));

  constructor() {
    addIcons({ arrowBack });
    if (!this.config()) this.router.navigateByUrl('/configurar');
  }

  volverACaptura(): void {
    quitarFoco();
    this.router.navigateByUrl('/captura');
  }

  nuevaSesion(): void {
    quitarFoco();
    this.router.navigateByUrl('/configurar');
  }
}
