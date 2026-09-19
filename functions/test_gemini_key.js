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

const apiKey = process.env.GEMINI_API_KEY;
const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI(apiKey);

const targetModels = [
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
];

async function run() {
  console.log('Testing specific models with your key:');
  for (const m of targetModels) {
    process.stdout.write(`⏳ Probando "${m}"... `);
    try {
      const model = genAI.getGenerativeModel({ model: m });
      const res = await model.generateContent('Responde en una palabra: "Funcionando"');
      const ans = (await res.response).text().trim();
      console.log(`\n   ✅ ÉXITO: "${ans}"`);
    } catch (e) {
      console.log(`\n   ❌ Error: ${e.message}`);
    }
  }
}

run();
