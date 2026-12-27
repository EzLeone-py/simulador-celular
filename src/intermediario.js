'use strict';

// Intermediário para qualquer endereço (localhost:3000, IP da rede, site da internet). A página passa por aqui
// e chega ao aparelho quase igual. Só muda o que atrapalha a prévia:
// - tira X-Frame-Options e frame-ancestors (senão o app se recusa a aparecer dentro do painel);
// - libera, por hash, o estilo e o script do simulador na CSP do app (o resto da CSP continua valendo);
// - cookie ganha SameSite=None; Secure; Partitioned, porque dentro do painel o app roda como "terceiro";
// - redirecionamento para o endereço original volta para cá;
// - websocket (recarga do Vite/Next) passa direto.

const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const zlib = require('zlib');
const crypto = require('crypto');
const { Transform } = require('stream');
const { SCRIPT, ESTILO, JS, hostLocal, escapar } = require('./servidor');
const textos = require('../media/textos');

const { t } = textos;

const HASH_JS = 'sha256-' + crypto.createHash('sha256').update(JS, 'utf8').digest('base64');
const HASH_CSS = 'sha256-' + crypto.createHash('sha256').update(ESTILO, 'utf8').digest('base64');
const SALTO = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'proxy-authorization', 'proxy-authenticate'];

function enderecoLocal(url) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.localhost') || h === '[::1]') return true;
    // só número de IP: "10.exemplo.com" é site da internet e tem o certificado conferido
    return net.isIP(h) === 4 && /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h);
  } catch (e) {
    return false;
  }
}

// Nesta máquina ninguém se põe no meio: o certificado de desenvolvimento (mkcert, Vite https) passa sem conferir.
const nestaMaquina = (url) => enderecoLocal(url) && /^(localhost|.+\.localhost|\[::1\]|127\..+)$/i.test(new URL(url).hostname);

const digital = (socket) => (socket.getPeerCertificate() || {}).fingerprint256;

// Rede local com certificado que não confere: devolve a digital dele, para a pessoa decidir. '' = confere ou não respondeu.
function certificadoDuvidoso(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !enderecoLocal(url) || nestaMaquina(url)) return Promise.resolve('');
  return new Promise((ok) => {
    const s = tls.connect({ host: u.hostname, port: Number(u.port) || 443, rejectUnauthorized: false });
    const fim = (valor) => {
      s.destroy();
      ok(valor);
    };
    s.setTimeout(4000, () => fim(''));
    s.on('error', () => fim(''));
    s.once('secureConnect', () => fim(s.authorized ? '' : digital(s) || ''));
  });
}

function trocarOrigem(valor, de, para) {
  const v = String(valor);
  return v === de || v.startsWith(de + '/') || v.startsWith(de + '?') || v.startsWith(de + '#') ? para + v.slice(de.length) : v;
}

