import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function testMcpClient() {
  const apiKey = process.env.TICKETATOR_API_KEY;
  if (!apiKey) {
    console.error('❌ Falta la variable de entorno TICKETATOR_API_KEY.');
    process.exit(1);
  }

  console.log('🤖 Conectando al servidor MCP de Ticketator vía stdio...');

  const transport = new StdioClientTransport({
    command: 'node',
    args: ['c:/Users/milen/Desktop/git26/SOL - TICKETATOR/mcp-server/dist/index.js'],
    env: {
      TICKETATOR_API_URL: process.env.TICKETATOR_API_URL || 'http://localhost:4000/api/v1',
      TICKETATOR_API_KEY: apiKey,
      PATH: process.env.PATH || ''
    }
  });

  const client = new Client(
    {
      name: 'antigravity-test-client',
      version: '1.0.0'
    },
    {
      capabilities: {}
    }
  );

  await client.connect(transport);
  console.log('✅ Conexión MCP establecida exitosamente.');

  console.log('\n📋 Solicitando catálogo de herramientas disponibles (tools)...');
  const tools = await client.listTools();
  console.log(`✅ Herramientas registradas (${tools.tools.length}):`);
  tools.tools.forEach(t => console.log(`   - 🛠️  ${t.name}: ${t.description}`));

  console.log('\n👤 Probando ejecución de herramienta: get_my_profile...');
  const profileRes = await client.callTool({
    name: 'get_my_profile',
    arguments: {}
  });
  console.log('Resultado get_my_profile:');
  console.log(profileRes.content[0]?.text);

  console.log('\n🎫 Probando ejecución de herramienta: list_tickets...');
  const ticketsRes = await client.callTool({
    name: 'list_tickets',
    arguments: { limit: 3 }
  });
  console.log('Resultado list_tickets:');
  console.log(ticketsRes.content[0]?.text);

  await client.close();
  console.log('\n🎉 ¡Prueba de integración MCP completada con éxito!');
  process.exit(0);
}

testMcpClient().catch(err => {
  console.error('❌ Error en test MCP:', err);
  process.exit(1);
});
