// npm run test:contato  — testa as regras sem banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avaliarEnvio, normalizarWhatsapp, origemPermitida } from './_contato-regras.ts';

const valido = { nome: 'Ana Souza', empresa: 'Souza Imóveis', whatsapp: '(11) 99611-2620', mensagem: '', website: '', tempo: 9000 };

test('WhatsApp em vários formatos vira 55 + DDD + número', () => {
  assert.equal(normalizarWhatsapp('(11) 99611-2620'), '5511996112620');
  assert.equal(normalizarWhatsapp('+55 48 3333-4444'), '554833334444');
  assert.equal(normalizarWhatsapp('011 99611-2620'), '5511996112620');
  assert.equal(normalizarWhatsapp('1234'), null);
  assert.equal(normalizarWhatsapp('(11) 89611-2620'), null); // celular sem 9
  assert.equal(normalizarWhatsapp('+1 415 555 0100'), null);
});

test('envio válido passa e guarda a origem', () => {
  const r = avaliarEnvio({ ...valido, origem: { pagina: '/', utm_source: 'google', referrer: 'https://www.google.com/' } });
  assert.equal(r.tipo, 'ok');
  if (r.tipo === 'ok') {
    assert.equal(r.dados.whatsapp, '5511996112620');
    assert.equal(r.dados.utmSource, 'google');
    assert.equal(r.dados.mensagem, null);
  }
});

test('honeypot preenchido ou envio rápido demais = robô', () => {
  assert.equal(avaliarEnvio({ ...valido, website: 'http://spam' }).tipo, 'robo');
  assert.equal(avaliarEnvio({ ...valido, tempo: 400 }).tipo, 'robo');
  assert.equal(avaliarEnvio({ ...valido, tempo: undefined }).tipo, 'robo');
});

test('campos faltando voltam com o erro de cada um', () => {
  const r = avaliarEnvio({ ...valido, nome: ' ', empresa: '', whatsapp: 'abc' });
  assert.equal(r.tipo, 'invalido');
  if (r.tipo === 'invalido') assert.deepEqual(Object.keys(r.erros).sort(), ['empresa', 'nome', 'whatsapp']);
});

test('mensagem com vários links é recusada', () => {
  const r = avaliarEnvio({ ...valido, mensagem: 'veja https://a.com e https://b.com' });
  assert.equal(r.tipo, 'invalido');
});

test('só o site da LMP (e localhost/preview) pode enviar', () => {
  assert.ok(origemPermitida('https://www.levimp.com.br'));
  assert.ok(origemPermitida('https://lmp-site-git-melhorias.vercel.app'));
  assert.ok(origemPermitida(null));
  assert.ok(!origemPermitida('https://spam.example'));
});