function ajustarUmaCsp(politica) {
  const dirs = new Map();
  for (const trecho of politica.split(';')) {
    const [nome, ...fontes] = trecho.trim().split(/\s+/);
    if (!nome) continue;
    const n = nome.toLowerCase();
    if (n === 'frame-ancestors' || dirs.has(n)) continue;
    dirs.set(n, fontes);
  }
  const liberar = (dir, hash, criarDoPadrao) => {
    let fontes = dirs.get(dir);
    if (!fontes) {
      const padrao = criarDoPadrao && dirs.get('default-src');
      if (!padrao) return;
      fontes = [...padrao];
      dirs.set(dir, fontes);
    }
    const baixo = fontes.map((f) => f.toLowerCase());
    const temNonceOuHash = baixo.some((f) => /^'(nonce|sha256|sha384|sha512)-/.test(f));
    // Com 'unsafe-inline' e sem nonce/hash o inline já passa; pôr um hash aí DESLIGARIA o inline do app.
    if (baixo.includes("'unsafe-inline'") && !temNonceOuHash) return;
    const nada = baixo.indexOf("'none'");
    if (nada !== -1) fontes.splice(nada, 1);
    fontes.push(`'${hash}'`);
  };
  liberar('script-src', HASH_JS, true);
  liberar('style-src', HASH_CSS, true);
  liberar('script-src-elem', HASH_JS, false);
  liberar('style-src-elem', HASH_CSS, false);
  return [...dirs].map(([n, f]) => [n, ...f].join(' ')).join('; ');
}

function ajustarCsp(valor) {
  const lista = Array.isArray(valor) ? valor : String(valor).split(',');
  const saida = lista.map((p) => ajustarUmaCsp(p)).filter((p) => p.trim());
  return saida.length ? saida.join(', ') : null;
}

function ajustarCookie(cookie) {
  const partes = String(cookie).split(';').map((p) => p.trim()).filter(Boolean);
  const [valor, ...atributos] = partes;
  const mantidos = atributos.filter((a) => !/^(domain|samesite)=/i.test(a) && !/^(secure|partitioned)$/i.test(a));
  return [valor, ...mantidos, 'SameSite=None', 'Secure', 'Partitioned'].join('; ');
}

// Injeta o simulador antes do </head> sem esperar a página inteira (Next manda HTML aos pedaços).
function injetorEmFluxo() {
  let feito = false;
  let guardado = Buffer.alloc(0);
  return new Transform({
    transform(pedaco, _cod, pronto) {
      if (feito) return pronto(null, pedaco);
      guardado = Buffer.concat([guardado, pedaco]);
      const i = guardado.toString('latin1').search(/<\/head\s*>/i);
      if (i !== -1) {
        feito = true;
        const saida = Buffer.concat([guardado.subarray(0, i), Buffer.from(SCRIPT, 'utf8'), guardado.subarray(i)]);
        guardado = null;
        return pronto(null, saida);
      }
      if (guardado.length > 512 * 1024) {
        feito = true; // sem </head> no começo: entrega como veio
        const saida = guardado;
        guardado = null;
        return pronto(null, saida);
      }
      pronto();
    },
    flush(pronto) {
      if (!feito && guardado) this.push(Buffer.concat([guardado, Buffer.from(SCRIPT, 'utf8')]));
      pronto();
    },
  });
}

class Intermediario {
  constructor(alvo, opcoes = {}) {
    const u = new URL(alvo);
    this.alvo = u;
    this.origemAlvo = u.origin;
    this.local = enderecoLocal(alvo);
    this.certificado = opcoes.certificado || ''; // digital que a pessoa aceitou (rede local)
    this.confere = !nestaMaquina(alvo) && !this.certificado;
    // Cada site ganha um endereço só dele e impossível de adivinhar: outro site não consegue pôr o app num quadro, e cookie não separa por porta, e em 127.0.0.1 um site receberia o do outro.
    // shortcut: em SSH/WSL/Codespaces fica 127.0.0.1 (só ele é encaminhado); separar quando o VS Code encaminhar *.localhost
    this.nome = opcoes.remoto ? '127.0.0.1' : crypto.createHmac('sha256', opcoes.segredo || crypto.randomBytes(32)).update(this.origemAlvo).digest('hex').slice(0, 32) + '.localhost';
    this.remoto = !!opcoes.remoto;
    this.externo = null; // endereço encaminhado pelo VS Code em janela remota
    this.http = null;
    this.porta = 0;
    this.tuneis = new Set();
  }

  iniciar() {
    return new Promise((ok, falha) => {
      const s = http.createServer((req, res) => {
        try {
          this.repassar(req, res);
        } catch (e) {
          this.erro(res, 500, t('Unexpected error in the simulator proxy.'));
        }
      });
      s.on('upgrade', (req, socket, cabeca) => this.tunel(req, socket, cabeca));
      s.on('clientError', (_e, socket) => socket.destroy());
      s.once('error', falha);
      s.listen(0, '127.0.0.1', () => {
        s.removeListener('error', falha);
        s.on('error', () => {});
        this.http = s;
        this.porta = s.address().port;
        ok(this);
      });
    });
  }

  get url() {
    return `http://${this.nome}:${this.porta}`;
  }

  permitir(endereco) {
    this.externo = new URL(endereco);
  }

  // Só a página aberta aqui dentro pode usar a passagem. Sem isto, outro site aberto no navegador
  // falaria com o app como se fosse o próprio app, porque o Origin é trocado no caminho.
  aceita(req) {
    const h = req.headers;
    const host = String(h.host || '').toLowerCase();
    if (!(this.remoto && hostLocal(host)) && host !== `${this.nome}:${this.porta}` && !(this.externo && host === this.externo.host)) return false;
    if (h.origin && h.origin !== this.url && !(this.externo && h.origin === this.externo.origin)) return false;
    return h['sec-fetch-site'] !== 'cross-site' || h['sec-fetch-mode'] === 'navigate';
  }

  atende(endereco) {
    try {
      return new URL(endereco).origin === this.origemAlvo;
    } catch (e) {
      return false;
    }
  }

  urlDe(endereco) {
    const u = new URL(endereco);
    return this.url + u.pathname + u.search + u.hash;
  }

  parar() {
    for (const s of this.tuneis) s.destroy();
    this.tuneis.clear();
    if (!this.http) return;
    const s = this.http;
    this.http = null;
    s.close();
    if (typeof s.closeAllConnections === 'function') s.closeAllConnections();
  }

  portaAlvo() {
    return Number(this.alvo.port) || (this.alvo.protocol === 'https:' ? 443 : 80);
  }

  // Com certificado aceito pela pessoa, nada sai (nem cookie) antes de provar que é o mesmo.
  quandoSeguro(socket, seguir, recusar) {
    const ver = () => (digital(socket) === this.certificado ? seguir() : recusar());
    // Não basta já haver digital: numa sessão retomada o Electron (não o Node puro) mostra a da conexão anterior antes de terminar esta.
    if (socket.secureConnecting === false) ver(); // conexão reaproveitada
    else socket.once('secureConnect', ver);
  }

  repassar(req, res) {
    if (!this.aceita(req)) return this.erro(res, 403, t('Address not allowed.'));
    const cab = {};
    for (const [k, v] of Object.entries(req.headers)) {
      const n = k.toLowerCase();
      if (SALTO.includes(n) || n.startsWith('sec-fetch-')) continue;
      cab[n] = v;
    }
    cab.host = this.alvo.host;
    if (cab.origin) cab.origin = this.origemAlvo;
    if (cab.referer) cab.referer = trocarOrigem(cab.referer, this.url, this.origemAlvo);
    cab['accept-encoding'] = 'identity';

    const https_ = this.alvo.protocol === 'https:';
    const pedido = (https_ ? https : http).request({
      hostname: this.alvo.hostname.replace(/^\[|\]$/g, ''),
      port: this.portaAlvo(),
      method: req.method,
      path: req.url,
      headers: cab,
      rejectUnauthorized: this.confere,
    }, (r) => this.devolver(req, res, r));
    const endereco = `<code>${escapar(this.origemAlvo)}</code>`;
    pedido.on('error', (e) => this.erro(res, 502, e.code === 'CERTIFICADO_MUDOU'
      ? t('The certificate of {0} changed. Enter the address again to check it.', endereco)
      : t('The address {0} did not respond ({1}).', endereco, escapar(e.code || e.message)) + ' ' +
      (this.local ? t('Is it running? Check your project terminal (npm run dev).') : t('Check the address and your connection.'))));
    if (!this.certificado) return req.pipe(pedido);
    pedido.once('socket', (s) => this.quandoSeguro(s, () => req.pipe(pedido),
      () => pedido.destroy(Object.assign(new Error('certificado'), { code: 'CERTIFICADO_MUDOU' }))));
  }

  devolver(req, res, r) {
    const h = { ...r.headers };
    for (const n of SALTO) delete h[n];
    delete h['x-frame-options'];
    if (h['content-security-policy']) {
      const csp = ajustarCsp(h['content-security-policy']);
      if (csp) h['content-security-policy'] = csp;
      else delete h['content-security-policy'];
    }
    if (h.location) h.location = trocarOrigem(h.location, this.origemAlvo, this.url);
    if (h['set-cookie']) h['set-cookie'] = h['set-cookie'].map(ajustarCookie);

    const html = /text\/html/i.test(String(h['content-type'] || '')) && req.method !== 'HEAD' && r.statusCode !== 204 && r.statusCode !== 304;
    if (!html) {
      res.writeHead(r.statusCode, h);
      r.pipe(res);
      r.on('error', () => res.destroy());
      return;
    }

    const cod = String(h['content-encoding'] || '').toLowerCase();
    let corpo = r;
    if (cod === 'gzip' || cod === 'x-gzip') corpo = r.pipe(zlib.createGunzip());
    else if (cod === 'br') corpo = r.pipe(zlib.createBrotliDecompress());
    else if (cod === 'deflate') corpo = r.pipe(zlib.createInflate());
    delete h['content-encoding'];
    delete h['content-length'];
    res.writeHead(r.statusCode, h);
    corpo.on('error', () => res.destroy());
    corpo.pipe(injetorEmFluxo()).pipe(res);
  }

  tunel(req, socket, cabeca) {
    if (!this.aceita(req)) return socket.destroy();
    const opcoes = { host: this.alvo.hostname.replace(/^\[|\]$/g, ''), port: this.portaAlvo() };
    const destino = this.alvo.protocol === 'https:'
      ? tls.connect({ ...opcoes, servername: net.isIP(opcoes.host) ? '' : opcoes.host, rejectUnauthorized: this.confere })
      : net.connect(opcoes);
    let linhas = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const nome = req.rawHeaders[i];
      let valor = req.rawHeaders[i + 1];
      const n = nome.toLowerCase();
      if (n.startsWith('sec-fetch-')) continue;
      if (n === 'host') valor = this.alvo.host;
      else if (n === 'origin') valor = this.origemAlvo;
      linhas += `${nome}: ${valor}\r\n`;
    }
    const seguir = () => {
      destino.write(linhas + '\r\n');
      if (cabeca && cabeca.length) destino.write(cabeca);
      destino.pipe(socket);
      socket.pipe(destino);
    };
    if (this.certificado) this.quandoSeguro(destino, seguir, () => destino.destroy());
    else seguir();
    this.tuneis.add(socket);
    this.tuneis.add(destino);
    const fechar = () => {
      socket.destroy();
      destino.destroy();
      this.tuneis.delete(socket);
      this.tuneis.delete(destino);
    };
    socket.on('error', fechar);
    destino.on('error', fechar);
    socket.on('close', fechar);
    destino.on('close', fechar);
  }

  erro(res, codigo, mensagem) {
    if (res.headersSent) return res.destroy();
    const corpo = Buffer.from(
      `<!DOCTYPE html><html lang="${textos.idioma()}"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Simulator')}</title></head>` +
      '<body style="margin:0;padding:28px 20px;font:15px/1.5 system-ui,sans-serif;color:#1d1d1f">' +
      `<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${t('Error {0}', codigo)}</p><p style="margin:0">${mensagem}</p></body></html>`, 'utf8');
    res.writeHead(codigo, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': corpo.length, 'Cache-Control': 'no-store' });
    res.end(corpo);
  }
}

module.exports = { Intermediario, certificadoDuvidoso, enderecoLocal, ajustarCsp, ajustarCookie, trocarOrigem, HASH_JS, HASH_CSS };
