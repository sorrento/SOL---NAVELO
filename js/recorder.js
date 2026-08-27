// js/recorder.js - Controlador optimizado para modo pestaña, auto-enfoque y persistencia

class ScreenClipRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.recordedChunks = [];
    
    // Streams persistentes
    this.displayStream = null;
    this.micStream = null;
    this.audioContext = null;
    this.analyser = null;
    this.animationFrameId = null;

    // Configuración
    this.maxDurationSeconds = 10;
    this.elapsedSeconds = 0;
    this.timerInterval = null;
    this.isPaused = false;
    this.state = 'idle'; // 'idle' | 'recording' | 'paused' | 'stopped'

    // Callbacks
    this.onTick = null;
    this.onStateChange = null;
    this.onComplete = null;
    this.onError = null;
    this.onVolumeChange = null;
    this.onStreamDetached = null;
  }

  hasActiveStream() {
    return this.displayStream && this.displayStream.active && this.displayStream.getVideoTracks().some(t => t.readyState === 'live');
  }

  // Pre-conectar la pantalla/pestaña obligando a modo pestaña y haciendo foco automático
  async connectStream(options = { withMic: true }) {
    if (this.hasActiveStream()) {
      return true;
    }

    try {
      // 1. Forzar preselección de pestaña y auto-enfoque al seleccionarla
      this.displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'browser', // Prioriza y preselecciona pestaña de Chrome/Edge
          frameRate: { ideal: 30, max: 60 }
        },
        audio: true,
        preferCurrentTab: false,
        surfaceSwitching: 'include',
        systemAudio: 'exclude',
        selfBrowserSurface: 'exclude',
        monitorTypeSurfaces: 'exclude', // Deshabilita la opción de monitor completo cuando el navegador lo soporta
        // Auto-enfoque hacia la pestaña seleccionada
        controller: typeof CaptureController !== 'undefined' ? (() => {
          const c = new CaptureController();
          c.setFocusBehavior('focus-captured-surface');
          return c;
        })() : undefined
      });

      // Detectar cuando el usuario desconecta la pestaña
      const videoTrack = this.displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.disconnectStream();
          if (this.onStreamDetached) {
            this.onStreamDetached();
          }
        };
      }

      // 2. Conectar micrófono
      if (options.withMic && !this.micStream) {
        try {
          this.micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
        } catch (micErr) {
          console.warn('Micro no disponible o denegado:', micErr);
        }
      }

      return true;
    } catch (err) {
      console.error('Error al capturar pestaña:', err);
      this.disconnectStream();
      if (this.onError) {
        this.onError('Permiso cancelado o no se seleccionó ninguna pestaña.');
      }
      return false;
    }
  }

  async start(options = { withMic: true }) {
    this.recordedChunks = [];
    this.elapsedSeconds = 0;
    this.isPaused = false;

    if (!this.hasActiveStream()) {
      const connected = await this.connectStream(options);
      if (!connected) return false;
    }

    try {
      if (this.micStream) {
        this._setupAudioAnalyser(this.micStream);
      }

      const audioTracks = [];
      const displayAudioTracks = this.displayStream.getAudioTracks();
      if (displayAudioTracks.length > 0) audioTracks.push(...displayAudioTracks);
      if (this.micStream) audioTracks.push(...this.micStream.getAudioTracks());

      let finalAudioTrack = null;
      if (audioTracks.length > 1) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioCtx();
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

      const sessionTracks = [this.displayStream.getVideoTracks()[0]];
      if (finalAudioTrack) sessionTracks.push(finalAudioTrack);

      const recordSessionStream = new MediaStream(sessionTracks);

      const mimeType = this._getSupportedMimeType();
      this.mediaRecorder = new MediaRecorder(recordSessionStream, {
        mimeType: mimeType,
        videoBitsPerSecond: 2500000
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        clearInterval(this.timerInterval);
        cancelAnimationFrame(this.animationFrameId);

        if (this.audioContext && this.audioContext.state !== 'closed') {
          this.audioContext.close().catch(() => {});
          this.audioContext = null;
        }

        const blob = new Blob(this.recordedChunks, { type: mimeType });
        const finalDuration = this.elapsedSeconds;
        this.state = 'stopped';
        this._emitState();

        if (this.onComplete) {
          this.onComplete(blob, finalDuration, blob.size);
        }
      };

      this.mediaRecorder.start(100);
      this.state = 'recording';
      this._emitState();
      this._startTimer();

      return true;
    } catch (err) {
      console.error('Error al iniciar MediaRecorder:', err);
      if (this.onError) this.onError(err.message || 'Error al iniciar la grabación');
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
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animationFrameId);
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.recordedChunks = [];
    this.state = 'idle';
    this._emitState();
  }

  disconnectStream() {
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animationFrameId);

    if (this.displayStream) {
      this.displayStream.getTracks().forEach(t => t.stop());
      this.displayStream = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    this.state = 'idle';
    this._emitState();
  }

  _startTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (!this.isPaused) {
        this.elapsedSeconds += 0.1;
        const progress = Math.min(100, (this.elapsedSeconds / this.maxDurationSeconds) * 100);
        const remaining = Math.max(0, this.maxDurationSeconds - this.elapsedSeconds);

        if (this.onTick) {
          this.onTick(remaining, this.elapsedSeconds, progress);
        }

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
          for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
          const average = sum / bufferLength;
          const volumePercent = Math.min(100, Math.round((average / 128) * 100));

          if (this.onVolumeChange) this.onVolumeChange(volumePercent);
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
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return '';
  }

  _emitState() {
    if (this.onStateChange) {
      this.onStateChange(this.state);
    }
  }
}

window.ScreenClipRecorder = ScreenClipRecorder;
