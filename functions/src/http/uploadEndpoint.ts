import * as functions from 'firebase-functions';
import { randomUUID } from 'crypto';
import * as Busboy from 'busboy';
import { admin } from '../firebaseAdmin';

export const ticketator_getImageProxy = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  const url = req.query.url as string;
  if (!url) {
    res.status(400).send('Missing url parameter');
    return;
  }

  try {
    const fetchRes = await fetch(url);
    if (!fetchRes.ok) {
      res.status(fetchRes.status).send('Failed to fetch image');
      return;
    }

    const contentType = fetchRes.headers.get('content-type') || 'image/png';
    const buffer = Buffer.from(await fetchRes.arrayBuffer());

    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (err: any) {
    console.error('Error proxying image:', err);
    res.status(500).send('Failed to proxy image');
  }
});

export const ticketator_uploadFile = functions.runWith({
  timeoutSeconds: 120,
  memory: '512MB'
}).https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const busboy = Busboy({ headers: req.headers, limits: { fileSize: 100 * 1024 * 1024 } });
    const fields: Record<string, string> = {};
    let fileBuffer: Buffer | null = null;
    let fileName = '';
    let fileMime = '';

    busboy.on('field', (fieldname, val) => {
      fields[fieldname] = val;
    });

    busboy.on('file', (_fieldname, fileStream, info) => {
      fileName = info.filename;
      fileMime = info.mimeType;
      const chunks: Buffer[] = [];
      fileStream.on('data', (data) => chunks.push(data));
      fileStream.on('end', () => {
        fileBuffer = Buffer.concat(chunks);
      });
    });

    busboy.on('finish', async () => {
      try {
        if (!fileBuffer) {
          res.status(400).json({ error: 'BadRequest', message: 'No file uploaded' });
          return;
        }

        const ticketId = fields.ticketId || 'temp';
        const uploadType = fields.type || 'attachment';
        const cleanFileName = (fileName || `file_${Date.now()}`).replace(/\s+/g, '_');

        let storagePath = '';
        if (uploadType === 'video') {
          storagePath = `tickets/${ticketId}/evidence_${Date.now()}_${cleanFileName}`;
        } else if (uploadType === 'audio') {
          storagePath = `tickets/${ticketId}/voice_${Date.now()}_${cleanFileName}`;
        } else {
          storagePath = `tickets/${ticketId}/attachments/${Date.now()}_${cleanFileName}`;
        }

        const bucket = admin.storage().bucket('ticketator');
        const fileRef = bucket.file(storagePath);
        const downloadToken = randomUUID();

        await fileRef.save(fileBuffer, {
          contentType: fileMime || 'application/octet-stream',
          resumable: false,
          metadata: {
            contentType: fileMime || 'application/octet-stream',
            metadata: {
              firebaseStorageDownloadTokens: downloadToken
            }
          }
        });

        const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${downloadToken}`;

        res.status(200).json({
          success: true,
          url: downloadUrl,
          storagePath,
          name: fileName || cleanFileName,
          size: fileBuffer.length,
          type: fileMime || 'application/octet-stream'
        });
      } catch (err: any) {
        console.error('Error saving file in Cloud Function:', err);
        res.status(500).json({ error: 'UploadError', message: err.message });
      }
    });

    busboy.on('error', (err: any) => {
      console.error('Busboy parsing error:', err);
      res.status(500).json({ error: 'UploadError', message: err.message });
    });

    if ((req as any).rawBody) {
      busboy.end((req as any).rawBody);
    } else {
      req.pipe(busboy);
    }
  } catch (err: any) {
    console.error('General error handling upload:', err);
    res.status(500).json({ error: 'InternalError', message: err.message });
  }
});
