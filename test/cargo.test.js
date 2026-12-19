const test = require('node:test');
const assert = require('node:assert');
const handler = require('../api/cargo.js');

process.env.DISCORD_BOT_TOKEN = 'tok';

// Discord falso: responde pela URL, guarda as chamadas
function discordFalso(rotas) {
  const chamadas = [];
  global.fetch = async (url, opts = {}) => {
    chamadas.push({ url, method: opts.method || 'GET' });
    for (const [trecho, resp] of Object.entries(rotas)) {
      if (url.includes(trecho)) return new Response(resp.body ? JSON.stringify(resp.body) : null, { status: resp.status });
    }
    throw new Error('rota não prevista: ' + url);
  };
  return chamadas;
}

const servidor = {
  '/users/@me/guilds': { status: 200, body: [{ id: 'G1', name: 'Editores DR' }] },
  '/guilds/G1/roles': { status: 200, body: [{ id: 'R0', name: '@everyone' }, { id: 'R1', name: '🎬 Editores VIP' }, { id: 'R2', name: 'Editores' }] },
};

async function chamar(body) {
  const res = { statusCode: 0, json: null, status(c) { this.statusCode = c; return this; }, send(j) { this.json = j; return this; } };
  await handler({ method: 'POST', body }, res);
  return res;
}

test('usuário no servidor recebe o cargo', async () => {
  const chamadas = discordFalso({
    ...servidor,
    '/members/search': { status: 200, body: [{ user: { id: '99', username: 'outrovinii' } }, { user: { id: '42', username: 'vinii1234' } }] },
    '/members/42/roles/R1': { status: 204 },
  });
  const res = await chamar({ discord_username: ' @Vinii1234 ' });
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.json, { ok: true });
  assert.ok(chamadas.some(c => c.method === 'PUT' && c.url.endsWith('/guilds/G1/members/42/roles/R1')));
});

test('usuário fora do servidor recebe aviso, não "Pronto"', async () => {
  const chamadas = discordFalso({
    ...servidor,
    '/members/search': { status: 200, body: [{ user: { id: '99', username: 'vinii12345' } }] },
  });
  const res = await chamar({ discord_username: 'vinii1234' });
  assert.strictEqual(res.statusCode, 404);
  assert.match(res.json.erro, /não achei/i);
  assert.ok(!chamadas.some(c => c.method === 'PUT'));
});

test('Discord recusa (bot sem permissão) vira erro, não "Pronto"', async () => {
  discordFalso({
    ...servidor,
    '/members/search': { status: 200, body: [{ user: { id: '42', username: 'vinii1234' } }] },
    '/members/42/roles/R1': { status: 403, body: { message: 'Missing Permissions', code: 50013 } },
  });
  const res = await chamar({ discord_username: 'vinii1234' });
  assert.strictEqual(res.statusCode, 502);
  assert.match(res.json.erro, /suporte/i);
});
