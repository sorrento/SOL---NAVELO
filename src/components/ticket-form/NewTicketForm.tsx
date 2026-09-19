import React, { useState } from 'react';
import { Send, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RecorderResult } from '../../hooks/useScreenRecorder';
import { Ticket, TicketCategory, TicketPriority } from '../../types/ticket';
import { ticketService } from '../../services/ticketService';
import { emailService } from '../../services/emailService';

interface NewTicketFormProps {
  recordedResult: RecorderResult | null;
  onTicketCreated: (ticket: Ticket) => void;
  onResetRecord: () => void;
}

export const NewTicketForm: React.FC<NewTicketFormProps> = ({
  recordedResult,
  onTicketCreated,
  onResetRecord
}) => {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategory>('bug');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.warning('Por favor completa el título y la descripción del problema.', 'Campos requeridos');
      return;
    }

    setSubmitting(true);
    const ticketId = await ticketService.getNextTicketId();

    try {
      let videoUrl: string | undefined = undefined;
      let videoStoragePath: string | undefined = undefined;

      if (recordedResult?.blob) {
        const uploadRes = await ticketService.uploadVideo(ticketId, recordedResult.blob);
        videoUrl = uploadRes.videoUrl;
        videoStoragePath = uploadRes.storagePath;
      }

      const newTicket: Ticket = {
        id: ticketId,
        title,
        description,
        category,
        priority,
        status: 'abierto',
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorEmail: currentUser.email,
        videoUrl,
        videoStoragePath,
        clipDuration: recordedResult?.duration,
        clipSize: recordedResult?.size,
        commentCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await ticketService.createTicket(newTicket);
      await emailService.notifyTicketCreated(newTicket, currentUser);

      onTicketCreated(newTicket);
      onResetRecord();
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error('Error creando ticket:', err);
      toast.error('Hubo un problema al crear el ticket.', 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
          Título del Problema *
        </label>
        <input
          type="text"
          className="form-input"
          placeholder="Ej: Error al procesar el pago con tarjeta en checkout"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            Categoría
          </label>
          <select 
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as TicketCategory)}
          >
            <option value="bug">🐛 Bug / Error Visual</option>
            <option value="feature">💡 Solicitud de Función</option>
            <option value="support">🛠️ Soporte General</option>
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            Prioridad
          </label>
          <select 
            className="form-select"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
          >
            <option value="normal">Normal</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente 🔥</option>
          </select>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
          Descripción detallada de lo que ocurre *
        </label>
        <textarea
          className="form-textarea"
          rows={3}
          placeholder="Explica qué estabas haciendo y qué esperabas que sucediera..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={submitting}
        style={{ padding: '0.75rem', fontSize: '0.95rem', width: '100%', marginTop: '0.5rem' }}
      >
        <Send size={16} />
        {submitting ? 'Guardando ticket...' : 'Crear y Enviar Ticket'}
      </button>
    </form>
  );
};
