'use strict';

// Abre o painel fora do VS Code, no navegador, para olhar e testar a tela.
// Uso: node test/harness.js  (fica rodando; imprime o endereço)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { ServidorLocal } = require('../src/servidor');
const { Intermediario } = require('../src/intermediario');
const { APARELHOS } = require('../src/aparelhos');

const raiz = path.join(__dirname, '..');
const saida = path.join(__dirname, '_harness');
fs.mkdirSync(saida, { recursive: true });

const tema = `<style>:root{
--vscode-editor-background:#1f1f1f;--vscode-foreground:#cccccc;--vscode-sideBar-background:#181818;
--vscode-panel-border:#2b2b2b;--vscode-input-background:#313131;--vscode-input-foreground:#cccccc;
--vscode-input-border:#3c3c3c;--vscode-input-placeholderForeground:#989898;--vscode-dropdown-background:#313131;
--vscode-dropdown-foreground:#cccccc;--vscode-dropdown-border:#3c3c3c;--vscode-button-background:#0078d4;
--vscode-button-foreground:#ffffff;--vscode-focusBorder:#0078d4;--vscode-descriptionForeground:#9d9d9d;
--vscode-toolbar-hoverBackground:rgba(90,93,94,.31);--vscode-icon-foreground:#cccccc;
--vscode-font-family:'Segoe WPC','Segoe UI',sans-serif;--vscode-font-size:13px;--vscode-progressBar-background:#0078d4}</style>`;

const falso = `<script nonce="teste">
window.__enviadas = [];
window.deExtensao = function (d) { window.dispatchEvent(new MessageEvent('message', { data: d })); };
window.acquireVsCodeApi = function () {
  return {
    postMessage: function (m) {
      window.__enviadas.push(m);
      setTimeout(function () {
        if (m.tipo === 'pronto') {
          deExtensao({ tipo: 'init', aparelhos: ${JSON.stringify(APARELHOS)}, estado: { favoritos: ['iphone-se','iphone-15','galaxy-s24','pixel-7','ipad-mini'] }, idiomaSistema: new URLSearchParams(location.search).get('idioma') || 'en' });
          if (!location.search.includes('vazio')) {
            var u = location.origin + '/test/_harness/pagina-teste.html';
            deExtensao({ tipo: 'carregar', url: u, exibir: u, local: true, raiz: 'C:\\\\projetos\\\\meu-site' });
          } else {
            deExtensao({ tipo: 'carregar', url: '', exibir: '', sugestao: 'http://localhost:3000' });
          }
        }
        if (m.tipo === 'navegar') {
          var alvo = (window.__intermediarios || []).find(function (i) { return m.url.indexOf(i.para) === 0; });
          if (alvo) deExtensao({ tipo: 'carregar', url: alvo.de + m.url.slice(alvo.para.length), exibir: m.url, local: false, mapa: { de: alvo.de, para: alvo.para } });
          else deExtensao({ tipo: 'carregar', url: m.url, exibir: m.url, local: false });
        }
      }, 0);
    },
    setState: function () {}, getState: function () {}
  };
};
</script>`;

const csp = "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'nonce-teste'; img-src 'self' data:; frame-src http: https:";
const html = fs.readFileSync(path.join(raiz, 'media', 'painel.html'), 'utf8')
  .replace('{{csp}}', csp)
  .replace('{{css}}', '/media/painel.css')
  .replace('{{textos}}', '/media/textos.js')
  .replace('{{browsers}}', '/media/browsers.js')
  .replace('{{js}}', '/media/painel.js')
  .replace(/\{\{nonce\}\}/g, 'teste')
  .replace('</head>', tema + '</head>')
  .replace('<script nonce="teste" src', falso + '<script nonce="teste" src');
fs.writeFileSync(path.join(saida, 'index.html'), html);

fs.writeFileSync(path.join(saida, 'pagina-teste.html'), `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Página de teste</title>
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111}
header{display:flex;justify-content:space-between;align-items:center;padding:56px 20px 14px;background:#111;color:#fff}
header nav a{color:#fff;margin-left:16px;text-decoration:none}.menu{display:none;font-size:22px}
.faixa{padding:28px 20px;color:#fff;background:#e8590c}.faixa h1{margin:0;font-size:44px;letter-spacing:-.02em}
.faixa p{margin:6px 0 0;font-weight:600}
@media (max-width: 899px){.faixa{background:#2b8a3e}}
@media (max-width: 599px){.faixa{background:#1971c2}header nav{display:none}.menu{display:block}}
main{padding:20px}.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.grade div{height:90px;border-radius:12px;background:#f1f3f5;display:grid;place-items:center;color:#495057}
footer{padding:20px;color:#868e96;font-size:13px}
</style></head><body>
<header><strong>Loja Teste</strong><nav><a href="#">Início</a><a href="#">Produtos</a><a href="#">Contato</a></nav><span class="menu">☰</span></header>
<section class="faixa"><h1 id="medida"></h1><p id="faixa"></p></section>
<main><div class="grade"><div>1</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div></div></main>
<footer>carregada em <span id="hora"></span></footer>
<script>
function medir(){var w=innerWidth,h=innerHeight;document.getElementById('medida').textContent=w+' × '+h;
document.getElementById('faixa').textContent=w<600?'celular (azul)':w<900?'tablet (verde)':'desktop (laranja)';}
medir();addEventListener('resize',medir);document.getElementById('hora').textContent=Date.now();
</script></body></html>`);

// App de login de mentira: /entrar grava cookie SameSite=Lax (como a maioria) e /eu mostra se ele voltou.
function appLogin() {
  const s = http.createServer((req, res) => {
    if (req.url.startsWith('/entrar')) {
      const destino = req.url.includes('livre') ? '/eu-livre' : '/eu';
      res.writeHead(302, { Location: destino, 'Set-Cookie': 'sessao=ok; Path=/; HttpOnly; SameSite=Lax' });
      return res.end();
    }
    const cookie = req.headers.cookie || '(nenhum)';
    // /eu-livre: sem X-Frame-Options, para o teste de controle (sem intermediário)
    const cab = { 'Content-Type': 'text/html; charset=utf-8' };
    if (!req.url.startsWith('/eu-livre')) cab['X-Frame-Options'] = 'DENY';
    res.writeHead(200, cab);
    res.end(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body style="font:18px system-ui;padding:24px"><h1 id="cookie">${cookie}</h1><a href="/entrar">entrar</a></body></html>`);
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(`http://localhost:${s.address().port}`)));
}

(async () => {
  const login = await appLogin();
  const intermediarios = [];
  for (const alvo of ['http://localhost:3000', login, ...(process.env.ALVO ? [new URL(process.env.ALVO).origin] : [])]) { // ALVO: um site da internet a mais
    const im = await new Intermediario(alvo + '/').iniciar();
    intermediarios.push({ de: im.url, para: im.origemAlvo });
  }
  const pagina = path.join(saida, 'index.html');
  fs.writeFileSync(pagina, fs.readFileSync(pagina, 'utf8').replace('<script nonce="teste">',
    `<script nonce="teste">window.__intermediarios=${JSON.stringify(intermediarios)};window.__appLogin=${JSON.stringify(login)};`));
  const s = await new ServidorLocal(raiz).iniciar();
  // O painel abre em "localhost" e o intermediário responde em "127.0.0.1": sites diferentes,
  // como no VS Code (o painel é vscode-webview://). Assim o teste de cookie vale.
  console.log(`http://localhost:${s.porta}/test/_harness/index.html`);
})();
