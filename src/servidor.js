'use strict';

// Servidor estático mínimo (só Node, sem dependência) para abrir um HTML do disco
// dentro do simulador. Escuta só em 127.0.0.1 e nunca serve nada fora da pasta raiz.

const http = require('http');
const fs = require('fs');
const path = require('path');
const textos = require('../media/textos');

const { t } = textos;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.lottie': 'application/zip',
};

// Página de fora do projeto: documento pessoal costuma morar na mesma pasta (Downloads) e site não precisa dele para aparecer.
const FORA_DO_RESTRITO = ['.txt', '.pdf'];

// Vai dentro de toda página HTML servida: conta ao painel qual página está aberta
// (para a barra de endereço e o histórico acompanharem) e recarrega, volta ou avança quando o painel pede.
// O estilo esconde a barra de rolagem do Windows: no celular ela flutua e não ocupa largura.
const ESTILO = '*{scrollbar-width:none!important}';
const JS = '(function(){' +
  'function avisar(ev,carga){try{parent.postMessage({simcel:"local",href:location.href,ev:ev,carga:!!carga},"*")}catch(e){}}' +
  'var n=window.navigation,p=performance.getEntriesByType("navigation")[0],q=function(){};' +
  'avisar({back_forward:"traverse",reload:"replace"}[p&&p.type]||"push",true);' +
  'if(n)n.addEventListener("currententrychange",function(e){if(e.navigationType)avisar(e.navigationType)});' +
  'addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d)return;' +
  'if(d.simcel==="recarregar")location.reload();' +
  // nativo: guarda rolagem e estado do app. Ao comparar, o histórico é um só para todos os quadros e um mexeria no outro.
  // Só navega na mesma origem: quem emoldurar a página não consegue mandar javascript: nem outro site.
  'if(d.simcel==="ir"){var v=d.passo<0;if(d.nativo&&n&&(v?n.canGoBack:n.canGoForward)){var r=v?n.back():n.forward();r.committed.catch(q);r.finished.catch(q)}else if(String(d.href).indexOf(location.origin+"/")===0)location.replace(d.href)}});' +
  'var ult;function cor(){var c="",l=[document.documentElement,document.body];' +
  'for(var i=0;i<2&&!c;i++){var v=l[i]&&getComputedStyle(l[i]).backgroundColor;if(v&&!/^(transparent|rgba\\(.*,\\s*0\\))$/.test(v))c=v}' +
  'c=c||"rgb(255, 255, 255)";if(c!==ult){ult=c;try{parent.postMessage({simcel:"cor",cor:c},"*")}catch(e){}}}' +
  'addEventListener("DOMContentLoaded",cor);addEventListener("load",cor);' +
  '})();';
const SCRIPT = `<style data-simulador-celular>${ESTILO}</style><script data-simulador-celular>${JS}</script>`;

function injetar(html) {
  const pos = html.search(/<\/head\s*>/i);
  if (pos !== -1) return html.slice(0, pos) + SCRIPT + html.slice(pos);
  return html + SCRIPT; // nunca antes do <!DOCTYPE>, senão a página cai em modo quirks
}

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Bloqueia DNS rebinding: só aceita pedido endereçado a localhost.
function hostLocal(host) {
  const nome = String(host || '').toLowerCase().replace(/:\d+$/, '');
  return nome === '127.0.0.1' || nome === 'localhost' || nome === '[::1]';
}

class ServidorLocal {
  constructor(raiz) {
    this.raiz = path.resolve(raiz);
    this.restrito = false; // página de fora do projeto: sem lista de arquivos e só tipos usados em site
    this.hostExterno = null; // endereço encaminhado pelo VS Code em janela remota
    this.http = null;
    this.porta = 0;
  }

