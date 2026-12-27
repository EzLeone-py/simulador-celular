'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const Module = require('module');

// "vscode" passa a ser o falso
const resolverOriginal = Module._resolveFilename;
Module._resolveFilename = function (pedido, ...resto) {
  if (pedido === 'vscode') return path.join(__dirname, 'vscode-falso.js');
  return resolverOriginal.call(this, pedido, ...resto);
};

const vscode = require('vscode');
const ext = require('../extension');
const { enderecoLocal } = require('../src/intermediario');
const { certificado } = require('./certificado');
const reg = vscode._registro;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const memoria = new Map();
const contexto = {
  subscriptions: [],
  extensionUri: vscode.Uri.file(path.join(__dirname, '..')),
  extensionPath: path.join(__dirname, '..'),
  globalState: {
    get: (k, padrao) => (memoria.has(k) ? memoria.get(k) : padrao),
    update: async (k, v) => { memoria.set(k, v); },
  },
};

const ultima = (p, tipo) => [...p.enviadas].reverse().find((m) => m.tipo === tipo);

test('normalizar entende o que a gente digita', () => {
  assert.strictEqual(ext.normalizar('3000'), 'http://localhost:3000/');
  assert.strictEqual(ext.normalizar(':5173'), 'http://localhost:5173/');
  assert.strictEqual(ext.normalizar('localhost:8080/app'), 'http://localhost:8080/app');
  assert.strictEqual(ext.normalizar('0.0.0.0:4321'), 'http://localhost:4321/');
  assert.strictEqual(ext.normalizar('192.168.0.10:3000'), 'http://192.168.0.10:3000/');
  assert.strictEqual(ext.normalizar('example.com'), 'https://example.com/');
  assert.strictEqual(ext.normalizar('javascript:alert(1)'), '');
  assert.strictEqual(ext.normalizar('file:///C:/x.html'), '');
  assert.strictEqual(ext.normalizar('   '), '');
});

