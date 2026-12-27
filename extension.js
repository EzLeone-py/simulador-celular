'use strict';

const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { APARELHOS, aparelhosExtras, resolverId } = require('./src/aparelhos');
const { ServidorLocal } = require('./src/servidor');
const { Intermediario, certificadoDuvidoso, trocarOrigem } = require('./src/intermediario');
const textos = require('./media/textos');

const { t } = textos;

const TIPO_PAINEL = 'simCel.painel';
const CHAVE_ESTADO = 'simCel.estado';
const CHAVE_LIBERADOS = 'simCel.arquivosLiberados';
const CHAVE_CERTIFICADOS = 'simCel.certificadosAceitos';
const CHAVES_VISUAIS = ['aparelho', 'girado', 'zoom', 'moldura', 'modo', 'favoritos', 'comparar', 'simularBrowser', 'browserIos', 'browserAndroid', 'temaBrowser', 'idioma'];

const ESTADO_INICIAL = {
  aparelho: 'iphone-15',
  girado: false,
  zoom: 'encaixar',
  moldura: 'escura',
  modo: 'um',
  favoritos: ['iphone-se', 'iphone-15', 'galaxy-s24', 'pixel-7', 'ipad-mini'],
  comparar: ['iphone-se', 'iphone-15', 'galaxy-s24', 'ipad-mini'],
  simularBrowser: true,
  browserIos: 'safari',
  browserAndroid: 'chrome',
  temaBrowser: 'escuro',
  idioma: 'auto',
  fonte: null, // { tipo: 'url', url } ou { tipo: 'arquivo', caminho }
};

let ctx;
let painel = null;
let servidor = null;       // arquivo HTML do disco
let intermediario = null;  // endereço local (localhost:3000...)
let vigia = null;
let barra = null;
let espera = null;

const config = () => vscode.workspace.getConfiguration('simCel');
const estado = () => migrar({ ...ESTADO_INICIAL, ...ctx.globalState.get(CHAVE_ESTADO, {}) });

// Aparelho que mudou de ID numa lista nova continua escolhido, favoritado e na comparação.
function migrar(e) {
  const unicos = (lista) => [...new Set((Array.isArray(lista) ? lista : []).map(resolverId))];
  return { ...e, aparelho: resolverId(e.aparelho), favoritos: unicos(e.favoritos), comparar: unicos(e.comparar) };
}
const guardar = (parcial) => ctx.globalState.update(CHAVE_ESTADO, { ...estado(), ...parcial });
const enviar = (msg) => { if (painel) painel.webview.postMessage(msg); };

function activate(context) {
  ctx = context;
  textos.definir(textos.resolver(estado().idioma, vscode.env.language));
  const registrar = (id, fn) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));

  registrar('simCel.abrir', () => abrirPainel());
  registrar('simCel.abrirUrl', abrirUrl);
  registrar('simCel.abrirArquivo', (uri) => abrirArquivo(uri));
  registrar('simCel.trocarAparelho', trocarAparelho);
  registrar('simCel.girar', () => enviar({ tipo: 'girar' }));
  registrar('simCel.recarregar', () => enviar({ tipo: 'recarregar' }));
  for (let i = 1; i <= 5; i++) registrar(`simCel.favorito${i}`, () => enviar({ tipo: 'favorito', indice: i - 1 }));

  context.subscriptions.push(vscode.window.registerWebviewPanelSerializer(TIPO_PAINEL, {
    async deserializeWebviewPanel(p) {
      prepararPainel(p);
    },
  }));

  barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  barra.command = 'simCel.abrir';
  context.subscriptions.push(barra);
  atualizarBarra();

  context.subscriptions.push(vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration('simCel.mostrarNaBarraDeStatus')) atualizarBarra();
    if (e.affectsConfiguration('simCel.aparelhosExtras')) enviar({ tipo: 'aparelhos', aparelhos: listaAparelhos() });
  }));

  // Modo URL: o servidor do projeto (Vite, Next...) costuma recarregar sozinho.
  // Se não recarregar, a pessoa liga "recarregarUrlAoSalvar".
  context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(() => {
    const f = estado().fonte;
    if (!painel || (f && f.tipo === 'arquivo')) return;
    if (config().get('recarregarUrlAoSalvar')) enviar({ tipo: 'recarregar' });
  }));

  context.subscriptions.push({ dispose: pararTudo });
}