  iniciar() {
    return new Promise((ok, falha) => {
      const s = http.createServer((req, res) => {
        try {
          this.responder(req, res);
        } catch (e) {
          this.erro(res, 500, t('Unexpected error in the simulator server.'));
        }
      });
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
    return `http://127.0.0.1:${this.porta}`;
  }

  permitir(endereco) {
    this.hostExterno = new URL(endereco).host;
  }

  contem(caminho, raiz = this.raiz) {
    const rel = path.relative(raiz, path.resolve(caminho));
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  }

  // Confere o caminho REAL: atalho (symlink) para fora, nome curto do Windows (ENV~1) e arquivo oculto
  // (.env, .git) não saem. ".pnpm" é onde o pnpm guarda as bibliotecas do projeto.
  liberado(alvo) {
    try {
      const raiz = fs.realpathSync.native(this.raiz);
      const real = fs.realpathSync.native(alvo);
      return this.contem(real, raiz) && !path.relative(raiz, real).split(path.sep)
        .some((p) => p.startsWith('.') && p !== '.well-known' && p !== '.pnpm');
    } catch (e) {
      return false;
    }
  }

  urlDe(arquivo) {
    const rel = path.relative(this.raiz, path.resolve(arquivo));
    return `${this.url}/${rel.split(path.sep).map(encodeURIComponent).join('/')}`;
  }

  parar() {
    if (!this.http) return;
    const s = this.http;
    this.http = null;
    s.close();
    if (typeof s.closeAllConnections === 'function') s.closeAllConnections();
  }

  responder(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return this.erro(res, 405, t('Method not supported.'));
    if (!hostLocal(req.headers.host) && req.headers.host !== this.hostExterno) return this.erro(res, 403, t('Address not allowed.'));

    let u;
    let caminho;
    try {
      u = new URL(req.url, 'http://127.0.0.1');
      caminho = decodeURIComponent(u.pathname);
    } catch (e) {
      return this.erro(res, 400, t('Invalid address.'));
    }
    if (caminho.includes('\0')) return this.erro(res, 400, t('Invalid address.'));

    const alvo = path.resolve(this.raiz, '.' + caminho);
    if (!this.contem(alvo)) return this.erro(res, 403, t('Outside the project folder.'));
    fs.stat(alvo, (e, st) => {
      if (e) return this.erro(res, 404, t('Could not find {0} in the project folder.', `<code>${escapar(caminho)}</code>`));
      if (!this.liberado(alvo)) return this.erro(res, 403, t('Hidden file, or outside the project folder.'));
      if (st.isDirectory()) {
        if (!u.pathname.endsWith('/')) {
          res.writeHead(301, { Location: u.pathname + '/' + u.search });
          return res.end();
        }
        const indice = path.join(alvo, 'index.html');
        return fs.stat(indice, (e2, st2) => {
          if (!e2 && st2.isFile()) {
            if (!this.liberado(indice)) return this.erro(res, 403, t('Hidden file, or outside the project folder.'));
            return this.enviar(req, res, indice, st2);
          }
          if (this.restrito) return this.erro(res, 403, t('Not available to a page outside your project. To allow it, open its folder in VS Code.'));
          this.listar(req, res, alvo, caminho);
        });
      }
      this.enviar(req, res, alvo, st);
    });
  }

  enviar(req, res, arquivo, st) {
    const ext = path.extname(arquivo).toLowerCase();
    if (this.restrito && (!TIPOS[ext] || FORA_DO_RESTRITO.includes(ext))) {
      return this.erro(res, 403, t('Not available to a page outside your project. To allow it, open its folder in VS Code.'));
    }
    const cab = { 'Content-Type': TIPOS[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };

    if (ext === '.html' || ext === '.htm') {
      return fs.readFile(arquivo, 'utf8', (e, html) => {
        if (e) return this.erro(res, 500, t('Could not read the file.'));
        this.html(req, res, 200, injetar(html));
      });
    }

    const total = st.size;
    cab['Accept-Ranges'] = 'bytes';
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || '').trim());
    if (m && (m[1] || m[2])) {
      let ini;
      let fim;
      if (m[1] === '') {
        ini = Math.max(0, total - Number(m[2]));
        fim = total - 1;
      } else {
        ini = Number(m[1]);
        fim = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
      }
      if (ini > fim || ini >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        return res.end();
      }
      res.writeHead(206, { ...cab, 'Content-Range': `bytes ${ini}-${fim}/${total}`, 'Content-Length': fim - ini + 1 });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(arquivo, { start: ini, end: fim }).on('error', () => res.destroy()).pipe(res);
    }

    res.writeHead(200, { ...cab, 'Content-Length': total });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(arquivo).on('error', () => res.destroy()).pipe(res);
  }

  listar(req, res, pasta, caminho) {
    fs.readdir(pasta, { withFileTypes: true }, (e, itens) => {
      if (e) return this.erro(res, 500, t('Could not read the folder.'));
      const linhas = itens
        .filter((i) => !i.name.startsWith('.'))
        .sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name))
        .map((i) => {
          const barra = i.isDirectory() ? '/' : '';
          return `<li><a href="${encodeURIComponent(i.name)}${barra}">${escapar(i.name)}${barra}</a></li>`;
        })
        .join('');
      const subir = caminho !== '/' ? '<li><a href="../">../</a></li>' : '';
      this.html(req, res, 200, injetar(
        `<!DOCTYPE html><html lang="${textos.idioma()}"><head><meta charset="utf-8">` +
        '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        `<title>${escapar(caminho)}</title><style>` +
        'body{margin:0;padding:20px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d1d1f;background:#fff}' +
        'h1{margin:0 0 12px;font-size:15px;font-weight:600;word-break:break-all;color:#6e6e73}' +
        'ul{margin:0;padding:0;list-style:none}' +
        'a{display:block;padding:11px 2px;border-bottom:1px solid #ececf0;color:#0a58ca;text-decoration:none;word-break:break-all}' +
        `</style></head><body><h1>${escapar(caminho)}</h1><ul>${subir}${linhas}</ul></body></html>`
      ));
    });
  }

  erro(res, codigo, mensagem) {
    if (res.headersSent) return res.destroy();
    this.html(null, res, codigo,
      `<!DOCTYPE html><html lang="${textos.idioma()}"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Simulator')}</title></head>` +
      '<body style="margin:0;padding:28px 20px;font:15px/1.5 system-ui,sans-serif;color:#1d1d1f">' +
      `<p style="margin:0 0 6px;font-size:13px;color:#6e6e73">${t('Error {0}', codigo)}</p><p style="margin:0">${mensagem}</p></body></html>`);
  }

  html(req, res, codigo, corpo) {
    const buf = Buffer.from(corpo, 'utf8');
    res.writeHead(codigo, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
    res.end(req && req.method === 'HEAD' ? undefined : buf);
  }
}

module.exports = { ServidorLocal, injetar, hostLocal, escapar, SCRIPT, ESTILO, JS };
