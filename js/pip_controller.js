// js/pip_controller.js - Gestor de Mini-Ventana Flotante con Guardar y Finalizar Todo

class PipController {
  constructor(recorder, onTicketSaved) {
    this.recorder = recorder;
    this.onTicketSaved = onTicketSaved;
    this.pipWindow = null;
    this.currentClipBlob = null;
    this.currentClipDuration = 0;
    this.currentClipSize = 0;
  }

  isSupported() {
    return 'documentPictureInPicture' in window;
  }

  async open(options = { withMic: true }) {
    if (this.pipWindow) {
      this.pipWindow.focus();
      return;
    }

    try {
      // 1. Abrir la ventana flotante de forma inmediata durante el User Gesture
      if (this.isSupported()) {
        this.pipWindow = await window.documentPictureInPicture.requestWindow({
          width: 330,
          height: 270,
        });
        this._setupPipStyles(this.pipWindow);
        this._renderPipUI(this.pipWindow);
        this.pipWindow.addEventListener('pagehide', () => {
          this.pipWindow = null;
          if (window.onPipClosed) window.onPipClosed();
        });
        if (window.onPipOpened) window.onPipOpened();
      } else {
        this._openPopupFallback();
      }

      // 2. Solicitar pestaña y vincular
      if (!this.recorder.hasActiveStream()) {
        const connected = await this.recorder.connectStream(options);
        if (!connected) {
          this.close();
          return;
        }

        if (this.pipWindow && this._updatePipState) {
          this._updatePipState('idle');
        }
      }

    } catch (err) {
      console.error('Error al inicializar el control flotante:', err);
      if (this.pipWindow) {
        this.pipWindow.close();
        this.pipWindow = null;
      }
    }
  }

  close() {
    if (this.pipWindow) {
      this.pipWindow.close();
      this.pipWindow = null;
    }
    // Desvincular y detener compartición de pantalla
    this.recorder.disconnectStream();
  }

  _setupPipStyles(pipWin) {
    const styleLinks = document.querySelectorAll('link[rel="stylesheet"], style');
    styleLinks.forEach((el) => {
      pipWin.document.head.appendChild(el.cloneNode(true));
    });

    const baseStyle = pipWin.document.createElement('style');
    baseStyle.textContent = `
      body {
        margin: 0;
        padding: 10px;
        background: #ffffff;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        box-sizing: border-box;
      }
    `;
    pipWin.document.head.appendChild(baseStyle);
  }

