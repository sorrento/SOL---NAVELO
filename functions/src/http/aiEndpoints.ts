import * as functions from 'firebase-functions';
import { generateChecklistWithGemini, generateReleaseNotesWithGemini } from '../gemini_service';
import { processTicketAndEnrich } from '../helpers/ticketHelpers';

export const ticketator_processTicketHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
    const { ticketId, ticketData } = req.body;
    if (!ticketId || !ticketData) {
      res.status(400).json({ error: 'ticketId and ticketData are required' });
      return;
    }

    console.log(`🚀 [HTTP Request] Processing Ticket #${ticketId} with Gemini`);
    const result = await processTicketAndEnrich(ticketId, ticketData);
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error processing ticket via HTTP:', error);
    res.status(500).json({ error: error?.message || 'Internal error' });
  }
});

export const ticketator_generateReleaseNotesHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
    const { projectName, fromVersion, toVersion, language, tickets } = req.body;
    if (!projectName || !fromVersion || !toVersion || !Array.isArray(tickets)) {
      res.status(400).json({ error: 'projectName, fromVersion, toVersion and tickets array are required' });
      return;
    }

    console.log(`🚀 [HTTP Request] Generating Release Notes for ${projectName} (${fromVersion} -> ${toVersion}) with ${tickets.length} tickets...`);
    const result = await generateReleaseNotesWithGemini({
      projectName,
      fromVersion,
      toVersion,
      language: language || 'es',
      tickets
    });

    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error generating release notes via HTTP:', error);
    res.status(500).json({ error: error?.message || 'Internal error' });
  }
});

export const ticketator_generateChecklistHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  try {
    const { description } = req.body || {};
    if (!description || typeof description !== 'string' || !description.trim()) {
      res.status(400).json({ error: 'description is required' });
      return;
    }

    const tasks = await generateChecklistWithGemini(description.trim());
    res.status(200).json({ success: true, tasks });
  } catch (error: any) {
    console.error('Error generating checklist via HTTP:', error);
    res.status(500).json({ error: error?.message || 'Internal error' });
  }
});