test('extensão de ponta a ponta com VS Code falso', async (t) => {
  ext.activate(contexto);

  await t.test('registra todos os comandos do package.json', () => {
    const pkg = require('../package.json');
    for (const c of pkg.contributes.commands) assert.ok(reg.comandos.has(c.command), `falta ${c.command}`);
    for (const k of pkg.contributes.keybindings) assert.ok(reg.comandos.has(k.command), `atalho sem comando ${k.command}`);
  });

  let painel;
  await t.test('abrir cria o painel com CSP e sem {{ }} sobrando', async () => {
    await vscode.commands.executeCommand('simCel.abrir');
    painel = reg.paineis[0];
    assert.ok(painel);
    const h = painel.webview.html;
    assert.ok(!h.includes('{{'), 'placeholder sobrando');
    const nonce = /script-src 'nonce-([^']+)'/.exec(h)[1];
    assert.ok(h.includes(`<script nonce="${nonce}"`), 'script sem o nonce da CSP');
    assert.match(h, /frame-src http: https:/);
    assert.ok(painel.webview.options.enableScripts);
    assert.ok(reg.executados.some(([id, k, v]) => id === 'setContext' && k === 'simCel.aberto' && v === true));
  });

  await t.test('"pronto" recebe a lista de aparelhos e a sugestão de endereço', async () => {
    await painel.doPainel({ tipo: 'pronto' });
    const init = ultima(painel, 'init');
    assert.ok(init.aparelhos.length >= 24);
    assert.ok(init.aparelhos.every((a) => a.id && a.nome && a.w > 0 && a.h > a.w * 0.9));
    assert.strictEqual(new Set(init.aparelhos.map((a) => a.id)).size, init.aparelhos.length, 'id repetido');
    const c = ultima(painel, 'carregar');
    assert.strictEqual(c.url, '');
    assert.strictEqual(c.sugestao, 'http://localhost:3000');
  });

  await t.test('navegar para "3000": barra mostra localhost, página vem pelo intermediário', async () => {
    await painel.doPainel({ tipo: 'navegar', url: '3000' });
    const c = ultima(painel, 'carregar');
    assert.strictEqual(c.exibir, 'http://localhost:3000/');
    assert.match(c.url, /^http:\/\/[0-9a-f]{32}\.localhost:\d+\/$/);
    assert.deepStrictEqual(c.mapa, { de: c.url.replace(/\/$/, ''), para: 'http://localhost:3000' });
    assert.strictEqual(c.local, false);
    assert.deepStrictEqual(memoria.get('simCel.estado').fonte, { tipo: 'url', url: 'http://localhost:3000/' });
  });

  await t.test('endereço digitado com o do intermediário volta a ser o do app', async () => {
    const de = ultima(painel, 'carregar').mapa.de;
    await painel.doPainel({ tipo: 'navegar', url: de + '/app/kanban' });
    assert.strictEqual(ultima(painel, 'carregar').exibir, 'http://localhost:3000/app/kanban');
    assert.strictEqual(ultima(painel, 'carregar').mapa.de, de, 'mesmo app = mesmo intermediário');
  });

  await t.test('site da internet também passa pelo intermediário (X-Frame-Options não deixa em branco)', async () => {
    await painel.doPainel({ tipo: 'navegar', url: 'example.com/site/#quote' });
    const c = ultima(painel, 'carregar');
    assert.match(c.url, /^http:\/\/[0-9a-f]{32}\.localhost:\d+\/site\/#quote$/);
    assert.strictEqual(c.exibir, 'https://example.com/site/#quote');
    assert.strictEqual(c.mapa.para, 'https://example.com');
  });

  await t.test('intermediário desligado nas configurações: localhost vai direto', async () => {
    reg.config.usarIntermediario = false;
    await painel.doPainel({ tipo: 'navegar', url: 'localhost:5173' });
    assert.strictEqual(ultima(painel, 'carregar').url, 'http://localhost:5173/');
    delete reg.config.usarIntermediario;
    await painel.doPainel({ tipo: 'navegar', url: '3000' });
  });

  await t.test('estado do painel é guardado só com chaves conhecidas', async () => {
    await painel.doPainel({ tipo: 'estado', estado: { aparelho: 'pixel-7', girado: 1, lixo: 'x', favoritos: ['a', 3, 'b'] } });
    const e = memoria.get('simCel.estado');
    assert.strictEqual(e.aparelho, 'pixel-7');
    assert.strictEqual(e.girado, true);
    assert.ok(!('lixo' in e));
    assert.deepStrictEqual(e.favoritos, ['a', 'b']);
    await painel.doPainel({ tipo: 'estado', estado: { simularBrowser: false, browserIos: 'chrome', browserAndroid: 'samsung', temaBrowser: 'claro', idioma: 'pt-BR' } });
    await painel.doPainel({ tipo: 'pronto' });
    const volta = ultima(painel, 'init').estado;
    assert.deepStrictEqual([volta.simularBrowser, volta.browserIos, volta.browserAndroid, volta.temaBrowser, volta.idioma], [false, 'chrome', 'samsung', 'claro', 'pt-BR']);
    assert.strictEqual(painel.title, 'Celular', 'trocar o idioma muda o título na hora');
    await painel.doPainel({ tipo: 'estado', estado: { idioma: 'auto' } });
    assert.strictEqual(painel.title, 'Phone');
    assert.ok(e.fonte, 'estado do painel não pode apagar a fonte');
  });

  await t.test('salvar arquivo em modo URL só recarrega se a opção estiver ligada', async () => {
    const antes = painel.enviadas.filter((m) => m.tipo === 'recarregar').length;
    vscode._aoSalvar.disparar({});
    assert.strictEqual(painel.enviadas.filter((m) => m.tipo === 'recarregar').length, antes);
    reg.config.recarregarUrlAoSalvar = true;
    vscode._aoSalvar.disparar({});
    assert.strictEqual(painel.enviadas.filter((m) => m.tipo === 'recarregar').length, antes + 1);
    reg.config.recarregarUrlAoSalvar = false;
  });

  let raiz;
  await t.test('abrir um HTML do disco: acha a raiz do site e serve com o script', async () => {
    raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'simcel-ext-'));
    const site = path.join(raiz, 'site');
    fs.mkdirSync(path.join(site, 'paginas'), { recursive: true });
    fs.writeFileSync(path.join(site, 'index.html'), '<html><head></head><body>home</body></html>');
    fs.writeFileSync(path.join(site, 'estilo.css'), 'body{color:red}');
    fs.writeFileSync(path.join(site, 'paginas', 'sobre nós.html'), '<html><head><link href="/estilo.css"></head><body>sobre</body></html>');

    const arquivo = path.join(site, 'paginas', 'sobre nós.html');
    assert.strictEqual(ext.raizDoSite(arquivo), site, 'a raiz deveria subir até a pasta com index.html');

    reg.projeto = raiz;
    const avisos = reg.avisos.length;
    await vscode.commands.executeCommand('simCel.abrirArquivo', vscode.Uri.file(arquivo));
    await espera(50);
    const c = ultima(painel, 'carregar');
    assert.strictEqual(c.local, true);
    assert.strictEqual(c.raiz, site);
    assert.match(c.url, /^http:\/\/127\.0\.0\.1:\d+\/paginas\/sobre%20n%C3%B3s\.html$/);
    assert.strictEqual(reg.paineis.length, 1, 'não pode abrir um segundo painel');

    assert.strictEqual(reg.avisos.length, avisos, 'página do projeto abre sem pergunta');
    assert.strictEqual((await fetch(new URL('/paginas/', c.url))).status, 200, 'projeto continua com a lista de arquivos');
    const r = await fetch(c.url);
    const corpo = await r.text();
    assert.strictEqual(r.status, 200);
    assert.match(corpo, /data-simulador-celular/);
    const css = await fetch(new URL('/estilo.css', c.url));
    assert.strictEqual(await css.text(), 'body{color:red}', 'caminho /absoluto precisa achar o arquivo da raiz do site');
  });

  await t.test('arquivo mudou no disco: recarrega uma vez (com espera) e ignora node_modules', async () => {
    const vigia = reg.vigias[reg.vigias.length - 1];
    const antes = painel.enviadas.filter((m) => m.tipo === 'recarregar').length;
    vigia.onDidChange.disparar(vscode.Uri.file(path.join(raiz, 'site', 'node_modules', 'x.js')));
    await espera(250);
    assert.strictEqual(painel.enviadas.filter((m) => m.tipo === 'recarregar').length, antes, 'node_modules não pode recarregar');
    vigia.onDidChange.disparar(vscode.Uri.file(path.join(raiz, 'site', 'estilo.css')));
    vigia.onDidChange.disparar(vscode.Uri.file(path.join(raiz, 'site', 'index.html')));
    await espera(250);
    assert.strictEqual(painel.enviadas.filter((m) => m.tipo === 'recarregar').length, antes + 1, 'duas mudanças juntas = uma recarga');
  });

  await t.test('"abrir no navegador" só aceita http(s)', async () => {
    await painel.doPainel({ tipo: 'externo', url: 'localhost:3000' });
    await painel.doPainel({ tipo: 'externo', url: 'javascript:alert(1)' });
    assert.deepStrictEqual(reg.abertosFora, ['http://localhost:3000/']);
  });

  await t.test('trocar aparelho pela paleta avisa o painel', async () => {
    await vscode.commands.executeCommand('simCel.trocarAparelho');
    assert.strictEqual(ultima(painel, 'aparelho').id, 'pixel-7');
  });

  await t.test('atalhos de favorito e girar chegam ao painel', async () => {
    await vscode.commands.executeCommand('simCel.favorito3');
    assert.strictEqual(ultima(painel, 'favorito').indice, 2);
    await vscode.commands.executeCommand('simCel.girar');
    assert.ok(ultima(painel, 'girar'));
  });

  await t.test('fechar o painel desliga o servidor local', async () => {
    const url = ultima(painel, 'carregar').url;
    painel.dispose();
    await espera(50);
    await assert.rejects(fetch(url), 'servidor continuou de pé depois de fechar');
    assert.ok(reg.vigias[reg.vigias.length - 1].descartado, 'vigia de arquivos continuou ligado');
  });

  await t.test('reabrir depois de fechar lembra o arquivo e sobe o servidor de novo', async () => {
    await vscode.commands.executeCommand('simCel.abrir');
    const novo = reg.paineis[reg.paineis.length - 1];
    assert.notStrictEqual(novo, painel);
    await novo.doPainel({ tipo: 'pronto' });
    await espera(50);
    const c = ultima(novo, 'carregar');
    assert.strictEqual(c.local, true);
    assert.strictEqual((await fetch(c.url)).status, 200);
    assert.strictEqual(ultima(novo, 'init').estado.aparelho, 'pixel-7');
    novo.dispose();
  });

  await t.test('HTML de fora do projeto: pergunta uma vez por arquivo e não entrega a pasta', async () => {
    const baixados = fs.mkdtempSync(path.join(os.tmpdir(), 'simcel-baixados-'));
    for (const [n, v] of [['a.html', '<p>a</p>'], ['b.html', '<p>b</p>'], ['e.css', 'p{}'], ['conta.pdf', 'VAZOU'], ['senhas.txt', 'VAZOU'], ['x.xlsx', 'VAZOU']]) fs.writeFileSync(path.join(baixados, n), v);
    await vscode.commands.executeCommand('simCel.abrir');
    const p = reg.paineis[reg.paineis.length - 1];
    await p.doPainel({ tipo: 'pronto' });
    const abrir = async (n) => { await vscode.commands.executeCommand('simCel.abrirArquivo', vscode.Uri.file(path.join(baixados, n))); return ultima(p, 'carregar').url; };
    const antes = reg.avisos.length;

    assert.strictEqual(await abrir('a.html'), '', 'cancelou: não abre');
    assert.strictEqual(memoria.get('simCel.estado').fonte, null, 'cancelou: não volta sozinho depois');
    reg.resposta = 'Open page';
    assert.match(await abrir('a.html'), /a\.html$/);
    reg.resposta = undefined;
    assert.strictEqual(await abrir('b.html'), '', 'aceitar um arquivo não libera outro da mesma pasta');
    assert.strictEqual(reg.avisos.length, antes + 3);
    const url = await abrir('a.html');
    assert.match(url, /a\.html$/);
    assert.strictEqual(reg.avisos.length, antes + 3, 'arquivo já aceito não pergunta de novo');

    for (const [c, status] of [['a.html', 200], ['e.css', 200], ['', 403], ['conta.pdf', 403], ['senhas.txt', 403], ['x.xlsx', 403]]) {
      const r = await fetch(new URL('/' + c, url));
      assert.strictEqual(r.status, status, c);
      assert.doesNotMatch(await r.text(), /VAZOU|conta\.pdf/);
    }

    // aceitou a página numa pasta; se a pasta que ela enxerga crescer, pergunta de novo
    const sub = path.join(baixados, 'site');
    fs.mkdirSync(sub);
    fs.writeFileSync(path.join(sub, 'd.html'), '<p>d</p>');
    reg.resposta = 'Open page';
    assert.match(await abrir('site/d.html'), /:\d+\/d\.html$/);
    reg.resposta = undefined;
    assert.match(await abrir('site/d.html'), /:\d+\/d\.html$/, 'mesma pasta: não pergunta');
    fs.writeFileSync(path.join(baixados, 'index.html'), '<p>i</p>');
    assert.strictEqual(await abrir('site/d.html'), '', 'pasta maior: pergunta de novo');
    reg.resposta = 'Open page';
    assert.match(await abrir('site/d.html'), /\/site\/d\.html$/);
    reg.resposta = undefined;

    // projeto que a pessoa não marcou como confiável vale como de fora
    reg.projeto = fs.mkdtempSync(path.join(os.tmpdir(), 'simcel-desconfiado-'));
    fs.writeFileSync(path.join(reg.projeto, 'c.html'), '<p>c</p>');
    vscode.workspace.isTrusted = false;
    await vscode.commands.executeCommand('simCel.abrirArquivo', vscode.Uri.file(path.join(reg.projeto, 'c.html')));
    assert.strictEqual(ultima(p, 'carregar').url, '');
    vscode.workspace.isTrusted = true;
    p.dispose();
  });

  await t.test('https da rede local com certificado que não confere: pergunta uma vez por certificado', async (t) => {
    const ip = Object.values(os.networkInterfaces()).flat().map((i) => i.address).find((a) => enderecoLocal(`http://${a}/`) && !a.startsWith('127.'));
    if (!ip) return t.skip('máquina sem endereço de rede local');
    const app = https.createServer(certificado(), (req, res) => { res.setHeader('Content-Type', 'text/html'); res.end('<p>rede</p>'); });
    await new Promise((ok) => app.listen(0, ip, ok));
    const url = `https://${ip}:${app.address().port}/`;
    await vscode.commands.executeCommand('simCel.abrir');
    const p = reg.paineis[reg.paineis.length - 1];
    await p.doPainel({ tipo: 'pronto' });
    const abrir = async () => {
      const n = p.enviadas.length;
      await p.doPainel({ tipo: 'navegar', url });
      for (let i = 0; i < 100 && !p.enviadas.slice(n).some((m) => m.tipo === 'carregar'); i++) await espera(30);
      return ultima(p, 'carregar').url;
    };
    const antes = reg.avisos.length;
    assert.strictEqual(await abrir(), '', 'cancelou: não abre nem carrega direto');
    assert.strictEqual(memoria.get('simCel.estado').fonte, null);
    reg.resposta = 'Open page';
    assert.match(await abrir(), /^http:\/\/[0-9a-f]{32}\.localhost:/);
    reg.resposta = undefined;
    assert.match(await abrir(), /\.localhost:/);
    assert.strictEqual(reg.avisos.length, antes + 2, 'mesmo certificado não pergunta de novo');
    app.setSecureContext(certificado());
    assert.strictEqual(await abrir(), '', 'certificado novo pergunta de novo');
    assert.strictEqual(reg.avisos.length, antes + 3);
    p.dispose();
    app.close();
    app.closeAllConnections();
  });

  await t.test('favoritos com IDs da lista antiga continuam valendo', async () => {
    memoria.set('simCel.estado', {
      ...memoria.get('simCel.estado'),
      aparelho: 'iphone-mini',
      favoritos: ['iphone-se', 'redmi-note', 'moto-g-power', 'galaxy-tab-s9', 'iphone-15'],
      comparar: ['galaxy-s9', 'galaxy-s24'],
    });
    await vscode.commands.executeCommand('simCel.abrir');
    const p = reg.paineis[reg.paineis.length - 1];
    await p.doPainel({ tipo: 'pronto' });
    const { estado: e, aparelhos } = ultima(p, 'init');
    assert.strictEqual(e.aparelho, 'iphone-13-mini');
    assert.deepStrictEqual(e.favoritos, ['iphone-se', 'redmi-note-14', 'moto-g-2025', 'ipad-air', 'iphone-15']);
    assert.deepStrictEqual(e.comparar, ['galaxy-s24'], 'S9 virou S24, que já estava: sem repetir');
    for (const id of [e.aparelho, ...e.favoritos, ...e.comparar]) assert.ok(aparelhos.some((a) => a.id === id), `${id} sumiu`);
    p.dispose();
  });

  ext.deactivate();
});
