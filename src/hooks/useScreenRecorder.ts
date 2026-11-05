import { useState, useRef, useCallback, useEffect } from 'react';
import fixWebmDuration from 'fix-webm-duration';
import { extractKeyFrameFromVideo } from '../utils/videoFrameExtractor';
import { systemSettingsService } from '../services/systemSettingsService';
import { DEFAULT_SYSTEM_SETTINGS } from '../types/systemConfig';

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

export function useScreenRecorder() {
  const [maxDurationSeconds, setMaxDurationSeconds] = useState<number>(
    DEFAULT_SYSTEM_SETTINGS.videoMaxDurationSeconds // 120s
  );
  const maxDurationRef = useRef<number>(DEFAULT_SYSTEM_SETTINGS.videoMaxDurationSeconds);
  maxDurationRef.current = maxDurationSeconds;

  const [state, setState] = useState<RecorderState>('idle');
  const [elapsed, setElapsed] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0);
  const [recordedResult, setRecordedResult] = useState<RecorderResult | null>(null);
  const [hasStream, setHasStream] = useState<boolean>(false);
  const [streamTrackLabel, setStreamTrackLabel] = useState<string>('');

  // Escuchar configuración global de tiempo de grabación de vídeo
  useEffect(() => {
    const unsub = systemSettingsService.subscribeSettings((settings) => {
      if (settings?.videoMaxDurationSeconds && settings.videoMaxDurationSeconds > 0) {
        setMaxDurationSeconds(settings.videoMaxDurationSeconds);
      }
    });
    return () => unsub();
  }, []);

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
  const audioDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);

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
        let label = videoTrack.label || 'Linked tab';
        // If the browser returns an internal MediaStream URI from Edge/Chrome (e.g., web-contents-media-stream://...)
        if (label.startsWith('web-contents-media-stream:') || label.startsWith('screen:') || label.startsWith('window:')) {
          label = 'Selected browser tab';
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

  // Medidor de volumen y setup de audio
  const startVolumeMeter = (audioCtx: AudioContext, stream: MediaStream) => {
    try {
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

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
    audioDestinationRef.current = null;
    analyserRef.current = null;
    setVolume(0);
  };

  // Iniciar grabación de 10s
  const startRecording = useCallback(async (withMic: boolean = true) => {
    try {
      const displayStream = await ensureDisplayStream();
      chunksRef.current = [];

      // Inicializar AudioContext para mezclar las pistas en un solo canal/track de salida
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const audioDest = audioCtx.createMediaStreamDestination();
      audioDestinationRef.current = audioDest;
      let hasAudioSource = false;

      // 1. Audio de pantalla / pestaña compartida si el usuario lo compartió
      const displayAudio = displayStream.getAudioTracks();
      if (displayAudio.length > 0) {
        try {
          const displayAudioStream = new MediaStream([displayAudio[0]]);
          const displaySource = audioCtx.createMediaStreamSource(displayAudioStream);
          displaySource.connect(audioDest);
          hasAudioSource = true;
        } catch (e) {
          console.warn('No se pudo conectar audio de pantalla a la mezcla:', e);
        }
      }

      // 2. Micrófono
      if (withMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true }
          });
          micStreamRef.current = micStream;
          const micTrack = micStream.getAudioTracks()[0];
          if (micTrack) {
            const micSource = audioCtx.createMediaStreamSource(micStream);
            micSource.connect(audioDest);
            hasAudioSource = true;
            startVolumeMeter(audioCtx, micStream);
          }

          // Iniciar reconocimiento de voz en paralelo
          const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          speechTranscriptRef.current = '';
          if (SpeechRecognition) {
            try {
              const recognition = new SpeechRecognition();
              recognition.continuous = true;
              recognition.interimResults = true;
              const langPref = localStorage.getItem('ticketator_dictation_lang') || 'es';
              recognition.lang = langPref === 'en' ? 'en-US' : 'es-ES';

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

      // Stream combinado: vídeo + pista de audio mezclada
      const videoTrack = displayStream.getVideoTracks()[0];
      const audioTracks = hasAudioSource ? audioDest.stream.getAudioTracks() : [];
      const combined = new MediaStream([videoTrack, ...audioTracks]);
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

        const rawBlob = new Blob(chunksRef.current, { type: mimeType });
        const durationMs = Date.now() - startTimeRef.current;
        const finalDuration = durationMs / 1000;

        let fixedBlob = rawBlob;
        try {
          // Si el contenedor es WebM, inyectamos la duración exacta en las cabeceras EBML
          // para evitar que la barra de reproducción retroceda o muestre Infinity/duración errónea.
          if (mimeType.includes('webm')) {
            fixedBlob = await fixWebmDuration(rawBlob, durationMs, { logger: false });
          }
        } catch (fixErr) {
          console.warn('No se pudo inyectar la duración en los metadatos WebM:', fixErr);
          fixedBlob = rawBlob;
        }

        const videoUrl = URL.createObjectURL(fixedBlob);

        // Extraer frame clave del vídeo (al segundo ~2.5 o mitad del clip)
        const frameData = await extractKeyFrameFromVideo(fixedBlob, 2.5);

        const maxSec = maxDurationRef.current;
        const result: RecorderResult = {
          blob: fixedBlob,
          duration: Math.min(maxSec, finalDuration),
          size: fixedBlob.size,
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

      // Temporizador dinámico de grabación (default 120s)
      const interval = window.setInterval(() => {
        const timePassed = (Date.now() - startTimeRef.current) / 1000;
        const currentLimit = maxDurationRef.current;
        setElapsed(Math.min(currentLimit, timePassed));

        if (Date.now() - startTimeRef.current >= currentLimit * 1000) {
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
    maxDurationSeconds,
    remaining: Math.max(0, maxDurationSeconds - elapsed),
    progress: Math.min(100, (elapsed / maxDurationSeconds) * 100),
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
