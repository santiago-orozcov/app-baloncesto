import { Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons, IonSpinner } from '@ionic/angular';
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Posicion } from '../models/sesion.models';
import { PoseService } from '../services/pose.service';
import { POSICIONES, SesionService, porcentaje } from '../services/sesion.service';
import { quitarFoco } from '../utils/foco';

type EstadoCamara = 'inactivo' | 'cargando' | 'activo' | 'error';

/** Un intento cuenta como "detectado" si hubo detección válida en este margen de tiempo. */
const VENTANA_DETECCION_MS = 1500;

@Component({
  selector: 'app-captura',
  templateUrl: 'captura.page.html',
  styleUrl: 'captura.page.scss',
  imports: [DecimalPipe, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons, IonSpinner],
})
export class CapturaPage implements OnDestroy {
  @ViewChild('video') private videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('lienzo') private lienzoRef!: ElementRef<HTMLCanvasElement>;

  private readonly pose = inject(PoseService);
  private readonly router = inject(Router);
  readonly sesion = inject(SesionService);

  readonly posiciones = POSICIONES;
  readonly estado = signal<EstadoCamara>('inactivo');
  readonly mensajeError = signal('');
  readonly detectado = signal(false);
  readonly fps = signal(0);

  readonly config = this.sesion.config;
  readonly jugador = this.sesion.jugadorActual;
  readonly resumen = this.sesion.resumenJugadorActual;

  readonly subtitulo = computed(() => {
    const c = this.config();
    if (!c) return '';
    const modo =
      c.modalidad === 'series' ? `Serie ${this.sesion.serieActual()}/${c.numSeries}` : 'Modalidad libre';
    return `${c.grupo.nombre} · ${c.ejercicio.nombre} (${formatoDistancia(c.ejercicio.distanciaM)}) · ${modo}`;
  });

  /** Serie recién terminada por el jugador actual (para mostrar su resultado). */
  readonly serieTerminada = computed(() => {
    const c = this.config();
    const r = this.resumen();
    if (!c || !r || c.modalidad !== 'series' || r.intentos === 0) return null;
    if (r.intentos % c.tirosPorSerie !== 0) return null;
    return r.series[r.intentos / c.tirosPorSerie - 1] ?? null;
  });

  /** Altura de cada barra de serie en el gráfico (0–100 %). */
  readonly barrasSeries = computed(() => {
    const c = this.config();
    const r = this.resumen();
    if (!c || !r) return [];
    return r.series.map((s) => ({ ...s, altura: porcentaje(s.aciertos, c.tirosPorSerie) }));
  });

  readonly jugadoresConEstado = computed(() => {
    const c = this.config();
    if (!c) return [];
    const total = this.sesion.totalTirosPorJugador();
    return this.sesion.resumenJugadores().map((r, i) => ({
      ...r,
      indice: i,
      actual: i === this.sesion.indiceJugador(),
      completo: Number.isFinite(total) && r.intentos >= total,
    }));
  });

  private stream?: MediaStream;
  private dibujo?: DrawingUtils;
  private animacion = 0;
  private ultimoTiempoVideo = -1;
  private ultimaDeteccionValida = Number.NEGATIVE_INFINITY;
  private cuadros = 0;
  private inicioFps = 0;

  constructor() {
    // Si se entra directo a /captura sin configurar la sesión, se vuelve a la configuración.
    if (!this.config()) this.router.navigateByUrl('/configurar');
  }

  async iniciarCamara(): Promise<void> {
    if (!this.videoRef || !this.lienzoRef) return;
    this.estado.set('cargando');
    this.mensajeError.set('');
    try {
      await this.pose.iniciar();
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const video = this.videoRef.nativeElement;
      video.srcObject = this.stream;
      await video.play();

      const lienzo = this.lienzoRef.nativeElement;
      lienzo.width = video.videoWidth;
      lienzo.height = video.videoHeight;
      this.dibujo = new DrawingUtils(lienzo.getContext('2d')!);

      this.inicioFps = performance.now();
      this.cuadros = 0;
      this.estado.set('activo');
      this.bucle();
    } catch (e) {
      this.detenerCamara();
      this.estado.set('error');
      this.mensajeError.set(describirError(e));
    }
  }

  detenerCamara(): void {
    cancelAnimationFrame(this.animacion);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.detectado.set(false);
    this.fps.set(0);
    if (this.estado() === 'activo') this.estado.set('inactivo');
  }

  /** El entrenador confirma el resultado de cada intento. */
  registrar(acierto: boolean): void {
    const detectado =
      this.estado() === 'activo' && performance.now() - this.ultimaDeteccionValida <= VENTANA_DETECCION_MS;
    this.sesion.registrar(acierto, detectado);
  }

  cambiarPosicion(p: Posicion): void {
    this.sesion.posicion.set(p);
  }

  finalizar(): void {
    this.detenerCamara();
    quitarFoco();
    this.router.navigateByUrl('/resumen');
  }

  ngOnDestroy(): void {
    this.detenerCamara();
  }

  /** Procesa cada cuadro nuevo del video: estima la pose y la dibuja. */
  private bucle = (): void => {
    if (!this.videoRef || !this.lienzoRef) return;
    const video = this.videoRef.nativeElement;
    if (video.readyState >= 2 && video.currentTime !== this.ultimoTiempoVideo) {
      this.ultimoTiempoVideo = video.currentTime;
      const ahora = performance.now();
      const resultado = this.pose.detectar(video, ahora);

      const lienzo = this.lienzoRef.nativeElement;
      const ctx = lienzo.getContext('2d')!;
      ctx.clearRect(0, 0, lienzo.width, lienzo.height);

      const puntos = resultado?.landmarks?.[0];
      const valido = !!puntos && this.pose.esDeteccionValida(puntos);
      if (puntos && this.dibujo) {
        this.dibujo.drawConnectors(puntos, PoseLandmarker.POSE_CONNECTIONS, {
          color: valido ? '#F2E600' : '#F59E0B',
          lineWidth: 4,
        });
        this.dibujo.drawLandmarks(puntos, { color: '#FFFFFF', fillColor: '#0C1437', radius: 4 });
      }
      if (valido) this.ultimaDeteccionValida = ahora;
      this.detectado.set(valido);

      this.cuadros++;
      if (ahora - this.inicioFps >= 1000) {
        this.fps.set(Math.round((this.cuadros * 1000) / (ahora - this.inicioFps)));
        this.cuadros = 0;
        this.inicioFps = ahora;
      }
    }
    this.animacion = requestAnimationFrame(this.bucle);
  };
}

function formatoDistancia(m: number): string {
  return `${m.toLocaleString('es-EC', { maximumFractionDigits: 2 })} m`;
}

function describirError(e: unknown): string {
  const nombre = (e as { name?: string })?.name;
  if (nombre === 'NotAllowedError') return 'Se negó el permiso de la cámara. Actívalo en el navegador y vuelve a intentar.';
  if (nombre === 'NotFoundError') return 'No se encontró ninguna cámara en este dispositivo.';
  if (nombre === 'NotReadableError') return 'La cámara está siendo usada por otra aplicación.';
  if (!window.isSecureContext) return 'La cámara solo funciona con HTTPS o en localhost.';
  return 'No se pudo iniciar la captura: ' + ((e as Error)?.message ?? String(e));
}
