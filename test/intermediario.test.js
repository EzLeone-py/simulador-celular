'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const net = require('net');
const zlib = require('zlib');
const crypto = require('crypto');
const { Intermediario, ajustarCsp, ajustarCookie, enderecoLocal, HASH_JS, HASH_CSS } = require('../src/intermediario');
const { JS, ESTILO } = require('../src/servidor');

const nomes = new Map(); // porta -> endereço secreto do intermediário

function pedir(porta, caminho, cabecalhos = {}) {
  const nome = nomes.get(porta) || '127.0.0.1';
  return new Promise((ok, falha) => {
    const req = http.request({ host: '127.0.0.1', port: porta, path: caminho, headers: { Host: `${nome}:${porta}`, ...cabecalhos } }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => ok({ status: res.statusCode, headers: res.headers, corpo: Buffer.concat(partes).toString('utf8') }));
    });
    req.on('error', falha);
    req.end();
  });
}

// Um "app" de mentira com tudo que atrapalha uma prévia.
function appFalso() {
  const vistos = [];
  const s = http.createServer((req, res) => {
    vistos.push({ url: req.url, headers: req.headers });
    if (req.url === '/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'nonce-abc'; frame-ancestors 'none'",
        'Set-Cookie': ['sessao=123; Path=/; HttpOnly; SameSite=Lax; Domain=localhost', 'tema=escuro; Path=/'],
      });
      res.write('<!DOCTYPE html><html><head><title>app</title>');
      setTimeout(() => res.end('</head><body>olá do app</body></html>'), 30); // HTML chega em pedaços
      return;
    }
    if (req.url === '/gz') {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' });
      return res.end(zlib.gzipSync('<html><head></head><body>comprimido</body></html>'));
    }
    if (req.url === '/entrar') {
      res.writeHead(302, { Location: `http://localhost:${s.address().port}/painel?x=1` });
      return res.end();
    }
    if (req.url === '/app.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end('console.log(1)');
    }
    res.writeHead(404);
    res.end();
  });
  // websocket de recarga: responde 101 e ecoa
  s.on('upgrade', (req, socket) => {
    vistos.push({ url: req.url, headers: req.headers, upgrade: true });
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
    socket.on('data', (d) => socket.write('eco:' + d));
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ s, vistos, porta: s.address().port })));
}

test('hash da CSP bate com o script injetado', () => {
  const h = (t) => 'sha256-' + crypto.createHash('sha256').update(t, 'utf8').digest('base64');
  assert.strictEqual(HASH_JS, h(JS));
  assert.strictEqual(HASH_CSS, h(ESTILO));
});

