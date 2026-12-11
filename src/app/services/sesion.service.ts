import { Injectable, computed, signal } from '@angular/core';
import type { ConfigSesion, Intento, Jugador, Posicion } from '../models/sesion.models';

export const POSICIONES: Posicion[] = ['frontal', 'lateral', 'diagonal'];

export interface ResumenSerie {
  serie: number;
  intentos: number;
  aciertos: number;
  efectividad: number;
}

export interface ResumenJugador {
  jugador: Jugador;
  intentos: number;
  aciertos: number;
  efectividad: number;
  series: ResumenSerie[];
}

export interface ResumenPosicion {
  posicion: Posicion;
  intentos: number;
  detectados: number;
  deteccion: number;
}

export function porcentaje(parte: number, total: number): number {
  return total > 0 ? (parte / total) * 100 : 0;
}

/** Estado de la sesión de entrenamiento en curso (en memoria; luego se guardará en Supabase). */
@Injectable({ providedIn: 'root' })
export class SesionService {
  readonly config = signal<ConfigSesion | null>(null);
  readonly intentos = signal<Intento[]>([]);
  readonly indiceJugador = signal(0);
  readonly posicion = signal<Posicion>('frontal');
  readonly inicio = signal<Date | null>(null);

  readonly jugadorActual = computed(() => {
    const c = this.config();
    return c ? c.jugadores[this.indiceJugador()] ?? null : null;
  });

  readonly jugadorSiguiente = computed(() => {
    const c = this.config();
    if (!c || c.jugadores.length < 2) return null;
    return c.jugadores[(this.indiceJugador() + 1) % c.jugadores.length];
  });

  readonly intentosJugadorActual = computed(() => {
    const j = this.jugadorActual();
    return j ? this.intentos().filter((i) => i.jugadorId === j.id) : [];
  });

  readonly totalTirosPorJugador = computed(() => {
    const c = this.config();
    return c && c.modalidad === 'series' ? c.numSeries * c.tirosPorSerie : Infinity;
  });

  /** Serie en curso del jugador actual (1, 2, 3…). */
  readonly serieActual = computed(() => {
    const c = this.config();
    if (!c || c.modalidad === 'libre') return 1;
    const hechos = this.intentosJugadorActual().length;
    return Math.min(Math.floor(hechos / c.tirosPorSerie) + 1, c.numSeries);
  });

  /** Tiros realizados dentro de la serie en curso. */
  readonly tirosEnSerie = computed(() => {
    const c = this.config();
    const hechos = this.intentosJugadorActual().length;
    if (!c || c.modalidad === 'libre') return hechos;
    if (hechos >= this.totalTirosPorJugador()) return c.tirosPorSerie;
    return hechos % c.tirosPorSerie;
  });

  readonly jugadorCompleto = computed(
    () => this.intentosJugadorActual().length >= this.totalTirosPorJugador(),
  );

  readonly resumenJugadorActual = computed(() => {
    const j = this.jugadorActual();
    return j ? this.resumirJugador(j) : null;
  });

  readonly resumenJugadores = computed<ResumenJugador[]>(() => {
    const c = this.config();
    return c ? c.jugadores.map((j) => this.resumirJugador(j)) : [];
  });

  /** Fase 2: porcentaje de intentos con detección válida, según la posición del teléfono. */
  readonly resumenPosiciones = computed<ResumenPosicion[]>(() =>
    POSICIONES.map((posicion) => {
      const lista = this.intentos().filter((i) => i.posicion === posicion);
      const detectados = lista.filter((i) => i.detectado).length;
      return { posicion, intentos: lista.length, detectados, deteccion: porcentaje(detectados, lista.length) };
    }),
  );

  readonly totales = computed(() => {
    const lista = this.intentos();
    const aciertos = lista.filter((i) => i.acierto).length;
    return { intentos: lista.length, aciertos, efectividad: porcentaje(aciertos, lista.length) };
  });

  iniciarSesion(config: ConfigSesion): void {
    this.config.set(config);
    this.intentos.set([]);
    this.indiceJugador.set(0);
    this.inicio.set(new Date());
  }

  /** Registra un intento del jugador actual. Devuelve false si ya completó sus series. */
  registrar(acierto: boolean, detectado: boolean): boolean {
    const j = this.jugadorActual();
    if (!j || this.jugadorCompleto()) return false;
    const intento: Intento = {
      jugadorId: j.id,
      serie: this.serieActual(),
      acierto,
      detectado,
      posicion: this.posicion(),
      marcaTiempo: Date.now(),
    };
    this.intentos.update((lista) => [...lista, intento]);
    return true;
  }

  deshacerUltimo(): void {
    const j = this.jugadorActual();
    if (!j) return;
    this.intentos.update((lista) => {
      const idx = lista.map((i) => i.jugadorId).lastIndexOf(j.id);
      return idx < 0 ? lista : lista.filter((_, k) => k !== idx);
    });
  }

  siguienteJugador(): void {
    const c = this.config();
    if (c) this.indiceJugador.update((i) => (i + 1) % c.jugadores.length);
  }

  elegirJugador(indice: number): void {
    this.indiceJugador.set(indice);
  }

  private resumirJugador(jugador: Jugador): ResumenJugador {
    const c = this.config();
    const lista = this.intentos().filter((i) => i.jugadorId === jugador.id);
    const aciertos = lista.filter((i) => i.acierto).length;
    const numSeries = c?.modalidad === 'series' ? c.numSeries : 1;
    const series = Array.from({ length: numSeries }, (_, k) => {
      const deSerie = lista.filter((i) => i.serie === k + 1);
      const ac = deSerie.filter((i) => i.acierto).length;
      return { serie: k + 1, intentos: deSerie.length, aciertos: ac, efectividad: porcentaje(ac, deSerie.length) };
    });
    return { jugador, intentos: lista.length, aciertos, efectividad: porcentaje(aciertos, lista.length), series };
  }
}
