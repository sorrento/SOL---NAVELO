import dotenv from 'dotenv';
dotenv.config();

import { createApiKeyForUser, validateApiKey } from './src/services/apiKeyService.js';

async function testApiKeyFlow() {
  console.log('🧪 Probando generación de Personal API Key...');

  const { rawKey, doc } = await createApiKeyForUser({
    userId: 'dev_test_user_1',
    userEmail: 'brain@npr.cl',
    userName: 'Milenko Admin',
    role: 'dev',
    companyName: 'Ticketator Core'
  });

  console.log('✅ API Key generada con éxito:');
  console.log('   Raw Key:', rawKey);
  console.log('   Key ID:', doc.id);
  console.log('   Prefix:', doc.prefix);
  console.log('   User:', doc.userName, `(${doc.role})`);

  console.log('\n🔍 Probando validación de la API Key generada...');
  const validated = await validateApiKey(rawKey);

  if (validated && validated.userId === 'dev_test_user_1') {
    console.log('✅ Validación exitosa. Contexto resuelto correctamente.');
  } else {
    console.error('❌ Error validando la clave.');
  }

  process.exit(0);
}

testApiKeyFlow().catch(err => {
  console.error('❌ Error en test:', err);
  process.exit(1);
});
