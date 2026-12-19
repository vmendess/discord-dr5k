// POST /api/cargo { discord_username } -> dá o cargo "Editor DR 5K" no servidor do bot.
// Só precisa de DISCORD_BOT_TOKEN na Vercel; servidor e cargo são descobertos pelo bot.
const API = 'https://discord.com/api/v10';
const NOME_CARGO = 'Editores VIP'; // no Discord é "🎬 Editores VIP"; compara sem o emoji

async function discord(caminho, method = 'GET') {
  const r = await fetch(API + caminho, { method, headers: { Authorization: 'Bot ' + process.env.DISCORD_BOT_TOKEN } });
  if (!r.ok) throw new Error(`Discord ${method} ${caminho} -> ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send({ erro: 'Use POST.' });
  const usuario = String(req.body?.discord_username || '').trim().replace(/^@/, '').toLowerCase();
  if (!usuario) return res.status(400).send({ erro: 'Informe seu usuário do Discord.' });

  try {
    // ponytail: pega o primeiro servidor do bot; se o bot entrar em outro, trocar por DISCORD_GUILD_ID
    const [servidor] = await discord('/users/@me/guilds');
    const cargos = await discord(`/guilds/${servidor.id}/roles`);
    const cargo = cargos.find(c => c.name.replace(/[^\p{L}\p{N} ]/gu, '').trim() === NOME_CARGO);
    if (!cargo) throw new Error(`cargo "${NOME_CARGO}" não existe no servidor ${servidor.id}; cargos: ${cargos.map(c => c.name).join(" | ")}`);

    const membros = await discord(`/guilds/${servidor.id}/members/search?query=${encodeURIComponent(usuario)}&limit=100`);
    const membro = membros.find(m => m.user.username.toLowerCase() === usuario);
    if (!membro) {
      return res.status(404).send({ erro: 'Não achei esse usuário no servidor. Entre no servidor do Discord primeiro e confira o nome de usuário (não o apelido).', achados: membros.map(m => m.user.username) }); // TEMP diagnóstico
    }

    await discord(`/guilds/${servidor.id}/members/${membro.user.id}/roles/${cargo.id}`, 'PUT');
    return res.status(200).send({ ok: true });
  } catch (e) {
    console.error('[cargo]', usuario, e.message); // aparece em Vercel → Logs
    return res.status(502).send({ erro: 'Não consegui liberar seu acesso agora. Chame o suporte.', motivo: e.message.slice(0, 800) }); // TEMP diagnóstico
  }
};