function deactivate() {
  pararTudo();
}

function atualizarBarra() {
  barra.text = `$(device-mobile) ${t('Phone')}`;
  barra.tooltip = t('Open Phone Simulator');
  if (config().get('mostrarNaBarraDeStatus', true)) barra.show();
  else barra.hide();
}

function listaAparelhos() {
  return APARELHOS.concat(aparelhosExtras(config().get('aparelhosExtras')));
}

// ---------- painel ----------

async function abrirPainel(novaFonte) {
  if (novaFonte) await guardar({ fonte: novaFonte });
  if (painel) {
    painel.reveal(undefined, true);
    if (novaFonte) await carregarFonte();
    return;
  }
  const p = vscode.window.createWebviewPanel(
    TIPO_PAINEL,
    t('Phone'),
    { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
    { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'media')] },
  );
  prepararPainel(p);
}

function prepararPainel(p) {
  painel = p;
  p.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'media')] };
  p.iconPath = {
    light: vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icone-claro.svg'),
    dark: vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icone-escuro.svg'),
  };
  p.webview.html = montarHtml(p.webview);
  p.webview.onDidReceiveMessage(receber);
  p.onDidDispose(() => {
    if (painel === p) painel = null;
    vscode.commands.executeCommand('setContext', 'simCel.aberto', false);
    pararTudo();
  });
  vscode.commands.executeCommand('setContext', 'simCel.aberto', true);
}

function montarHtml(webview) {
  const nonce = crypto.randomBytes(18).toString('base64');
  const midia = (arquivo) => webview.asWebviewUri(vscode.Uri.joinPath(ctx.extensionUri, 'media', arquivo)).toString();
  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}'`,
    `img-src ${webview.cspSource} data:`,
    'frame-src http: https:',
  ].join('; ');
  const trocas = { csp, nonce, css: midia('painel.css'), textos: midia('textos.js'), browsers: midia('browsers.js'), js: midia('painel.js') };
  return fs.readFileSync(path.join(ctx.extensionPath, 'media', 'painel.html'), 'utf8')
    .replace(/\{\{(\w+)\}\}/g, (tudo, chave) => (chave in trocas ? trocas[chave] : tudo));
}

async function receber(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.tipo) {
    case 'pronto':
      enviar({ tipo: 'init', aparelhos: listaAparelhos(), estado: estado(), idiomaSistema: vscode.env.language });
      await carregarFonte();
      break;
    case 'estado':
      await guardar(soVisual(msg.estado));
      trocarIdioma();
      break;
    case 'navegar':
      await navegar(msg.url);
      break;
    case 'escolherArquivo':
      await abrirArquivo(undefined, true);
      break;
    case 'externo': {
      const url = normalizar(msg.url);
      if (url) vscode.env.openExternal(vscode.Uri.parse(url));
      break;
    }
    case 'devtools':
      vscode.commands.executeCommand('workbench.action.webview.openDeveloperTools');
      break;
  }
}

function trocarIdioma() {
  const novo = textos.resolver(estado().idioma, vscode.env.language);
  if (novo === textos.idioma()) return;
  textos.definir(novo);
  atualizarBarra();
  if (painel) painel.title = t('Phone');
}

function soVisual(e) {
  const saida = {};
  if (!e || typeof e !== 'object') return saida;
  for (const k of CHAVES_VISUAIS) {
    if (!(k in e)) continue;
    const v = e[k];
    if ((k === 'favoritos' || k === 'comparar') && Array.isArray(v)) saida[k] = v.filter((x) => typeof x === 'string').slice(0, 12);
    else if (k === 'girado' || k === 'simularBrowser') saida[k] = Boolean(v);
    else if (typeof v === 'string') saida[k] = v;
  }
  return saida;
}

