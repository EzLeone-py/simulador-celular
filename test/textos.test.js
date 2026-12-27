'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const textos = require('../media/textos');
const { APARELHOS } = require('../src/aparelhos');
const { BROWSERS } = require('../media/browsers');

const ler = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('todo texto do código e da tela tem tradução, e nenhuma tradução sobra', () => {
  const usados = new Set();
  for (const f of ['extension.js', 'src/aparelhos.js', 'src/servidor.js', 'src/intermediario.js', 'media/painel.js']) {
    const s = ler(f);
    for (const m of s.matchAll(/'((?:[^'\\\n])+)'/g)) if (m[1] in textos.PT) usados.add(m[1]);
    for (const m of s.matchAll(/\bt\('((?:[^'\\\n])+)'/g)) assert.ok(m[1] in textos.PT, `${f}: sem tradução: ${m[1]}`);
  }
  for (const m of ler('media/painel.html').matchAll(/data-t(?:-title|-aria)?="([^"]+)"/g)) {
    assert.ok(m[1] in textos.PT, `painel.html: sem tradução: ${m[1]}`);
    usados.add(m[1]);
  }
  for (const a of APARELHOS) for (const x of [a.grupo, a.nome, a.tambem, a.nota]) if (x in textos.PT) usados.add(x);
  for (const b of [...BROWSERS.ios, ...BROWSERS.android]) if (b.nome in textos.PT) usados.add(b.nome);
  assert.deepStrictEqual(Object.keys(textos.PT).filter((k) => !usados.has(k)), [], 'tradução sem uso');
  for (const a of APARELHOS) if (a.nota) assert.ok(a.nota in textos.PT, `nota sem tradução: ${a.nota}`);
});

test('tradução mantém os {0} e o idioma segue o VS Code no automático', () => {
  const buracos = (s) => (s.match(/\{\d\}/g) || []).sort().join();
  for (const [en, pt] of Object.entries(textos.PT)) assert.strictEqual(buracos(pt), buracos(en), en);
  assert.strictEqual(textos.resolver('auto', 'pt-br'), 'pt-BR');
  assert.strictEqual(textos.resolver('auto', 'fr'), 'en');
  assert.strictEqual(textos.resolver('en', 'pt-br'), 'en');
  textos.definir('pt-BR');
  assert.strictEqual(textos.t('Error {0}', 404), 'Erro 404');
  textos.definir('en');
  assert.strictEqual(textos.t('Error {0}', 404), 'Error 404');
});

test('package.json: toda chave %x% existe nos dois idiomas', () => {
  const en = JSON.parse(ler('package.nls.json'));
  const pt = JSON.parse(ler('package.nls.pt-br.json'));
  assert.deepStrictEqual(Object.keys(pt), Object.keys(en));
  for (const m of ler('package.json').matchAll(/"%([^%"]+)%"/g)) assert.ok(en[m[1]], m[1]);
});
