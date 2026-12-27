'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { BROWSERS, LIMPO, achar, alturas } = require('../media/browsers');
const { aparelhosExtras } = require('../src/aparelhos');

test('cada sistema tem os browsers pedidos e a tela limpa', () => {
  assert.deepStrictEqual(BROWSERS.ios.map((b) => b.id), ['safari', 'chrome', 'firefox', 'edge', 'limpo']);
  assert.deepStrictEqual(BROWSERS.android.map((b) => b.id), ['chrome', 'chrome-grupo', 'edge', 'firefox', 'samsung', 'limpo']);
  assert.strictEqual(achar('ios', 'nao-existe').id, 'safari');
  assert.strictEqual(achar(null, 'chrome'), LIMPO);
});

test('só voltar, avançar e recarregar são botões', () => {
  for (const b of [...BROWSERS.ios, ...BROWSERS.android]) {
    for (const m of (b.htmlTopo + b.htmlPe).matchAll(/<button[^>]*>/g)) assert.match(m[0], /data-acao="(voltar|avancar|recarregar)"/);
  }
});

test('Chrome no iPhone de 430×932 deixa a página de 113 a 863 px, como no print real', () => {
  const [topo, pe] = alturas(achar('ios', 'chrome'), 'ios', false);
  assert.strictEqual(59 + topo, 113);
  assert.strictEqual(932 - pe, 863);
  assert.deepStrictEqual(alturas(achar('ios', 'chrome'), 'ios', true), [54, 44]);
  assert.deepStrictEqual(alturas(achar('ios', 'safari'), 'ios', false), [0, 0]);
  assert.deepStrictEqual(alturas(achar('android', 'edge'), 'android', false), [48, 72]);
});

test('aparelho da pessoa: chaves em inglês e em português dão o mesmo resultado', () => {
  const [en] = aparelhosExtras([{ name: 'Moto X', width: 412, height: 915, type: 'hole' }]);
  const [pt] = aparelhosExtras([{ nome: 'Moto X', largura: 412, altura: 915, tipo: 'furo' }]);
  assert.deepStrictEqual(en, pt);
  assert.strictEqual(en.so, 'android');
});
