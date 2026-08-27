// js/app.js - Lógica principal de integración, formulario y visualización con Pantalla Persistente

document.addEventListener('DOMContentLoaded', () => {
  // Instancia del grabador de 10s
  const recorder = new ScreenClipRecorder();

  // Elementos del DOM - Formulario
  const form = document.getElementById('ticket-form');
  const titleInput = document.getElementById('ticket-title-input');
  const categorySelect = document.getElementById('ticket-category');
  const prioritySelect = document.getElementById('ticket-priority');
  const descInput = document.getElementById('ticket-description-input');
  const enableMicCheckbox = document.getElementById('enable-mic');

  // Elementos del DOM - Grabador
  const recorderContainer = document.getElementById('recorder-container');
  const stateIdle = document.getElementById('state-idle');
  const stateRecording = document.getElementById('state-recording');
  const statePreview = document.getElementById('state-preview');

  const btnStartRecord = document.getElementById('btn-start-record');
  const btnPauseRecord = document.getElementById('btn-pause-record');
  const btnStopRecord = document.getElementById('btn-stop-record');
  const btnCancelRecord = document.getElementById('btn-cancel-record');
  const btnReRecord = document.getElementById('btn-re-record');
  const btnDeleteClip = document.getElementById('btn-delete-clip');
  const btnDownloadClip = document.getElementById('btn-download-clip');

  const progressBar = document.getElementById('record-progress-bar');
  const timeRemainingEl = document.getElementById('time-remaining');
  const recordingStatusText = document.getElementById('recording-status-text');
  const micMeter = document.getElementById('mic-meter');

  const previewVideo = document.getElementById('preview-video');
  const clipDurationBadge = document.getElementById('clip-duration-badge');
  const clipSizeBadge = document.getElementById('clip-size-badge');

  // Elementos del DOM - Listado de tickets
  const ticketListContainer = document.getElementById('ticket-list-container');
  const ticketCountBadge = document.getElementById('ticket-count');
  const toastContainer = document.getElementById('toast-container');

  // Elementos del DOM - Control Flotante PiP
  const btnOpenFloating = document.getElementById('btn-open-floating-widget');
  const pipActiveBanner = document.getElementById('pip-active-banner');
  const btnFocusPip = document.getElementById('btn-focus-pip');

  // Estado del clip actual en memoria
  let currentClipBlob = null;
  let currentClipDuration = 0;
  let currentClipSize = 0;

  // Inicializar controlador PiP
  const pipController = new PipController(recorder, (newTicket) => {
    showToast(`Ticket rápido ${newTicket.id} guardado desde flotante`, 'success');
    renderTickets();
  });

  // Handlers para estado del PiP en la UI principal
  window.onPipOpened = () => {
    pipActiveBanner.style.display = 'flex';
    btnOpenFloating.innerHTML = '<span>🪟</span> Flotante Abierto';
  };

  window.onPipClosed = () => {
    pipActiveBanner.style.display = 'none';
    btnOpenFloating.innerHTML = '<span>🪟</span> Abrir Control Flotante';
  };

  btnOpenFloating.addEventListener('click', () => {
    pipController.open();
  });

  btnFocusPip.addEventListener('click', () => {
    pipController.open();
  });

  // Actualizar texto del botón principal si la pantalla ya está vinculada
  function updateStartButtonLabel() {
    if (recorder.hasActiveStream()) {
      btnStartRecord.innerHTML = '<span>⏺️</span> Grabar Clip Directo (10s)';
    } else {
      btnStartRecord.innerHTML = '<span>⏺️</span> Grabar Clip (10s)';
    }
  }

  // --- CONFIGURACIÓN DE EVENTOS DEL GRABADOR ---

  recorder.onTick = (remaining, elapsed, progress) => {
    timeRemainingEl.textContent = `${remaining.toFixed(1)}s`;
    progressBar.style.width = `${progress}%`;
  };

  recorder.onVolumeChange = (volume) => {
    micMeter.style.width = `${volume}%`;
  };

  recorder.onStateChange = (state) => {
    if (state === 'recording') {
      recorderContainer.className = 'recorder-box recording';
      stateIdle.style.display = 'none';
      stateRecording.style.display = 'flex';
      statePreview.style.display = 'none';
      recordingStatusText.textContent = 'GRABANDO';
      btnPauseRecord.innerHTML = '<span>⏸️</span> Pausar';
    } else if (state === 'paused') {
      recordingStatusText.textContent = 'EN PAUSA';
      btnPauseRecord.innerHTML = '<span>▶️</span> Reanudar';
    } else if (state === 'idle') {
      recorderContainer.className = 'recorder-box';
      stateIdle.style.display = 'block';
      stateRecording.style.display = 'none';
      statePreview.style.display = 'none';
      progressBar.style.width = '0%';
      micMeter.style.width = '0%';
      updateStartButtonLabel();
    } else if (state === 'stopped') {
      recorderContainer.className = 'recorder-box ready';
      stateIdle.style.display = 'none';
      stateRecording.style.display = 'none';
      statePreview.style.display = 'block';
    }
  };

  recorder.onComplete = (blob, duration, size) => {
    currentClipBlob = blob;
    currentClipDuration = duration;
    currentClipSize = size;

    const videoUrl = URL.createObjectURL(blob);
    previewVideo.src = videoUrl;

    // Metadatos
    clipDurationBadge.textContent = `⏱️ ${duration.toFixed(1)} seg`;
    const sizeKB = (size / 1024).toFixed(1);
    const sizeMB = (size / (1024 * 1024)).toFixed(2);
    clipSizeBadge.textContent = size > 1024 * 1024 ? `📦 ${sizeMB} MB` : `📦 ${sizeKB} KB`;

    showToast('¡Clip grabado con éxito (máx 10s)!', 'success');
  };

  recorder.onError = (msg) => {
    showToast(msg, 'error');
    recorder.onStateChange('idle');
  };

  recorder.onStreamDetached = () => {
    showToast('La pantalla se ha desvinculado', 'info');
    updateStartButtonLabel();
  };

  // --- BOTONES DE CONTROL DE GRABACIÓN PRINCIPALES ---

  btnStartRecord.addEventListener('click', async () => {
    const withMic = enableMicCheckbox.checked;
    await recorder.start({ withMic });
  });

  btnPauseRecord.addEventListener('click', () => {
    if (recorder.isPaused) {
      recorder.resume();
    } else {
      recorder.pause();
    }
  });

  btnStopRecord.addEventListener('click', () => {
    recorder.stop();
  });

  btnCancelRecord.addEventListener('click', () => {
    if (confirm('¿Deseas cancelar la grabación en curso?')) {
      recorder.cancel();
    }
  });

  btnReRecord.addEventListener('click', () => {
    if (confirm('¿Deseas descartar este clip y grabar uno nuevo?')) {
      cleanCurrentClip();
      btnStartRecord.click();
    }
  });

  btnDeleteClip.addEventListener('click', () => {
    if (confirm('¿Eliminar el clip adjunto?')) {
      cleanCurrentClip();
    }
  });

  btnDownloadClip.addEventListener('click', () => {
    if (!currentClipBlob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(currentClipBlob);
    a.download = `ticket-clip-${Date.now()}.webm`;
    a.click();
  });

  function cleanCurrentClip() {
    if (previewVideo.src) {
      URL.revokeObjectURL(previewVideo.src);
      previewVideo.src = '';
    }
    currentClipBlob = null;
    currentClipDuration = 0;
    currentClipSize = 0;
    recorder.onStateChange('idle');
  }

  // --- ENVÍO DEL FORMULARIO PRINCIPAL Y PERSISTENCIA ---

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = titleInput.value.trim();
    const description = descInput.value.trim();

    if (!title) {
      showToast('Por favor introduce un título para el ticket', 'error');
      titleInput.focus();
      return;
    }

    if (!description) {
      showToast('Por favor añade una breve descripción', 'error');
      descInput.focus();
      return;
    }

    const ticketId = 'TCK-' + Math.floor(1000 + Math.random() * 9000);
    const newTicket = {
      id: ticketId,
      title: title,
      category: categorySelect.value,
      priority: prioritySelect.value,
      description: description,
      videoBlob: currentClipBlob,
      videoDuration: currentClipDuration,
      videoSize: currentClipSize,
      createdAt: new Date().toISOString()
    };

    try {
      await window.ticketStorage.saveTicket(newTicket);
      showToast(`Ticket ${ticketId} registrado con éxito`, 'success');

      // Limpiar formulario y dejar listo para el siguiente
      form.reset();
      cleanCurrentClip();

      // Recargar lista
      await renderTickets();
    } catch (err) {
      console.error('Error guardando ticket:', err);
      showToast('Ocurrió un error al guardar el ticket', 'error');
    }
  });

  // --- RENDERIZADO DE TICKETS ---

  async function renderTickets() {
    try {
      const tickets = await window.ticketStorage.getAllTickets();
      ticketCountBadge.textContent = `${tickets.length} ticket${tickets.length === 1 ? '' : 's'}`;

      if (tickets.length === 0) {
        ticketListContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <p>No hay tickets registrados todavía.</p>
            <p style="font-size: 0.8rem; margin-top: 0.25rem;">Crea uno grabando un clip o usando el <strong>Control Flotante</strong>.</p>
          </div>
        `;
        return;
      }

      ticketListContainer.innerHTML = '';

      tickets.forEach((t) => {
        const card = document.createElement('article');
        card.className = 'ticket-card';

        let catLabel = 'Bug';
        let catClass = 'badge-bug';
        if (t.category === 'feature') {
          catLabel = 'Función';
          catClass = 'badge-feature';
        } else if (t.category === 'support') {
          catLabel = 'Soporte';
          catClass = 'badge-support';
        }

        let prioLabel = 'Normal';
        let prioClass = 'badge-normal';
        if (t.priority === 'urgent') {
          prioLabel = 'Urgente 🔥';
          prioClass = 'badge-urgent';
        } else if (t.priority === 'high') {
          prioLabel = 'Alta';
          prioClass = 'badge-high';
        }

        const dateStr = new Date(t.createdAt).toLocaleString('es-ES', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit'
        });

        let videoHtml = '';
        if (t.videoBlob) {
          const videoUrl = URL.createObjectURL(t.videoBlob);
          const durStr = t.videoDuration ? `${t.videoDuration.toFixed(1)}s` : '';
          videoHtml = `
            <div class="ticket-video-preview">
              <div style="font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 0.35rem; display: flex; justify-content: space-between;">
                <span>🎬 Clip de pantalla (${durStr})</span>
                <a href="${videoUrl}" download="${t.id}-clip.webm" style="color: var(--primary); text-decoration: none;">📥 Descargar</a>
              </div>
              <video src="${videoUrl}" controls playsinline preload="metadata"></video>
            </div>
          `;
        }

        card.innerHTML = `
          <div class="ticket-header">
            <div>
              <span style="font-size: 0.75rem; font-weight: 700; color: var(--text-muted);">${t.id}</span>
              <h3 class="ticket-title">${escapeHtml(t.title)}</h3>
            </div>
            <div style="display: flex; gap: 0.35rem;">
              <span class="badge ${catClass}">${catLabel}</span>
              <span class="badge ${prioClass}">${prioLabel}</span>
            </div>
          </div>
          
          <p class="ticket-desc">${escapeHtml(t.description)}</p>
          
          ${videoHtml}

          <div class="ticket-footer">
            <span>📅 ${dateStr}</span>
            <button type="button" class="btn btn-secondary" style="padding: 0.25rem 0.5rem; font-size: 0.75rem;" onclick="deleteTicketItem('${t.id}')">
              🗑️ Eliminar
            </button>
          </div>
        `;

        ticketListContainer.appendChild(card);
      });
    } catch (err) {
      console.error('Error cargando lista de tickets:', err);
    }
  }

  // Helper para eliminar tickets
  window.deleteTicketItem = async (id) => {
    if (confirm(`¿Estás seguro de eliminar el ticket ${id}?`)) {
      await window.ticketStorage.deleteTicket(id);
      showToast(`Ticket ${id} eliminado`, 'info');
      await renderTickets();
    }
  };

  // Helper de notificaciones toast
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';

    toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Inicializar tickets al cargar
  renderTickets();
});
