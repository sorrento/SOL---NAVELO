// js/recorder.js - Controlador de Grabación de Pantalla + Micrófono con límite de 10s

class ScreenClipRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.stream = null;
    this.micStream = null;
    this.audioContext = null;
    this.analyser = null;
    this.animationFrameId = null;

    // Configuración de límites y tiempos
    this.maxDurationSeconds = 10;
    this.elapsedSeconds = 0;
    this.timerInterval = null;
    this.isPaused = false;
    this.state = 'idle'; // 'idle' | 'recording' | 'paused' | 'stopped'

    // Callbacks de eventos
    this.onTick = null; // (secondsRemaining, elapsedSeconds, progressPercent) => {}
    this.onStateChange = null; // (state) => {}
    this.onComplete = null; // (blob, duration, size) => {}
    this.onError = null; // (errorMsg) => {}
    this.onVolumeChange = null; // (volume 0-100) => {}
  }

  async start(options = { withMic: true }) {
    this.recordedChunks = [];
    this.elapsedSeconds = 0;
    this.isPaused = false;

    try {
      // 1. Solicitar captura de pantalla
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          frameRate: { ideal: 30, max: 60 }
        },
        audio: true // Capturar audio del sistema / pestaña si está disponible
      });

      // Pistas a mezclar
      const audioTracks = [];
      const displayAudioTracks = displayStream.getAudioTracks();
      if (displayAudioTracks.length > 0) {
        audioTracks.push(...displayAudioTracks);
      }

      // 2. Solicitar micrófono si está habilitado
      if (options.withMic) {
        try {
          this.micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
          audioTracks.push(...this.micStream.getAudioTracks());
          this._setupAudioAnalyser(this.micStream);
        } catch (micErr) {
          console.warn('No se pudo acceder al micrófono o permiso denegado:', micErr);
          // Continuamos aunque falle el micro
        }
      }

      // 3. Crear stream compuesto
      let finalAudioTrack = null;

      if (audioTracks.length > 1) {
        // Mezclar pistas de audio mediante Web Audio API
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const dest = this.audioContext.createMediaStreamDestination();

        audioTracks.forEach((track) => {
          const singleTrackStream = new MediaStream([track]);
          const source = this.audioContext.createMediaStreamSource(singleTrackStream);
          source.connect(dest);
        });

        finalAudioTrack = dest.stream.getAudioTracks()[0];
      } else if (audioTracks.length === 1) {
        finalAudioTrack = audioTracks[0];
      }

      const combinedTracks = [...displayStream.getVideoTracks()];
      if (finalAudioTrack) {
        combinedTracks.push(finalAudioTrack);
      }

      this.stream = new MediaStream(combinedTracks);

      // Detectar cuando el usuario hace clic en "Dejar de compartir" en la barra nativa del navegador
      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (this.state === 'recording' || this.state === 'paused') {
            this.stop();
          }
        };
      }

      // 4. Seleccionar el mejor mimeType soportado
      const mimeType = this._getSupportedMimeType();
      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: mimeType,
        videoBitsPerSecond: 2500000 // 2.5 Mbps para alta nitidez en 10s
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this._cleanupMediaStreams();
        clearInterval(this.timerInterval);
        cancelAnimationFrame(this.animationFrameId);

        const blob = new Blob(this.recordedChunks, { type: mimeType });
        const finalDuration = this.elapsedSeconds;
        this.state = 'stopped';
        this._emitState();

        if (this.onComplete) {
          this.onComplete(blob, finalDuration, blob.size);
        }
      };

      // Iniciar grabación en bloques pequeños (100ms para precisión)
      this.mediaRecorder.start(100);
      this.state = 'recording';
      this._emitState();

      // Iniciar cronómetro con corte automático a los 10 segundos
      this._startTimer();

      return true;
    } catch (err) {
      console.error('Error al iniciar la grabación:', err);
      this._cleanupMediaStreams();
      if (this.onError) {
        this.onError(err.message || 'Error al iniciar la captura de pantalla');
      }
      return false;
    }
  }

  pause() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      this.isPaused = true;
      this.state = 'paused';
      this._emitState();
    }
  }

  resume() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      this.isPaused = false;
      this.state = 'recording';
      this._emitState();
    }
  }

  stop() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  cancel() {
    this._cleanupMediaStreams();
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animationFrameId);
    this.recordedChunks = [];
    this.state = 'idle';
    this._emitState();
  }

  _startTimer() {
    clearInterval(this.timerInterval);
    const startTime = Date.now();
    let accumulatedTime = this.elapsedSeconds;

    this.timerInterval = setInterval(() => {
      if (!this.isPaused) {
        this.elapsedSeconds += 0.1; // precisión décimas
        const progress = Math.min(100, (this.elapsedSeconds / this.maxDurationSeconds) * 100);
        const remaining = Math.max(0, this.maxDurationSeconds - this.elapsedSeconds);

        if (this.onTick) {
          this.onTick(remaining, this.elapsedSeconds, progress);
        }

        // LÍMITE ESTRICTO DE 10 SEGUNDOS
        if (this.elapsedSeconds >= this.maxDurationSeconds) {
          this.elapsedSeconds = this.maxDurationSeconds;
          if (this.onTick) {
            this.onTick(0, this.maxDurationSeconds, 100);
          }
          this.stop();
        }
      }
    }, 100);
  }

  _setupAudioAnalyser(audioStream) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(audioStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkVolume = () => {
        if (this.state === 'recording' || this.state === 'paused') {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
          }
          const average = sum / bufferLength;
          const volumePercent = Math.min(100, Math.round((average / 128) * 100));

          if (this.onVolumeChange) {
            this.onVolumeChange(volumePercent);
          }

          this.animationFrameId = requestAnimationFrame(checkVolume);
        }
      };

      checkVolume();
    } catch (e) {
      console.warn('No se pudo inicializar el analizador de volumen:', e);
    }
  }

  _getSupportedMimeType() {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4;codecs=h264,aac',
      'video/mp4'
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return '';
  }

  _cleanupMediaStreams() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }

  _emitState() {
    if (this.onStateChange) {
      this.onStateChange(this.state);
    }
  }
}

window.ScreenClipRecorder = ScreenClipRecorder;