// ---------- o que aparece dentro do aparelho ----------

async function telaVazia() {
  pararTudo();
  await guardar({ fonte: null });
  enviar({ tipo: 'carregar', url: '', exibir: '', sugestao: config().get('urlPadrao') });
}

async function carregarFonte() {
  const f = estado().fonte;
  if (f && f.tipo === 'arquivo') {
    if (!fs.existsSync(f.caminho)) {
      vscode.window.showWarningMessage(t('Simulator: the file {0} no longer exists.', path.basename(f.caminho)));
      return enviar({ tipo: 'carregar', url: '', exibir: '', sugestao: config().get('urlPadrao') });
    }
    const raiz = raizDoSite(f.caminho); // uma vez só: a pasta mostrada na pergunta é a que vai ser servida
    if (!(await liberarArquivo(f.caminho, raiz))) return telaVazia();
    if (!painel) return; // fechou o painel com a pergunta aberta
    try {
      pararIntermediario();
      const url = await servirArquivo(f.caminho, raiz);
      return mostrar(url, { local: true, raiz: servidor.raiz });
    } catch (e) {
      vscode.window.showErrorMessage(t('Simulator: could not start the local server ({0}).', e.message));
      return;
    }
  }
  if (f && f.tipo === 'url' && f.url) return mostrarUrl(f.url);
  enviar({ tipo: 'carregar', url: '', exibir: '', sugestao: config().get('urlPadrao') });
}

async function mostrar(url, extra) {
  enviar({ tipo: 'carregar', url: await enderecoReal(url), exibir: url, ...extra });
}

// Todo endereço http(s) passa pelo intermediário (libera X-Frame-Options, esconde a barra de rolagem,
// recarrega no lugar): site da internet também pode proibir ser aberto em quadro. Se falhar ou estiver desligado, carrega direto.
async function mostrarUrl(url) {
  if (config().get('usarIntermediario', true) && /^https?:\/\//i.test(url)) {
    const certificado = await certificadoAceito(url);
    if (!painel || (estado().fonte || {}).url !== url) return; // fechou ou foi para outro endereço enquanto isso
    if (certificado === null) return telaVazia();
    try {
      if (!intermediario || !intermediario.atende(url) || intermediario.certificado !== certificado) {
        pararIntermediario();
        intermediario = await new Intermediario(url, { remoto: emRemoto(), segredo: segredo(), certificado }).iniciar();
        intermediario.permitir(await enderecoReal(intermediario.url));
      }
      return mostrar(intermediario.urlDe(url), {
        local: false,
        exibir: url,
        mapa: { de: intermediario.url, para: intermediario.origemAlvo },
      });
    } catch (e) {
      pararIntermediario();
    }
  }
  pararIntermediario();
  return mostrar(url, { local: false });
}

// Rede local com certificado que não confere (comum em servidor de desenvolvimento): pergunta uma vez por
// certificado. Devolve a digital aceita, '' se não precisa, null se a pessoa não quis abrir.
async function certificadoAceito(url) {
  const digital = await certificadoDuvidoso(url);
  if (!digital) return '';
  const { origin } = new URL(url);
  const aceitos = ctx.globalState.get(CHAVE_CERTIFICADOS, {});
  if (aceitos[origin] === digital) return digital;
  const abrir = t('Open page');
  const escolha = await vscode.window.showWarningMessage(t('Open {0} in the simulator?', origin), {
    modal: true,
    detail: t('The certificate of this address could not be verified. This is common for a development server on your network. Open it only if you recognize the address.'),
  }, abrir);
  if (escolha !== abrir) return null;
  await ctx.globalState.update(CHAVE_CERTIFICADOS, { ...aceitos, [origin]: digital });
  return digital;
}

