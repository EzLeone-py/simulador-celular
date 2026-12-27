'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('node:vm');
const { ServidorLocal, injetar, JS } = require('../src/servidor');

function pasta() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'simcel-'));
  fs.mkdirSync(path.join(raiz, 'site', 'blog'), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'site', 'img'));
  fs.writeFileSync(path.join(raiz, 'segredo.txt'), 'NAO PODE VAZAR');
  fs.writeFileSync(path.join(raiz, 'site', 'index.html'), '<!DOCTYPE html><html><head><title>x</title></head><body>oi</body></html>');
  fs.writeFileSync(path.join(raiz, 'site', 'blog', 'post.html'), '<p>sem head</p>');
  fs.writeFileSync(path.join(raiz, 'site', 'img', 'a.bin'), Buffer.from('0123456789'));
  return raiz;
}

// fetch não deixa trocar o Host nem mandar "../" cru, então vai pelo http puro.
function pedir(porta, caminho, cabecalhos = {}) {
  return new Promise((ok, falha) => {
    const req = http.request({ host: '127.0.0.1', port: porta, path: caminho, headers: { Host: `127.0.0.1:${porta}`, ...cabecalhos } }, (res) => {
      const partes = [];
      res.on('data', (p) => partes.push(p));
      res.on('end', () => ok({ status: res.statusCode, headers: res.headers, corpo: Buffer.concat(partes).toString('utf8') }));
    });
    req.on('error', falha);
    req.end();
  });
}

test('injeta o script antes do </head> e nunca antes do DOCTYPE', () => {
  const a = injetar('<!DOCTYPE html><html><head></head><body></body></html>');
  assert.ok(a.startsWith('<!DOCTYPE html>'));
  assert.ok(a.indexOf('data-simulador-celular') < a.indexOf('</head>'));
  const b = injetar('<p>sem head</p>');
  assert.ok(b.startsWith('<p>sem head</p>'));
  assert.ok(b.endsWith('</script>'));
});

test('voltar e avançar só navegam na mesma origem', () => {
  const idas = [];
  const ouvintes = {};
  const parent = { postMessage() {} };
  vm.runInNewContext(JS, {
    parent, window: {}, performance: { getEntriesByType: () => [] },
    location: { origin: 'http://127.0.0.1:5000', href: 'http://127.0.0.1:5000/b', replace: (u) => idas.push(u) },
    addEventListener: (nome, f) => { ouvintes[nome] = f; },
  });
  const ir = (href) => ouvintes.message({ source: parent, data: { simcel: 'ir', passo: -1, href } });
  ['javascript:alert(1)', ' javascript:alert(1)', 'data:text/html,x', 'blob:http://127.0.0.1:5000/x', '//fora.com/',
    'http://127.0.0.1:50001/', 'http://127.0.0.1:5000@fora.com/', undefined].forEach(ir);
  assert.deepStrictEqual(idas, []);
  ir('http://127.0.0.1:5000/a');
  assert.deepStrictEqual(idas, ['http://127.0.0.1:5000/a']);
});

