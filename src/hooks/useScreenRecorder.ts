import { useState, useRef, useCallback, useEffect } from 'react';
import { extractKeyFrameFromVideo } from '../utils/videoFrameExtractor';

export type RecorderState = 'idle' | 'recording' | 'paused' | 'stopped';

export interface RecorderResult {
  blob: Blob;
  duration: number;
  size: number;
  url: string;
  transcription?: string;
  thumbnailBlob?: Blob;
  thumbnailUrl?: string;
}

const MAX_DURATION_MS = 10000; // 10 segundos

export function useScreenRecorder() {
  const [state, setState] = useState<RecorderState>('idle');
  const [elapsed, setElapsed] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0);
  const [recordedResult, setRecordedResult] = useState<RecorderResult | null>(null);
  const [hasStream, setHasStream] = useState<boolean>(false);
  const [streamTrackLabel, setStreamTrackLabel] = useState<string>('');

  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const combinedStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const speechRecognitionRef = useRef<any>(null);
  const speechTranscriptRef = useRef<string>('');

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Solicitar flujo de pantalla persistente
  const ensureDisplayStream = async (): Promise<MediaStream> => {
    if (displayStreamRef.current && displayStreamRef.current.active) {
      return displayStreamRef.current;
    }

    try {
      // Estándar Chromium / Edge para redirigir a la pestaña compartida
      const displayMediaOptions: any = {
        video: {
          displaySurface: 'browser',
          frameRate: { ideal: 30, max: 60 }
        },
        audio: true,
        // Forzar cambio inmediato de foco a la pestaña elegida
        selfBrowserSurface: 'exclude',
        preferCurrentTab: false,
        surfaceSwitching: 'include',
        systemAudio: 'exclude',
        monitorTypeSurfaces: 'exclude'
      };

      const stream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        let label = videoTrack.label || 'Pestaña vinculada';
        // Si el navegador devuelve un URI interno de MediaStream de Edge/Chrome (ej: web-contents-media-stream://...)
        if (label.startsWith('web-contents-media-stream:') || label.startsWith('screen:') || label.startsWith('window:')) {
          label = 'Pestaña seleccionada del navegador';
        }
        setStreamTrackLabel(label);
      }

      // Si el usuario detiene la pantalla desde el aviso del navegador
      videoTrack.onended = () => {
        displayStreamRef.current = null;
        setHasStream(false);
        setStreamTrackLabel('');
      };

      displayStreamRef.current = stream;
      setHasStream(true);
      return stream;
    } catch (err) {
      console.error('Error al capturar pantalla:', err);
      throw err;
    }
  };

  const selectScreen = async (): Promise<boolean> => {
    try {
      await ensureDisplayStream();
      return true;
    } catch (e) {
      return false;
    }
  };

  // Medidor de volumen
  const startVolumeMeter = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = ctx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        const normalized = Math.min(100, Math.round((avg / 128) * 100));
        setVolume(normalized);
        animFrameRef.current = requestAnimationFrame(updateVolume);
      };

      updateVolume();
    } catch (e) {
      console.warn('No se pudo inicializar vúmetro de audio:', e);
    }
  };

  const stopVolumeMeter = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setVolume(0);
  };

  // Iniciar grabación de 10s
  const startRecording = useCallback(async (withMic: boolean = true) => {
    try {
      const displayStream = await ensureDisplayStream();
      chunksRef.current = [];

      let combinedAudioTracks: MediaStreamTrack[] = [];
      const displayAudio = displayStream.getAudioTracks();
      if (displayAudio.length > 0) {
        combinedAudioTracks.push(displayAudio[0]);
      }

      if (withMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true }
          });
          micStreamRef.current = micStream;
          const micTrack = micStream.getAudioTracks()[0];
          if (micTrack) {
            combinedAudioTracks.push(micTrack);
            startVolumeMeter(micStream);
          }

          // Iniciar reconocimiento de voz en paralelo
          const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          speechTranscriptRef.current = '';
          if (SpeechRecognition) {
            try {
              const recognition = new SpeechRecognition();
              recognition.continuous = true;
              recognition.interimResults = true;
              recognition.lang = 'es-ES';

              recognition.onresult = (event: any) => {
                let current = '';
                for (let i = 0; i < event.results.length; i++) {
                  current += event.results[i][0].transcript + ' ';
                }
                speechTranscriptRef.current = current.trim();
              };

              recognition.onerror = (e: any) => {
                console.warn('SpeechRecognition error durante grabación:', e);
              };

              recognition.start();
              speechRecognitionRef.current = recognition;
            } catch (recErr) {
              console.warn('No se pudo inicializar SpeechRecognition en paralelo:', recErr);
            }
          }
        } catch (e) {
          console.warn('Micrófono denegado o no disponible:', e);
        }
      }

      // Stream combinado
      const videoTrack = displayStream.getVideoTracks()[0];
      const combined = new MediaStream([videoTrack, ...combinedAudioTracks]);
      combinedStreamRef.current = combined;

      // MediaRecorder con fallback de codecs
      let mimeType = 'video/webm;codecs=vp9,opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=vp8,opus';
      }
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
      }

      const recorder = new MediaRecorder(combined, {
        mimeType,
        videoBitsPerSecond: 2500000
      });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stopVolumeMeter();
        if (speechRecognitionRef.current) {
          try {
            speechRecognitionRef.current.stop();
          } catch (_) {}
          speechRecognitionRef.current = null;
        }

        if (micStreamRef.current) {
          micStreamRef.current.getTracks().forEach(t => t.stop());
          micStreamRef.current = null;
        }

        const fullBlob = new Blob(chunksRef.current, { type: mimeType });
        const finalDuration = (Date.now() - startTimeRef.current) / 1000;
        const videoUrl = URL.createObjectURL(fullBlob);

        // Extraer frame clave del vídeo (al segundo ~2.5 o mitad del clip)
        const frameData = await extractKeyFrameFromVideo(fullBlob, 2.5);

        const result: RecorderResult = {
          blob: fullBlob,
          duration: Math.min(10, finalDuration),
          size: fullBlob.size,
          url: videoUrl,
          transcription: speechTranscriptRef.current.trim() || undefined,
          thumbnailBlob: frameData?.blob,
          thumbnailUrl: frameData?.previewUrl
        };

        setRecordedResult(result);
        setState('stopped');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(200); // chunk cada 200ms
      startTimeRef.current = Date.now();
      setState('recording');
      setElapsed(0);

      // Temporizador de 10s
      const interval = window.setInterval(() => {
        const timePassed = (Date.now() - startTimeRef.current) / 1000;
        setElapsed(Math.min(10, timePassed));

        if (Date.now() - startTimeRef.current >= MAX_DURATION_MS) {
          window.clearInterval(interval);
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }
      }, 100);

      timerRef.current = interval;
    } catch (err) {
      console.error('Error al iniciar grabación:', err);
      setState('idle');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const resetRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    stopVolumeMeter();
    if (recordedResult?.url) {
      URL.revokeObjectURL(recordedResult.url);
    }
    setRecordedResult(null);
    setElapsed(0);
    setState('idle');
  }, [recordedResult]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopVolumeMeter();
    };
  }, []);

  return {
    state,
    elapsed,
    remaining: Math.max(0, 10 - elapsed),
    progress: Math.min(100, (elapsed / 10) * 100),
    volume,
    recordedResult,
    hasStream,
    streamTrackLabel,
    selectScreen,
    startRecording,
    stopRecording,
    resetRecording
  };
}