test('ajustarCsp: tira frame-ancestors e libera só o simulador', () => {
  const a = ajustarCsp("default-src 'self'; script-src 'self' 'nonce-abc'; frame-ancestors 'none'");
  assert.ok(!/frame-ancestors/.test(a));
  assert.match(a, new RegExp(`script-src 'self' 'nonce-abc' '${HASH_JS.replace(/[+/]/g, '\\$&')}'`));
  // style-src não existia: nasce do default-src + hash do estilo
  assert.match(a, /style-src 'self' 'sha256-/);
  // 'unsafe-inline' sem nonce: não mexe (um hash desligaria o inline do app)
  const b = ajustarCsp("script-src 'self' 'unsafe-inline'");
  assert.strictEqual(b, "script-src 'self' 'unsafe-inline'");
  // 'none' vira só o hash
  assert.match(ajustarCsp("script-src 'none'"), /^script-src 'sha256-[^']+'$/);
  // CSP que era só frame-ancestors some
  assert.strictEqual(ajustarCsp("frame-ancestors 'self'"), null);
});

test('ajustarCookie: vale dentro do painel', () => {
  assert.strictEqual(
    ajustarCookie('sessao=123; Path=/; HttpOnly; SameSite=Lax; Domain=localhost; Secure'),
    'sessao=123; Path=/; HttpOnly; SameSite=None; Secure; Partitioned',
  );
});

test('enderecoLocal', () => {
  for (const u of ['http://localhost:3000/', 'http://127.0.0.1:5173/', 'http://192.168.0.7:3000/', 'http://10.0.0.2/', 'http://172.20.1.1/', 'http://app.localhost:3000/']) assert.ok(enderecoLocal(u), u);
  for (const u of ['https://example.com/', 'http://172.32.0.1/', 'http://8.8.8.8/', 'https://10.example.com/', 'https://127.example.com/']) assert.ok(!enderecoLocal(u), u);
});

test('site da internet confere o certificado; endereço local aceita o de desenvolvimento', () => {
  assert.strictEqual(new Intermediario('https://example.com/site/').local, false);
  assert.strictEqual(new Intermediario('https://localhost:5173/').local, true);
});

test('intermediário de ponta a ponta', async (t) => {
  const app = await appFalso();
  const im = await new Intermediario(`http://localhost:${app.porta}/`).iniciar();
  t.after(() => {
    im.parar();
    app.s.close();
  });
  const p = im.porta;
  nomes.set(p, im.nome);

  await t.test('HTML: sem X-Frame-Options, com script injetado, CSP ajustada, cookies ajustados', async () => {
    const r = await pedir(p, '/');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers['x-frame-options'], undefined);
    assert.ok(!/frame-ancestors/.test(r.headers['content-security-policy']));
    assert.ok(r.headers['content-security-policy'].includes(HASH_JS));
    assert.match(r.corpo, /<title>app<\/title><style data-simulador-celular>.*<\/script><\/head><body>olá do app/s);
    assert.deepStrictEqual(r.headers['set-cookie'], [
      'sessao=123; Path=/; HttpOnly; SameSite=None; Secure; Partitioned',
      'tema=escuro; Path=/; SameSite=None; Secure; Partitioned',
    ]);
  });

  await t.test('o app recebe Host e Origin dele mesmo, sem sec-fetch', async () => {
    await pedir(p, '/app.js', { Origin: im.url, Referer: im.url + '/pagina', 'Sec-Fetch-Site': 'same-origin' });
    const v = app.vistos.filter((x) => x.url === '/app.js').pop();
    assert.strictEqual(v.headers.host, `localhost:${app.porta}`);
    assert.strictEqual(v.headers.origin, `http://localhost:${app.porta}`);
    assert.strictEqual(v.headers.referer, `http://localhost:${app.porta}/pagina`);
    assert.strictEqual(v.headers['sec-fetch-site'], undefined);
  });

  await t.test('JS passa intacto', async () => {
    const r = await pedir(p, '/app.js');
    assert.strictEqual(r.corpo, 'console.log(1)');
  });

  await t.test('HTML comprimido é aberto e injetado', async () => {
    const r = await pedir(p, '/gz');
    assert.strictEqual(r.headers['content-encoding'], undefined);
    assert.match(r.corpo, /data-simulador-celular.*comprimido/s);
  });

  await t.test('redirecionamento para o app volta para o intermediário', async () => {
    const r = await pedir(p, '/entrar');
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.location, `${im.url}/painel?x=1`);
  });

  await t.test('websocket (recarga do Vite/Next) passa nos dois sentidos', async () => {
    const eco = await new Promise((ok, falha) => {
      const sock = net.connect(p, '127.0.0.1', () => {
        sock.write(`GET /_next/webpack-hmr HTTP/1.1\r\nHost: ${im.nome}:${p}\r\nOrigin: ${im.url}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n`);
      });
      let dados = '';
      sock.on('data', (d) => {
        dados += d;
        if (dados.includes('101') && !dados.includes('eco:')) sock.write('oi');
        if (dados.includes('eco:oi')) {
          sock.destroy();
          ok(dados);
        }
      });
      sock.on('error', falha);
      setTimeout(() => falha(new Error('sem resposta: ' + dados)), 2000);
    });
    assert.match(eco, /101 Switching/);
    const v = app.vistos.find((x) => x.upgrade);
    assert.strictEqual(v.headers.origin, `http://localhost:${app.porta}`);
    assert.strictEqual(v.headers.host, `localhost:${app.porta}`);
  });

  await t.test('outro site não usa a passagem: nem pedido, nem websocket', async () => {
    const antes = app.vistos.length;
    assert.strictEqual((await pedir(p, '/', { Origin: 'https://site-malvado.com' })).status, 403);
    assert.strictEqual((await pedir(p, '/', { Origin: `http://127.0.0.1:${p}` })).status, 403);
    assert.strictEqual((await pedir(p, '/', { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors' })).status, 403);
    assert.strictEqual((await pedir(p, '/', { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate' })).status, 200);
    const resposta = await new Promise((ok) => {
      let d = '';
      const s = net.connect(p, '127.0.0.1', () => s.write(`GET /ws HTTP/1.1\r\nHost: ${im.nome}:${p}\r\nOrigin: https://site-malvado.com\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n`));
      s.on('data', (x) => { d += x; });
      s.on('error', () => {});
      s.on('close', () => ok(d));
    });
    assert.strictEqual(resposta, '');
    assert.strictEqual(app.vistos.length, antes + 1);
  });

  await t.test('endereço encaminhado pelo VS Code (janela remota) é aceito', async () => {
    const r = await new Intermediario(`http://localhost:${app.porta}/`, { remoto: true }).iniciar();
    r.permitir('https://abc-3000.app.github.dev/');
    const cab = { Host: 'abc-3000.app.github.dev', Origin: 'https://abc-3000.app.github.dev' };
    assert.strictEqual((await pedir(r.porta, '/', cab)).status, 200);
    assert.strictEqual((await pedir(r.porta, '/', { ...cab, Host: 'outro.dev' })).status, 403);
    r.parar();
  });

  await t.test('cada site tem o seu endereço, então o cookie de um não chega ao outro', () => {
    const a = new Intermediario('https://a.example.com/');
    const b = new Intermediario('https://b.example.com/');
    assert.notStrictEqual(a.nome, b.nome);
    assert.match(a.nome, /^[0-9a-f]{32}\.localhost$/);
  });

  await t.test('Host de fora é recusado, e o endereço comum também', async () => {
    assert.strictEqual((await pedir(p, '/', { Host: `127.0.0.1:${p}`, 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate' })).status, 403);
    const r = await pedir(p, '/', { Host: 'site-malvado.com' });
    assert.strictEqual(r.status, 403);
  });
});

test('app desligado: página de erro que explica', async () => {
  const livre = await new Promise((ok) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const porta = s.address().port;
      s.close(() => ok(porta));
    });
  });
  const im = await new Intermediario(`http://127.0.0.1:${livre}/`).iniciar();
  nomes.set(im.porta, im.nome);
  const r = await pedir(im.porta, '/');
  im.parar();
  assert.strictEqual(r.status, 502);
  assert.match(r.corpo, /did not respond/);
  assert.match(r.corpo, /npm run dev/);
});