// Em SSH, WSL, Codespaces, o "localhost" é o da máquina remota: o VS Code encaminha a porta.
// Um por instalação: o endereço de cada site fica igual entre uma sessão e outra, e o login não se perde.
function segredo() {
  let s = ctx.globalState.get('simCel.segredo');
  if (!s) {
    s = require('crypto').randomBytes(32).toString('hex');
    ctx.globalState.update('simCel.segredo', s);
  }
  return s;
}

function emRemoto() {
  return !!vscode.env.remoteName || vscode.env.uiKind === vscode.UIKind.Web;
}

async function enderecoReal(url) {
  if (!emRemoto()) return url;
  try {
    const host = new URL(url).hostname;
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return url;
    return (await vscode.env.asExternalUri(vscode.Uri.parse(url))).toString(true);
  } catch (e) {
    return url;
  }
}

function normalizar(texto) {
  let t = String(texto || '').trim();
  if (!t) return '';
  if (/^\d{2,5}$/.test(t)) t = 'localhost:' + t; // "3000" vira localhost:3000
  else if (/^:\d{2,5}/.test(t)) t = 'localhost' + t;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) {
    const local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0|192\.168\.|10\.)/i.test(t);
    t = (local ? 'http://' : 'https://') + t;
  }
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (u.hostname === '0.0.0.0') u.hostname = 'localhost';
    return u.toString();
  } catch (e) {
    return '';
  }
}

async function navegar(texto) {
  let url = normalizar(texto);
  if (!url) {
    vscode.window.showWarningMessage(t('Simulator: that address does not look valid. Example: localhost:3000'));
    return;
  }
  if (servidor && url.startsWith(servidor.url + '/')) return mostrar(url, { local: true, raiz: servidor.raiz });
  if (intermediario) url = trocarOrigem(url, intermediario.url, intermediario.origemAlvo);
  pararServidor();
  await guardar({ fonte: { tipo: 'url', url } });
  return mostrarUrl(url);
}

async function abrirUrl() {
  const f = estado().fonte;
  const atual = f && f.tipo === 'url' ? f.url : config().get('urlPadrao');
  const texto = await vscode.window.showInputBox({
    title: t('Phone Simulator'),
    prompt: t('Address of your app (just the port also works: 3000)'),
    value: atual,
  });
  if (!texto) return;
  const url = normalizar(texto);
  if (!url) return vscode.window.showWarningMessage(t('Simulator: that address does not look valid. Example: localhost:3000'));
  await abrirPainel({ tipo: 'url', url });
}

async function abrirArquivo(uri, perguntar) {
  let alvo = uri instanceof vscode.Uri ? uri : undefined;
  if (!alvo && !perguntar) {
    const doc = vscode.window.activeTextEditor && vscode.window.activeTextEditor.document;
    if (doc && doc.uri.scheme === 'file' && /\.html?$/i.test(doc.uri.fsPath)) alvo = doc.uri;
  }
  if (!alvo) {
    const pasta = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
    const escolha = await vscode.window.showOpenDialog({
      canSelectMany: false,
      defaultUri: pasta ? pasta.uri : undefined,
      filters: { [t('HTML pages')]: ['html', 'htm'] },
      openLabel: t('View on phone'),
    });
    if (!escolha || !escolha[0]) return;
    alvo = escolha[0];
  }
  if (alvo.scheme !== 'file') {
    vscode.window.showWarningMessage(t('Simulator: I can only open files that are on disk.'));
    return;
  }
  await abrirPainel({ tipo: 'arquivo', caminho: alvo.fsPath });
}

