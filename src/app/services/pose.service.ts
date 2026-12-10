import { Injectable } from '@angular/core';
import {
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';

/** Modelo ligero de BlazePose (33 puntos del cuerpo). */
const MODELO_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

/** Puntos usados para decidir si la detección del jugador es válida:
 *  hombros (11, 12), codos (13, 14), muñecas (15, 16) y caderas (23, 24). */
const PUNTOS_CLAVE = [11, 12, 13, 14, 15, 16, 23, 24];

/** Visibilidad media mínima de los puntos clave para considerar la detección válida. */
export const UMBRAL_VISIBILIDAD = 0.5;

@Injectable({ providedIn: 'root' })
export class PoseService {
  private landmarker?: PoseLandmarker;

  /** Carga los archivos WASM (copiados desde node_modules) y el modelo de pose. */
  async iniciar(): Promise<void> {
    if (this.landmarker) return;
    const wasmUrl = new URL('mediapipe/wasm', document.baseURI).href;
    const vision = await FilesetResolver.forVisionTasks(wasmUrl);

    const opciones = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath: MODELO_URL, delegate },
      runningMode: 'VIDEO' as const,
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    try {
      this.landmarker = await PoseLandmarker.createFromOptions(vision, opciones('GPU'));
    } catch {
      // Algunos teléfonos no admiten GPU en el navegador: se usa la CPU.
      this.landmarker = await PoseLandmarker.createFromOptions(vision, opciones('CPU'));
    }
  }

  /** Estima la pose en el cuadro actual del video. */
  detectar(video: HTMLVideoElement, marcaTiempoMs: number): PoseLandmarkerResult | undefined {
    return this.landmarker?.detectForVideo(video, marcaTiempoMs);
  }

  /** Devuelve true si los puntos clave del jugador son suficientemente visibles. */
  esDeteccionValida(puntos: NormalizedLandmark[]): boolean {
    const visibilidades = PUNTOS_CLAVE.map((i) => puntos[i]?.visibility ?? 0);
    const media = visibilidades.reduce((a, b) => a + b, 0) / visibilidades.length;
    return media >= UMBRAL_VISIBILIDAD;
  }

  cerrar(): void {
    this.landmarker?.close();
    this.landmarker = undefined;
  }
}
