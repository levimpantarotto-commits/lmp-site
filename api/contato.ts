// POST /api/contato — grava no Postgres o contato enviado pelo formulário do site.
// Vercel Function (Node). Só exporta POST: outros métodos recebem 405 da Vercel.
// O DATABASE_URL vem das variáveis de ambiente do projeto na Vercel.

import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { avaliarEnvio, LIMITES, origemPermitida } from './_contato-regras.js';

let prisma: PrismaClient | null = null;
function banco(): PrismaClient {
  if (!prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL não configurado');
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 3 }) });
  }
  return prisma;
}

function json(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function ipDe(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  return (xff ? xff.split(',')[0] : req.headers.get('x-real-ip') || '').trim() || 'sem-ip';
}

function hashIp(ip: string): string {
  // Guarda só o hash: serve para contar envios, não para identificar a pessoa.
  return createHash('sha256').update('lmp-contato:' + ip).digest('hex').slice(0, 32);
}

const MSG_LIMITE = 'Recebemos vários envios seguidos daqui. Se precisar, fale direto pelo WhatsApp.';

export async function POST(req: Request): Promise<Response> {
  if (!origemPermitida(req.headers.get('origin'))) return json(403, { ok: false, erro: 'Origem não permitida.' });
  if (!(req.headers.get('content-type') || '').includes('application/json')) {
    return json(415, { ok: false, erro: 'Envie em JSON.' });
  }

  let corpo: unknown;
  try {
    const bruto = await req.text();
    if (bruto.length > 8000) return json(413, { ok: false, erro: 'Mensagem grande demais.' });
    corpo = JSON.parse(bruto);
  } catch {
    return json(400, { ok: false, erro: 'Não entendi o envio.' });
  }

  const r = avaliarEnvio(corpo);
  // Para robô a resposta é "ok": ele não descobre que foi barrado.
  if (r.tipo === 'robo') return json(200, { ok: true });
  if (r.tipo === 'invalido') return json(422, { ok: false, erros: r.erros });

  const ipHash = hashIp(ipDe(req));
  const agora = Date.now();
  const h10min = new Date(agora - 10 * 60 * 1000);
  const h24 = new Date(agora - 24 * 60 * 60 * 1000);

  try {
    const db = banco();
    const [ip10, ip24, zap24] = await Promise.all([
      db.contato.count({ where: { ipHash, criadoEm: { gte: h10min } } }),
      db.contato.count({ where: { ipHash, criadoEm: { gte: h24 } } }),
      db.contato.count({ where: { whatsapp: r.dados.whatsapp, criadoEm: { gte: h24 } } }),
    ]);
    if (ip10 >= LIMITES.porIp10min || ip24 >= LIMITES.porIp24h) {
      return json(429, { ok: false, erro: MSG_LIMITE });
    }
    // O mesmo número de novo no mesmo dia: já temos o contato, não duplica.
    if (zap24 >= LIMITES.porWhatsapp24h) return json(200, { ok: true, repetido: true });

    await db.contato.create({
      data: {
        ...r.dados,
        ipHash,
        userAgent: (req.headers.get('user-agent') || '').slice(0, 300) || null,
      },
    });
    return json(201, { ok: true });
  } catch (e) {
    console.error('[api/contato] falha ao gravar:', e instanceof Error ? e.message : e);
    return json(503, { ok: false, erro: 'Não consegui registrar agora. Fale pelo WhatsApp, por favor.' });
  }
}