// A raiz do site é a pasta mais alta (dentro do projeto aberto) que ainda tem index.html.
// Assim "/css/estilo.css" e "../img/foto.png" funcionam como no ar.
function raizDoSite(arquivo) {
  const pasta = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(arquivo));
  const limite = pasta ? path.resolve(pasta.uri.fsPath) : null;
  let raiz = path.dirname(path.resolve(arquivo));
  for (let i = 0; i < 12; i++) {
    const acima = path.dirname(raiz);
    if (acima === raiz) break;
    if (limite && path.relative(limite, acima).startsWith('..')) break;
    if (!fs.existsSync(path.join(acima, 'index.html'))) break;
    raiz = acima;
  }
  return raiz;
}

function doProjeto(arquivo) {
  return vscode.workspace.isTrusted && !!vscode.workspace.getWorkspaceFolder(vscode.Uri.file(arquivo));
}

// A página roda com acesso à pasta dela. Fora de um projeto confiável, pergunta uma vez por arquivo e pasta:
// aceitar um download não libera o próximo que cair ali, nem uma pasta maior se o index.html de cima aparecer depois.
async function liberarArquivo(arquivo, raiz) {
  const liberados = ctx.globalState.get(CHAVE_LIBERADOS, []);
  if (doProjeto(arquivo) || liberados.some((l) => l.arquivo === arquivo && l.raiz === raiz)) return true;
  const abrir = t('Open page');
  const escolha = await vscode.window.showWarningMessage(t('Open {0} in the simulator?', path.basename(arquivo)), {
    modal: true,
    detail: t('This page is not in a trusted project. It will be able to read other web files in {0}. Open it only if you know where it came from.', raiz),
  }, abrir);
  if (escolha !== abrir) return false;
  await ctx.globalState.update(CHAVE_LIBERADOS, [...liberados, { arquivo, raiz }]);
  return true;
}

async function servirArquivo(arquivo, raiz) {
  if (!servidor || path.resolve(servidor.raiz).toLowerCase() !== path.resolve(raiz).toLowerCase()) {
    pararServidor();
    servidor = await new ServidorLocal(raiz).iniciar();
    servidor.permitir(await enderecoReal(servidor.url));
    vigiar(raiz);
  }
  servidor.restrito = !doProjeto(arquivo);
  return servidor.urlDe(arquivo);
}

function vigiar(raiz) {
  if (vigia) vigia.dispose();
  vigia = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(raiz), '**/*'));
  const mudou = (uri) => {
    if (/[\\/](node_modules|\.git)[\\/]/.test(uri.fsPath)) return;
    clearTimeout(espera);
    espera = setTimeout(() => enviar({ tipo: 'recarregar' }), 150);
  };
  vigia.onDidChange(mudou);
  vigia.onDidCreate(mudou);
  vigia.onDidDelete(mudou);
}

function pararServidor() {
  clearTimeout(espera);
  if (vigia) vigia.dispose();
  vigia = null;
  if (servidor) servidor.parar();
  servidor = null;
}

function pararIntermediario() {
  if (intermediario) intermediario.parar();
  intermediario = null;
}

function pararTudo() {
  pararServidor();
  pararIntermediario();
}

async function trocarAparelho() {
  const atual = estado().aparelho;
  const itens = [];
  let grupo = null;
  for (const a of listaAparelhos()) {
    if (a.grupo !== grupo) {
      itens.push({ label: t(a.grupo), kind: vscode.QuickPickItemKind.Separator });
      grupo = a.grupo;
    }
    itens.push({
      label: (a.id === atual ? '$(check) ' : '') + t(a.nome),
      description: `${a.w} × ${a.h}`,
      detail: a.tambem ? t('Same size: {0}', t(a.tambem)) : undefined,
      id: a.id,
    });
  }
  const escolha = await vscode.window.showQuickPick(itens, { title: t('Phone Simulator'), placeHolder: t('Choose a device'), matchOnDetail: true });
  if (!escolha) return;
  await guardar({ aparelho: escolha.id, modo: 'um' });
  if (painel) {
    enviar({ tipo: 'aparelho', id: escolha.id });
    painel.reveal(undefined, true);
  } else {
    abrirPainel();
  }
}

module.exports = { activate, deactivate, normalizar, raizDoSite };
