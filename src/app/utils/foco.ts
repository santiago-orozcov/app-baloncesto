/** Evita el aviso de accesibilidad de Ionic al cambiar de página con un botón enfocado. */
export function quitarFoco(): void {
  (document.activeElement as HTMLElement | null)?.blur();
}