  _renderPipUI(pipWin) {
    const doc = pipWin.document;
    const isStreamConnected = this.recorder.hasActiveStream();

    doc.body.innerHTML = `
      <div class="pip-body">
        <div class="pip-header">
          <div class="pip-header-title">
            <span>🎬</span> Ticketator Flotante
          </div>
          <span id="pip-badge" class="pip-status-badge" style="background: ${isStreamConnected ? '#ecfdf5' : '#fef3c7'}; color: ${isStreamConnected ? '#065f46' : '#92400e'};">
            ${isStreamConnected ? '🟢 Pestaña Vinculada' : '⏳ Vinculando...'}
          </span>
        </div>

        <div class="pip-input-group">
          <input type="text" id="pip-ticket-title" class="pip-input" placeholder="Título rápido del ticket (opcional)..." />
        </div>

        <div class="pip-timer-box">
          <div id="pip-timer" class="pip-timer">10.0s</div>
          <div class="progress-bar-container" style="height: 6px; margin-top: 4px;">
            <div id="pip-progress" class="progress-bar-fill"></div>
          </div>
        </div>

        <!-- Estado 1: En espera de grabar -->
        <div id="pip-actions-idle" class="pip-actions">
          <button type="button" id="pip-btn-start" class="pip-btn pip-btn-rec">
            <span>⏺️</span> Grabar Clip (10s)
          </button>
          <button type="button" id="pip-btn-exit-idle" class="pip-btn pip-btn-discard" title="Cerrar y dejar de compartir">
            <span>✖️</span> Salir
          </button>
        </div>

        <!-- Estado 2: Grabando -->
        <div id="pip-actions-rec" class="pip-actions" style="display: none;">
          <button type="button" id="pip-btn-stop" class="pip-btn pip-btn-stop">
            <span>⏹️</span> Cortar Clip
          </button>
          <button type="button" id="pip-btn-cancel" class="pip-btn pip-btn-discard">
            <span>✖️</span> Cancelar
          </button>
        </div>

        <!-- Estado 3: Clip Listo -->
        <div id="pip-actions-ready" class="pip-actions" style="display: none;">
          <button type="button" id="pip-btn-save-next" class="pip-btn pip-btn-save">
            <span>🚀</span> Guardar y Grabar Siguiente
          </button>
          <button type="button" id="pip-btn-finish" class="pip-btn pip-btn-stop" style="background: #0f172a; color: white;" title="Guarda el ticket actual, cierra la flotante y deja de compartir">
            <span>🏁</span> Finalizar
          </button>
        </div>
      </div>
    `;

    // Elementos del PiP
    const titleInput = doc.getElementById('pip-ticket-title');
    const badge = doc.getElementById('pip-badge');
    const timerEl = doc.getElementById('pip-timer');
    const progressEl = doc.getElementById('pip-progress');

    const actionsIdle = doc.getElementById('pip-actions-idle');
    const actionsRec = doc.getElementById('pip-actions-rec');
    const actionsReady = doc.getElementById('pip-actions-ready');

    const btnStart = doc.getElementById('pip-btn-start');
    const btnExitIdle = doc.getElementById('pip-btn-exit-idle');
    const btnStop = doc.getElementById('pip-btn-stop');
    const btnCancel = doc.getElementById('pip-btn-cancel');
    const btnSaveNext = doc.getElementById('pip-btn-save-next');
    const btnFinish = doc.getElementById('pip-btn-finish');

    const setPipState = (st) => {
      actionsIdle.style.display = st === 'idle' ? 'flex' : 'none';
      actionsRec.style.display = st === 'recording' ? 'flex' : 'none';
      actionsReady.style.display = st === 'ready' ? 'flex' : 'none';

      if (st === 'idle') {
        const streamActive = this.recorder.hasActiveStream();
        badge.textContent = streamActive ? '🟢 Pestaña Vinculada' : '⏳ Vinculando...';
        badge.style.background = streamActive ? '#ecfdf5' : '#fef3c7';
        badge.style.color = streamActive ? '#065f46' : '#92400e';
        timerEl.textContent = '10.0s';
        progressEl.style.width = '0%';
      } else if (st === 'recording') {
        badge.textContent = '🔴 Grabando (10s)...';
        badge.style.background = '#fee2e2';
        badge.style.color = '#991b1b';
      } else if (st === 'ready') {
        badge.textContent = 'Clip Listo ✅';
        badge.style.background = '#e0e7ff';
        badge.style.color = '#3730a3';
      }
    };

    this._updatePipState = setPipState;

    // Callbacks del recorder
    const prevTick = this.recorder.onTick;
    const prevComplete = this.recorder.onComplete;
    const prevStateChange = this.recorder.onStateChange;

    this.recorder.onTick = (rem, elap, prog) => {
      if (prevTick) prevTick(rem, elap, prog);
      if (this.pipWindow) {
        timerEl.textContent = `${rem.toFixed(1)}s`;
        progressEl.style.width = `${prog}%`;
      }
    };

    this.recorder.onStateChange = (state) => {
      if (prevStateChange) prevStateChange(state);
      if (this.pipWindow) {
        if (state === 'recording') setPipState('recording');
        else if (state === 'idle') setPipState('idle');
      }
    };

    this.recorder.onComplete = (blob, dur, sz) => {
      this.currentClipBlob = blob;
      this.currentClipDuration = dur;
      this.currentClipSize = sz;

      if (prevComplete) prevComplete(blob, dur, sz);
      if (this.pipWindow) {
        setPipState('ready');
      }
    };

    this.recorder.onStreamDetached = () => {
      if (this.pipWindow) {
        badge.textContent = '⚠️ Pestaña Desconectada';
        badge.style.background = '#fef2f2';
        badge.style.color = '#dc2626';
        setPipState('idle');
      }
    };

    btnStart.addEventListener('click', async () => {
      const withMic = document.getElementById('enable-mic')?.checked ?? true;
      await this.recorder.start({ withMic });
    });

    btnExitIdle.addEventListener('click', () => {
      this.close();
    });

    btnStop.addEventListener('click', () => {
      this.recorder.stop();
    });

    btnCancel.addEventListener('click', () => {
      this.recorder.cancel();
      this.currentClipBlob = null;
      setPipState('idle');
    });

    const saveCurrentTicket = async () => {
      let title = titleInput.value.trim();
      if (!title) {
        title = 'Clip Rápido #' + Math.floor(100 + Math.random() * 900);
      }

      const ticketId = 'TCK-' + Math.floor(1000 + Math.random() * 9000);
      const newTicket = {
        id: ticketId,
        title: title,
        category: 'bug',
        priority: 'high',
        description: 'Grabado desde el widget flotante.',
        videoBlob: this.currentClipBlob,
        videoDuration: this.currentClipDuration,
        videoSize: this.currentClipSize,
        createdAt: new Date().toISOString()
      };

      await window.ticketStorage.saveTicket(newTicket);
      if (this.onTicketSaved) {
        this.onTicketSaved(newTicket);
      }

      titleInput.value = '';
      this.currentClipBlob = null;
    };

    btnSaveNext.addEventListener('click', async () => {
      await saveCurrentTicket();
      const withMic = document.getElementById('enable-mic')?.checked ?? true;
      await this.recorder.start({ withMic });
    });

    // BOTÓN FINALIZAR: Guarda el ticket, cierra la ventana flotante y desvincula la pestaña/pantalla
    btnFinish.addEventListener('click', async () => {
      await saveCurrentTicket();
      this.close();
    });
  }

  _openPopupFallback() {
    const left = window.screen.width - 350;
    const top = 60;
    const win = window.open('', 'TicketatorPipFallback', `width=330,height=280,left=${left},top=${top}`);
    if (win) {
      this.pipWindow = win;
      this._setupPipStyles(win);
      this._renderPipUI(win);
      win.addEventListener('beforeunload', () => {
        this.pipWindow = null;
        if (window.onPipClosed) window.onPipClosed();
      });
      if (window.onPipOpened) window.onPipOpened();
    }
  }
}

window.PipController = PipController;
