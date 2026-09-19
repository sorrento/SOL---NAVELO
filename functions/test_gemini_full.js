const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim();
        process.env[key] = val;
      }
    }
  });
}

const { processTicketWithGemini } = require('./lib/gemini_service');

async function testFull() {
  console.log('Testing processTicketWithGemini with: "en storage aparecen menos carpetas"');
  const result = await processTicketWithGemini({
    rawText: 'en storage aparecen menos carpetas',
    transcription: 'en storage aparecen menos carpetas',
    knownCompanies: ['One Shipping', 'ArtBPO', 'Ticketator']
  });

  console.log('\n--- RESULTADO DE GEMINI ---');
  console.log(JSON.stringify(result, null, 2));
}

testFull();