test('servidor: serve, protege e responde como deve', async (t) => {
  const raiz = pasta();
  const s = await new ServidorLocal(path.join(raiz, 'site')).iniciar();
  t.after(() => s.parar());
  const p = s.porta;

  await t.test('index.html com script injetado e sem cache', async () => {
    const r = await pedir(p, '/');
    assert.strictEqual(r.status, 200);
    assert.match(r.headers['content-type'], /text\/html/);
    assert.strictEqual(r.headers['cache-control'], 'no-store');
    assert.match(r.corpo, /data-simulador-celular/);
    assert.match(r.corpo, /<body>oi<\/body>/);
  });

  await t.test('arquivo oculto e atalho para fora da pasta não saem', async () => {
    fs.writeFileSync(path.join(raiz, 'site', '.env'), 'NAO PODE VAZAR');
    fs.symlinkSync(raiz, path.join(raiz, 'site', 'fora'), 'junction');
    // pasta com index.html que é atalho para fora (sem permissão de symlink no Windows, este caso fica para o Linux)
    fs.mkdirSync(path.join(raiz, 'site', 'capa'));
    let atalho = true;
    try { fs.symlinkSync(path.join(raiz, 'segredo.txt'), path.join(raiz, 'site', 'capa', 'index.html')); } catch (e) { atalho = false; }
    for (const c of ['/.env', '/%2eenv', '/ENV~1', '/fora/segredo.txt', '/fora/', ...(atalho ? ['/capa/'] : [])]) {
      const r = await pedir(p, c);
      assert.ok([403, 404].includes(r.status) && (r.status === 403 || c === '/ENV~1'), c);
      assert.ok(!r.corpo.includes('segredo') && !r.corpo.includes('VAZAR'), c);
    }
  });

  await t.test('pasta sem barra no fim redireciona', async () => {
    const r = await pedir(p, '/blog?x=1');
    assert.strictEqual(r.status, 301);
    assert.strictEqual(r.headers.location, '/blog/?x=1');
  });

  await t.test('pasta sem index.html vira lista de arquivos', async () => {
    const r = await pedir(p, '/blog/');
    assert.strictEqual(r.status, 200);
    assert.match(r.corpo, /href="post\.html"/);
  });

  await t.test('não sai da pasta com ../ (cru e codificado)', async () => {
    const barrados = [];
    for (const c of ['/../segredo.txt', '/%2e%2e/segredo.txt', '/img/..%2f..%2fsegredo.txt', '/..%5csegredo.txt']) {
      const r = await pedir(p, c);
      assert.ok(!r.corpo.includes('NAO PODE VAZAR'), `vazou com ${c}`);
      assert.ok([403, 404].includes(r.status), `${c} deu ${r.status}`);
      if (r.status === 403) barrados.push(c);
    }
    // O portão precisa ter disparado de verdade, não só dado 404 por sorte.
    assert.ok(barrados.length >= 2, `portão disparou só em: ${barrados.join(', ')}`);
  });

  await t.test('byte nulo não derruba o servidor', async () => {
    const r = await pedir(p, '/index.html%00.txt');
    assert.strictEqual(r.status, 400);
    const depois = await pedir(p, '/');
    assert.strictEqual(depois.status, 200);
  });

  await t.test('Host de fora é recusado (DNS rebinding)', async () => {
    const r = await pedir(p, '/', { Host: 'site-malvado.com' });
    assert.strictEqual(r.status, 403);
    const ok = await pedir(p, '/', { Host: `localhost:${p}` });
    assert.strictEqual(ok.status, 200);
  });

  await t.test('Range para vídeo (206) e 416 fora do tamanho', async () => {
    const r = await pedir(p, '/img/a.bin', { Range: 'bytes=2-5' });
    assert.strictEqual(r.status, 206);
    assert.strictEqual(r.corpo, '2345');
    assert.strictEqual(r.headers['content-range'], 'bytes 2-5/10');
    const fim = await pedir(p, '/img/a.bin', { Range: 'bytes=-3' });
    assert.strictEqual(fim.corpo, '789');
    const fora = await pedir(p, '/img/a.bin', { Range: 'bytes=50-' });
    assert.strictEqual(fora.status, 416);
  });

  await t.test('404 amigável e 405 para POST', async () => {
    const r = await pedir(p, '/nao-existe.html');
    assert.strictEqual(r.status, 404);
    assert.match(r.corpo, /Could not find/);
    const post = await new Promise((ok) => {
      const req = http.request({ host: '127.0.0.1', port: p, path: '/', method: 'POST' }, (res) => { res.resume(); ok(res.statusCode); });
      req.end();
    });
    assert.strictEqual(post, 405);
  });

  await t.test('urlDe codifica acento e espaço', () => {
    const u = s.urlDe(path.join(raiz, 'site', 'páginas novas', 'sobre nós.html'));
    assert.strictEqual(u, `http://127.0.0.1:${p}/p%C3%A1ginas%20novas/sobre%20n%C3%B3s.html`);
  });
});

test('parar() fecha a porta de verdade', async () => {
  const raiz = pasta();
  const s = await new ServidorLocal(path.join(raiz, 'site')).iniciar();
  const p = s.porta;
  assert.strictEqual((await pedir(p, '/')).status, 200);
  s.parar();
  await assert.rejects(pedir(p, '/'));
});
