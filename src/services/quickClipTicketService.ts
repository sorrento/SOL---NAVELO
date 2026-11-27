import { RecorderResult } from '../hooks/useScreenRecorder';
import { Ticket } from '../types/ticket';
import { UserProfile } from '../types/user';
import { ticketService } from './ticketService';

/**
 * Reserva un ID de ticket y despacha en segundo plano la subida del clip/miniatura
 * junto con la creación del documento Ticket en Firestore.
 */
export async function dispatchQuickClipTicket(
  recordedResult: RecorderResult,
  author: UserProfile
): Promise<string> {
  const resultToSave = { ...recordedResult };
  const ticketId = await ticketService.getNextTicketId();

  void (async () => {
    try {
      let videoUrl: string | undefined;
      let videoStoragePath: string | undefined;
      let imageUrl: string | undefined;
      let imageStoragePath: string | undefined;

      if (resultToSave.blob) {
        const uploadRes = await ticketService.uploadVideo(ticketId, resultToSave.blob);
        videoUrl = uploadRes.videoUrl;
        videoStoragePath = uploadRes.storagePath;
      }

      if (resultToSave.thumbnailBlob) {
        try {
          const thumbRes = await ticketService.uploadAttachment(
            ticketId,
            resultToSave.thumbnailBlob,
            `clip_frame_${Date.now()}.jpg`
          );
          imageUrl = thumbRes.url;
          imageStoragePath = thumbRes.storagePath;
        } catch (thumbErr) {
          console.warn('Could not upload clip thumbnail in background:', thumbErr);
        }
      }

      const now = new Date().toISOString();
      const newTicket: Ticket = {
        id: ticketId,
        title: 'Analyzing screen clip...',
        description: resultToSave.transcription || 'Processing audiovisual content with Gemini...',
        transcription: resultToSave.transcription,
        category: 'bug',
        priority: 'normal',
        status: 'abierto',
        authorId: author.id,
        authorName: author.name,
        authorEmail: author.email,
        companyName: author.companyName || undefined,
        videoUrl,
        videoStoragePath,
        imageUrl,
        imageStoragePath,
        clipDuration: resultToSave.duration,
        clipSize: resultToSave.size,
        creationMethod: 'screen_recording',
        aiProcessed: false,
        commentCount: 0,
        createdAt: now,
        updatedAt: now
      };

      await ticketService.createTicket(newTicket);
    } catch (bgErr) {
      console.error('Error saving ticket in background:', bgErr);
    }
  })();

  return ticketId;
}
