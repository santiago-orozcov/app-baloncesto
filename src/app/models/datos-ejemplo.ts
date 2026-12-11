import type { Ejercicio, Grupo, Jugador } from './sesion.models';

/** Datos de ejemplo: no corresponden a jugadores reales. */
function jugadores(prefijo: string, cantidad: number): Jugador[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `${prefijo}-${n}`, codigo: `J${n}`, nombre: `Jugador ${n}` };
  });
}

export const GRUPOS: Grupo[] = [
  { id: 'g1', nombre: '1er grupo', edades: '5 a 11 años', jugadores: jugadores('g1', 8) },
  { id: 'g2', nombre: '2do grupo', edades: '12 a 16 años', jugadores: jugadores('g2', 8) },
  { id: 'g3', nombre: '3er grupo', edades: '16 a 19 años', jugadores: jugadores('g3', 8) },
  { id: 'gm', nombre: 'Grupo de mujeres', edades: '12 a 18 años', jugadores: jugadores('gm', 8) },
];

/** Distancias de referencia; las definitivas se acuerdan con los entrenadores en la Fase 1. */
export const EJERCICIOS: Ejercicio[] = [
  { id: 'corto', nombre: 'Tiro corto', distanciaM: 2, descripcion: 'Cerca del aro, para trabajar la mecánica' },
  { id: 'media', nombre: 'Media distancia', distanciaM: 4.5, descripcion: 'Desde la zona de tiro libre' },
  { id: 'triple', nombre: 'Triple', distanciaM: 6.75, descripcion: 'Desde la línea de tres puntos (FIBA)' },
];
