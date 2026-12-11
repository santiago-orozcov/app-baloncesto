import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonFooter } from '@ionic/angular';
import { EJERCICIOS, GRUPOS } from '../models/datos-ejemplo';
import type { Ejercicio, Grupo, Modalidad } from '../models/sesion.models';
import { SesionService } from '../services/sesion.service';
import { quitarFoco } from '../utils/foco';

@Component({
  selector: 'app-configurar',
  templateUrl: 'configurar.page.html',
  styleUrl: 'configurar.page.scss',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonFooter],
})
export class ConfigurarPage {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  readonly grupos = GRUPOS;
  readonly ejercicios = EJERCICIOS;
  readonly opcionesSeries = [1, 2, 3, 4, 5];
  readonly opcionesTiros = [5, 10, 15, 20];

  readonly grupo = signal<Grupo>(GRUPOS[0]);
  readonly ejercicio = signal<Ejercicio>(EJERCICIOS[0]);
  readonly modalidad = signal<Modalidad>('series');
  readonly numSeries = signal(3);
  readonly tirosPorSerie = signal(10);
  /** Ids de los jugadores presentes (por defecto, todos los del grupo). */
  readonly presentes = signal<Set<string>>(new Set(GRUPOS[0].jugadores.map((j) => j.id)));

  constructor() {
    // Si se vuelve desde la captura, se recupera la configuración anterior.
    const previa = this.sesion.config();
    if (previa) {
      this.grupo.set(previa.grupo);
      this.ejercicio.set(previa.ejercicio);
      this.modalidad.set(previa.modalidad);
      this.numSeries.set(previa.numSeries);
      this.tirosPorSerie.set(previa.tirosPorSerie);
      this.presentes.set(new Set(previa.jugadores.map((j) => j.id)));
    }
  }

  readonly cantidadPresentes = computed(() => this.presentes().size);
  readonly puedeIniciar = computed(() => this.cantidadPresentes() > 0);

  distancia(m: number): string {
    return `${m.toLocaleString('es-EC', { maximumFractionDigits: 2 })} m`;
  }

  elegirGrupo(g: Grupo): void {
    this.grupo.set(g);
    this.presentes.set(new Set(g.jugadores.map((j) => j.id)));
  }

  alternarJugador(id: string): void {
    this.presentes.update((s) => {
      const nuevo = new Set(s);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  marcarTodos(todos: boolean): void {
    this.presentes.set(new Set(todos ? this.grupo().jugadores.map((j) => j.id) : []));
  }

  iniciar(): void {
    if (!this.puedeIniciar()) return;
    const jugadores = this.grupo().jugadores.filter((j) => this.presentes().has(j.id));
    this.sesion.iniciarSesion({
      grupo: this.grupo(),
      ejercicio: this.ejercicio(),
      modalidad: this.modalidad(),
      numSeries: this.numSeries(),
      tirosPorSerie: this.tirosPorSerie(),
      jugadores,
    });
    quitarFoco();
    this.router.navigateByUrl('/captura');
  }
}
