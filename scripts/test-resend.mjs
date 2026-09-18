import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Función para cargar variables del archivo .env si existen
function loadEnvFile(envPath) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const equalsIndex = trimmed.indexOf('=');
      if (equalsIndex !== -1) {
        const key = trimmed.slice(0, equalsIndex).trim();
        const val = trimmed.slice(equalsIndex + 1).trim();
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

// Cargar .env de functions y de la raíz
loadEnvFile(path.resolve(__dirname, '../functions/.env'));
loadEnvFile(path.resolve(__dirname, '../.env'));

const SENDER_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ticketator <notificaciones@boletas.npr.cl>';
const TO_EMAIL = process.argv[2] || 'brain@npr.cl';

async function runResendTest() {
  console.log('====================================================');
  console.log('🧪 Iniciando prueba del servicio de Email con Resend');
  console.log('====================================================\n');

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('❌ ERROR: Variable RESEND_API_KEY no encontrada en functions/.env ni en el entorno.');
    process.exit(1);
  }

  // Importar dinámicamente resend desde functions/node_modules o global
  let Resend;
  try {
    const functionsResendPath = path.resolve(__dirname, '../functions/node_modules/resend/dist/index.mjs');
    if (fs.existsSync(functionsResendPath)) {
      const mod = await import(pathToFileURL(functionsResendPath).href);
      Resend = mod.Resend;
    } else {
      const mod = await import('resend');
      Resend = mod.Resend;
    }
  } catch (err) {
    console.error('❌ No se pudo cargar el paquete Resend:', err.message);
    process.exit(1);
  }

  console.log(`🔑 RESEND_API_KEY detectada: ${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`);
  console.log(`📤 Remitente configurado: ${SENDER_EMAIL}`);
  console.log(`📬 Destinatario de prueba: ${TO_EMAIL}\n`);

  try {
    const resend = new Resend(apiKey);

    console.log('⏳ Enviando email de prueba...');
    const result = await resend.emails.send({
      from: SENDER_EMAIL,
      to: [TO_EMAIL],
      subject: `[TEST Resend] Prueba de envío de correo - ${new Date().toLocaleTimeString('es-CL')}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 25px; border: 1px solid #e2e8f0; border-radius: 10px; background: #ffffff;">
          <h2 style="color: #0284c7; margin-top: 0;">🚀 Prueba de Integración con Resend Exitosa</h2>
          <p style="color: #334155; font-size: 15px;">
            Este es un correo de comprobación automática generado por el script de prueba de <strong>Ticketator</strong>.
          </p>
          <div style="background: #f0fdf4; border-left: 4px solid #22c55e; padding: 12px 16px; margin: 15px 0; border-radius: 4px;">
            <p style="margin: 0; color: #166534; font-weight: bold;">
              ✅ El componente de Resend está funcionando correctamente.
            </p>
          </div>
          <ul style="color: #475569; font-size: 14px; line-height: 1.6;">
            <li><strong>Fecha y Hora:</strong> ${new Date().toLocaleString('es-CL')}</li>
            <li><strong>Remitente:</strong> ${SENDER_EMAIL}</li>
            <li><strong>Destinatario:</strong> ${TO_EMAIL}</li>
          </ul>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">
            Ticketator - Sistema Automatizado de Gestión de Tickets
          </p>
        </div>
      `
    });

    if (result.error) {
      console.error('\n⚠️ [Resend API Error]:', result.error);
    } else {
      console.log('\n🎉 ¡Email enviado exitosamente!');
      console.log('📦 Respuesta de Resend:', JSON.stringify(result.data, null, 2));
    }
  } catch (error) {
    console.error('\n❌ Excepción al enviar correo:', error);
  }
}

runResendTest();
