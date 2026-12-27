'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { APARELHOS, TIPOS, ALIASES, resolverId } = require('../src/aparelhos');

test('lista de aparelhos: sem repetição e com medida plausível', () => {
  const ids = APARELHOS.map((a) => a.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'id repetido');
  const nomes = APARELHOS.map((a) => a.nome);
  assert.strictEqual(new Set(nomes).size, nomes.length, 'nome repetido');
  for (const a of APARELHOS) {
    assert.ok(TIPOS.includes(a.tipo), `${a.nome}: tipo ${a.tipo}`);
    assert.ok(a.w >= 300 && a.w <= 1100 && a.h > a.w, `${a.nome}: ${a.w}×${a.h}`);
    assert.ok(a.dpr >= 1 && a.dpr <= 4.5, `${a.nome}: dpr ${a.dpr}`);
    assert.ok(a.grupo, `${a.nome}: sem grupo`);
    assert.match(a.fonte || '', /^https:\/\//, `${a.nome}: sem fonte`);
  }
});

test('todo iPhone tem barra de status com fonte, ou aviso de que é aproximada', () => {
  for (const a of APARELHOS.filter((x) => x.id.startsWith('iphone-'))) {
    assert.ok(a.barra >= 20 && a.barra <= 70, `${a.nome}: barra ${a.barra}`);
    assert.ok(/^https:\/\//.test(a.fonteBarra || '') || a.barraAprox, `${a.nome}: barra sem fonte nem aviso`);
  }
  assert.strictEqual(APARELHOS.find((x) => x.id === 'iphone-15').barra, 59);
  for (const a of APARELHOS.filter((x) => x.so === 'android')) assert.ok(a.barra <= 36 && a.barraAprox, `${a.nome}: barra ${a.barra}`);
  assert.ok(!APARELHOS.some((x) => x.tipo === 'tablet' && (x.barra || x.so)), 'tablet fica sem barra');
});

test('grupos em bloco contínuo (a lista do painel agrupa na ordem)', () => {
  const vistos = new Set();
  let anterior = null;
  for (const a of APARELHOS) {
    if (a.grupo !== anterior) {
      assert.ok(!vistos.has(a.grupo), `grupo ${a.grupo} aparece separado`);
      vistos.add(a.grupo);
      anterior = a.grupo;
    }
  }
});

test('IDs antigos apontam para aparelho que existe', () => {
  for (const [velho, novo] of Object.entries(ALIASES)) {
    assert.ok(APARELHOS.some((a) => a.id === novo), `${velho} -> ${novo} não existe`);
    assert.ok(!APARELHOS.some((a) => a.id === velho), `${velho} ainda existe e também é alias`);
    assert.strictEqual(resolverId(velho), novo);
  }
});

test('padrões do painel e da extensão existem na lista', () => {
  const existe = (id) => APARELHOS.some((a) => a.id === id);
  const painel = fs.readFileSync(path.join(__dirname, '..', 'media', 'painel.js'), 'utf8');
  const comparar = /PADRAO_COMPARAR = \[([^\]]+)\]/.exec(painel)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  const inicial = /aparelho: '([^']+)'/.exec(painel)[1];
  const ext = fs.readFileSync(path.join(__dirname, '..', 'extension.js'), 'utf8');
  const favs = /favoritos: \[([^\]]+)\]/.exec(ext)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  const aparelhoExt = /aparelho: '([^']+)'/.exec(ext)[1];
  for (const id of [...comparar, inicial, ...favs, aparelhoExt]) assert.ok(existe(id), `${id} não está na lista`);
});
