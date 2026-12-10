import { Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButton,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonSpinner,
} from '@ionic/angular';
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision';
import { PoseService } from '../services/pose.service';

type Posicion = 'frontal' | 'lateral' | 'diagonal';
type Estado = 'inactivo' | 'cargando' | 'activo' | 'error';

interface Conteo {
  intentos: number;
  aciertos: number;
  /** Intentos en los que la pose del jugador se detectó correctamente. */
  detectados: number;
}

/** Un intento cuenta como "detectado" si hubo detección válida en este margen de tiempo. */
const VENTANA_DETECCION_MS = 1500;
const POSICIONES: Posicion[] = ['frontal', 'lateral', 'diagonal'];
const vacio = (): Conteo => ({ intentos: 0, aciertos: 0, detectados: 0 });

@Component({
  selector: 'app-captura',
  templateUrl: 'captura.page.html',
  styleUrl: 'captura.page.scss',
  imports: [
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButton,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonSpinner,
  ],
})
export class CapturaPage implements OnDestroy {
  @ViewChild('video', { static: true }) private videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('lienzo', { static: true }) private lienzoRef!: ElementRef<HTMLCanvasElement>;

  private readonly pose = inject(PoseService);

  readonly posiciones = POSICIONES;
  readonly estado = signal<Estado>('inactivo');
  readonly mensajeError = signal('');
  readonly detectado = signal(false);
  readonly fps = signal(0);
  readonly posicion = signal<Posicion>('frontal');
  readonly conteos = signal<Record<Posicion, Conteo>>({
    frontal: vacio(),
    lateral: vacio(),
    diagonal: vacio(),
  });

  /** Conteo de la posición seleccionada. */
  readonly actual = computed(() => this.conteos()[this.posicion()]);
  readonly efectividad = computed(() => porcentaje(this.actual().aciertos, this.actual().intentos));

  /** Resumen por posición del teléfono (Fase 2: análisis de la captura). */
  readonly resumen = computed(() =>
    POSICIONES.map((p) => {
      const c = this.conteos()[p];
      return {
        posicion: p,
        ...c,
        efectividad: porcentaje(c.aciertos, c.intentos),
        deteccion: porcentaje(c.detectados, c.intentos),
      };
    }),
  );

  private stream?: MediaStream;
  private dibujo?: DrawingUtils;
  private animacion = 0;
  private ultimoTiempoVideo = -1;
  private ultimaDeteccionValida = Number.NEGATIVE_INFINITY;
  private cuadros = 0;
  private inicioFps = 0;

  async iniciar(): Promise<void> {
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
      this.detener();
      this.estado.set('error');
      this.mensajeError.set(describirError(e));
    }
  }

  detener(): void {
    cancelAnimationFrame(this.animacion);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.detectado.set(false);
    this.fps.set(0);
    if (this.estado() === 'activo') this.estado.set('inactivo');
  }

  /** Registra un intento. El entrenador confirma si fue acierto o fallo. */
  registrar(acierto: boolean): void {
    const detectado = performance.now() - this.ultimaDeteccionValida <= VENTANA_DETECCION_MS;
    const p = this.posicion();
    this.conteos.update((c) => ({
      ...c,
      [p]: {
        intentos: c[p].intentos + 1,
        aciertos: c[p].aciertos + (acierto ? 1 : 0),
        detectados: c[p].detectados + (detectado ? 1 : 0),
      },
    }));
  }

  cambiarPosicion(valor: unknown): void {
    if (POSICIONES.includes(valor as Posicion)) this.posicion.set(valor as Posicion);
  }

  reiniciarPosicion(): void {
    const p = this.posicion();
    this.conteos.update((c) => ({ ...c, [p]: vacio() }));
  }

  ngOnDestroy(): void {
    this.detener();
  }

  /** Procesa cada cuadro nuevo del video: estima la pose y la dibuja. */
  private bucle = (): void => {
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
          color: valido ? '#00E676' : '#FFC400',
          lineWidth: 4,
        });
        this.dibujo.drawLandmarks(puntos, { color: '#FFFFFF', fillColor: '#1565C0', radius: 4 });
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

function porcentaje(parte: number, total: number): number {
  return total > 0 ? (parte / total) * 100 : 0;
}

function describirError(e: unknown): string {
  const nombre = (e as { name?: string })?.name;
  if (nombre === 'NotAllowedError') return 'Se negó el permiso de la cámara. Actívalo en el navegador y vuelve a intentar.';
  if (nombre === 'NotFoundError') return 'No se encontró ninguna cámara en este dispositivo.';
  if (nombre === 'NotReadableError') return 'La cámara está siendo usada por otra aplicación.';
  if (!window.isSecureContext) return 'La cámara solo funciona con HTTPS o en localhost.';
  return 'No se pudo iniciar la captura: ' + ((e as Error)?.message ?? String(e));
}
