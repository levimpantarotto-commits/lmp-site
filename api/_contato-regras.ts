// Regras do formulário de contato, sem banco: validação, robô e limite.
// Fica separado da função para poder ser testado sozinho.
// Arquivos em /api que começam com "_" não viram rota na Vercel.

export type DadosContato = {
  nome: string;
  empresa: string;
  whatsapp: string; // só dígitos, com 55
  mensagem: string | null;
  pagina: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
};

export type Resultado =
  | { tipo: 'ok'; dados: DadosContato }
  | { tipo: 'robo' }
  | { tipo: 'invalido'; erros: Record<string, string> };

// Limites do envio. Contados no próprio banco, então valem para todas as
// instâncias da função ao mesmo tempo.
export const LIMITES = {
  porIp10min: 3,
  porIp24h: 8,
  porWhatsapp24h: 2,
};

// Abaixo disso, ninguém preencheu quatro campos: é robô.
export const TEMPO_MINIMO_MS = 2500;

function texto(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, max);
}

function opcional(v: unknown, max: number): string | null {
  const t = texto(v, max);
  return t ? t : null;
}

// Aceita (11) 99999-8888, 11999998888, +55 11 99999-8888, 011 ...
export function normalizarWhatsapp(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  let d = v.replace(/\D/g, '');
  if (d.startsWith('0')) d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  if (!d.startsWith('55') || (d.length !== 12 && d.length !== 13)) return null;
  const ddd = Number(d.slice(2, 4));
  if (ddd < 11 || ddd > 99) return null;
  // celular com 9 dígitos começa com 9
  if (d.length === 13 && d[4] !== '9') return null;
  return d;
}

export function avaliarEnvio(corpo: unknown): Resultado {
  const b = (corpo && typeof corpo === 'object' ? corpo : {}) as Record<string, unknown>;

  // Honeypot: campo escondido que gente de verdade não vê nem preenche.
  if (typeof b.website === 'string' && b.website.trim() !== '') return { tipo: 'robo' };
  // Tempo entre abrir o formulário e enviar.
  const tempo = Number(b.tempo);
  if (!Number.isFinite(tempo) || tempo < TEMPO_MINIMO_MS) return { tipo: 'robo' };

  const erros: Record<string, string> = {};
  const nome = texto(b.nome, 80);
  const empresa = texto(b.empresa, 120);
  const whatsapp = normalizarWhatsapp(b.whatsapp);
  const mensagem = opcional(typeof b.mensagem === 'string' ? b.mensagem.replace(/\r\n/g, '\n') : '', 1000);

  if (nome.length < 2) erros.nome = 'Escreva o seu nome.';
  if (empresa.length < 2) erros.empresa = 'Escreva o nome da empresa.';
  if (!whatsapp) erros.whatsapp = 'Confira o WhatsApp com DDD, por exemplo (11) 99999-8888.';
  if (typeof b.mensagem === 'string' && b.mensagem.length > 1000) erros.mensagem = 'A mensagem passou de 1.000 caracteres.';
  // link na mensagem é o padrão número um de spam
  if (mensagem && /(https?:\/\/|www\.)/i.test(mensagem) && (mensagem.match(/https?:\/\//gi) || []).length > 1) {
    erros.mensagem = 'Tire os links da mensagem, por favor.';
  }
  if (Object.keys(erros).length) return { tipo: 'invalido', erros };

  const o = (b.origem && typeof b.origem === 'object' ? b.origem : {}) as Record<string, unknown>;
  return {
    tipo: 'ok',
    dados: {
      nome,
      empresa,
      whatsapp: whatsapp!,
      mensagem,
      pagina: opcional(o.pagina, 300),
      referrer: opcional(o.referrer, 500),
      utmSource: opcional(o.utm_source, 120),
      utmMedium: opcional(o.utm_medium, 120),
      utmCampaign: opcional(o.utm_campaign, 200),
      utmTerm: opcional(o.utm_term, 200),
      utmContent: opcional(o.utm_content, 200),
    },
  };
}

// De onde o pedido pode vir. Pedido sem Origin (ferramenta, curl) passa e cai
// nas outras travas; pedido de outro site é recusado.
export function origemPermitida(origin: string | null): boolean {
  if (!origin) return true;
  try {
    const h = new URL(origin).hostname;
    return (
      h === 'levimp.com.br' ||
      h === 'www.levimp.com.br' ||
      h === 'localhost' ||
      h === '127.0.0.1' ||
      /^lmp-site[a-z0-9-]*\.vercel\.app$/.test(h)
    );
  } catch {
    return false;
  }
}
