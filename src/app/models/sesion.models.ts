export type Posicion = 'frontal' | 'lateral' | 'diagonal';
export type Modalidad = 'libre' | 'series';

export interface Jugador {
  id: string;
  codigo: string;
  nombre: string;
}

export interface Grupo {
  id: string;
  nombre: string;
  edades: string;
  jugadores: Jugador[];
}

export interface Ejercicio {
  id: string;
  nombre: string;
  /** Distancia del lanzamiento en metros (definida por el ejercicio). */
  distanciaM: number;
  descripcion: string;
}

export interface ConfigSesion {
  grupo: Grupo;
  ejercicio: Ejercicio;
  modalidad: Modalidad;
  numSeries: number;
  tirosPorSerie: number;
  /** Jugadores presentes, en el orden de la fila de turnos. */
  jugadores: Jugador[];
}

export interface Intento {
  jugadorId: string;
  /** Número de serie (1, 2, 3…). En modalidad libre siempre es 1. */
  serie: number;
  acierto: boolean;
  /** Hubo detección válida de la pose al registrar el intento. */
  detectado: boolean;
  posicion: Posicion;
  marcaTiempo: number;
}
