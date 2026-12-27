(function () {
  'use strict';

  const vscode = acquireVsCodeApi();
  const { t } = SimTextos;
  const $ = (id) => document.getElementById(id);

  // Borda da moldura [cima, direita, baixo, esquerda] e raios, em px CSS, com o aparelho em pé.
  const GEO = {
    ilha: { borda: [14, 14, 14, 14], raioTela: 55, raioCorpo: 68 },
    entalhe: { borda: [14, 14, 14, 14], raioTela: 44, raioCorpo: 57 },
    botao: { borda: [74, 16, 74, 16], raioTela: 2, raioCorpo: 52 },
    furo: { borda: [11, 11, 11, 11], raioTela: 30, raioCorpo: 40 },
    gota: { borda: [11, 11, 13, 11], raioTela: 26, raioCorpo: 37 },
    reto: { borda: [46, 10, 46, 10], raioTela: 10, raioCorpo: 38 },
    tablet: { borda: [24, 24, 24, 24], raioTela: 18, raioCorpo: 40 },
  };
  const PADRAO_COMPARAR = ['iphone-se', 'iphone-15', 'galaxy-s24', 'ipad-mini'];
  const MAX_FAVORITOS = 5;
  const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock';
  const PERMISSOES = 'clipboard-write; fullscreen; autoplay';

  const ui = {
    form: $('formUrl'),
    url: $('url'),
    voltar: $('voltar'),
    avancar: $('avancar'),
    recarregar: $('recarregar'),
    arquivo: $('arquivo'),
    externo: $('externo'),
    devtools: $('devtools'),
    aparelho: $('aparelho'),
    fav: $('fav'),
    girar: $('girar'),
    zoom: $('zoom'),
    moldura: $('moldura'),
    modoUm: $('modoUm'),
    modoComparar: $('modoComparar'),
    favoritos: $('favoritos'),
    palco: $('palco'),
    info: $('info'),
    ajustes: $('ajustes'),
    simular: $('simular'),
    tema: $('tema'),
    notaSafari: $('notaSafari'),
    idioma: $('idioma'),
  };

  let aparelhos = [];
  let est = null;
  let idiomaSistema = 'en';
  let url = '';        // o que os aparelhos carregam
  let exibida = '';    // o que aparece na barra
  let fonteLocal = null; // pasta servida, quando é arquivo do disco
  let mapa = null;       // { de, para }: endereço do intermediário -> endereço original do app
  let escalaAtual = 1;
  let avisoAte = 0;
  const quadros = new Map(); // chave -> quadro (no modo 1 aparelho a chave é "unico")

  const porId = (id) => aparelhos.find((a) => a.id === id);
  const guardar = () => vscode.postMessage({ tipo: 'estado', estado: est });

  function el(tag, classe) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    return n;
  }

  // ---------- medidas ----------

  function medidas(a) {
    const g = GEO[a.tipo] || GEO.furo;
    let [t, r, b, l] = est.moldura === 'nenhuma' ? [0, 0, 0, 0] : g.borda;
    let w = a.w;
    let h = a.h;
    if (est.girado) {
      [w, h] = [h, w];
      [t, r, b, l] = [r, b, l, t]; // gira no sentido anti-horário: o topo vai para a esquerda
    }
    return { w, h, t, r, b, l, W: w + l + r, H: h + t + b, g };
  }

  // O que o browser escolhido ocupa neste aparelho. Deitado e em tablet, a página fica sozinha.
  function navegador(a) {
    const b = est.simularBrowser && !est.girado && a.so
      ? SimBrowsers.achar(a.so, a.so === 'ios' ? est.browserIos : est.browserAndroid) : SimBrowsers.LIMPO;
    const barra = !est.girado && a.barra && (est.moldura !== 'nenhuma' || b !== SimBrowsers.LIMPO) ? a.barra : 0;
    const [topo, pe] = SimBrowsers.alturas(b, a.so, a.tipo === 'botao');
    return { b, barra, topo, pe };
  }

  function escala(lista) {
    if (est.zoom !== 'encaixar') return Number(est.zoom) / 100 || 1;
    if (!lista.length) return 1;
    const cs = getComputedStyle(ui.palco);
    const legenda = 30;
    const largura = ui.palco.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
    const altura = ui.palco.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - legenda - 2;
    // O espaço entre aparelhos não encolhe com o zoom: sai da largura antes da conta.
    const gap = parseFloat(cs.columnGap) || 0;
    const somaW = lista.reduce((s, m) => s + m.W, 0);
    const maxH = Math.max(...lista.map((m) => m.H));
    const livre = largura - gap * (lista.length - 1) - lista.length; // 1px por arredondamento
    const s = Math.min(1, livre / somaW, altura / maxH);
    return Math.max(0.15, Math.floor(s * 1000) / 1000);
  }

  // ---------- quadros (um por aparelho na tela) ----------

  function criarQuadro() {
    const q = { href: '', pilha: [], i: -1, indo: null, chegou: false, fora: false, desenhado: '' };
    q.cena = el('div', 'cena');
    q.caixa = el('div', 'caixa');
    q.corpo = el('div', 'corpo');
    q.tela = el('div', 'tela');
    q.iframe = el('iframe');
    q.iframe.setAttribute('sandbox', SANDBOX);
    q.iframe.setAttribute('allow', PERMISSOES);
    q.iframe.addEventListener('load', () => {
      q.cena.classList.remove('carregando');
      // Carregou sem dar notícia: um link levou para outro site, fora do intermediário.
      q.fora = Boolean(url) && !q.chegou && q.i >= 0;
      q.chegou = false;
      atualizarBotoes();
    });
    q.vazio = el('div', 'vazio');
    q.vazio.append(el('p'));
    escreverVazio(q);
    q.status = el('div', 'status');
    q.status.innerHTML = '<span>9:41</span><i></i><span><svg class="wifi" viewBox="0 0 18 12"><path d="M1.5 4.2a11 11 0 0 1 15 0M4.300 7a7 7 0 0 1 9.400 0" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/><circle cx="9" cy="10.200" r="1.500"/></svg><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="16" height="8" rx="1.6"/><rect x="24" y="4" width="2" height="4" rx="1" opacity=".45"/></svg></span>';
    q.topo = el('div', 'nb nb-topo');
    q.pe = el('div', 'nb nb-pe');
    q.tela.append(q.iframe, q.vazio, q.status, q.topo, q.pe, el('div', 'recorte'), el('div', 'indicador'));
    q.corpo.append(q.tela, el('div', 'home'), el('div', 'alto'), el('i', 'lado lado-1'), el('i', 'lado lado-2'), el('i', 'lado lado-3'));
    q.caixa.append(q.corpo);
    q.legenda = el('div', 'legenda');
    q.cena.append(q.caixa, q.legenda);
    carregarEm(q);
    return q;
  }

  const origemDe = (u) => { try { return new URL(u).origin; } catch (e) { return ''; } };

  // Barra de status na cor do topo da página; letra clara ou escura pelo brilho dessa cor.
  function pintarBarra(q, cor) {
    const [r, g, b] = (cor.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
    q.corpo.style.setProperty('--cor-barra', cor);
    q.corpo.style.setProperty('--tinta-barra', 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000' : '#fff');
  }

  // Safari, Samsung e os do iPhone mostram só o domínio; Chrome, Edge e Firefox do Android mostram o endereço.
  const dominioDe = (t) => {
    try { return new URL(t).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  };

  function escreverEndereco(q, href) {
    q.endereco = href;
    for (const n of q.corpo.querySelectorAll('[data-endereco]')) {
      n.textContent = n.dataset.endereco === 'dominio' ? dominioDe(href) : href.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    }
  }

  function escreverVazio(q) {
    const forte = el('strong');
    forte.textContent = t('Nothing loaded yet');
    q.vazio.firstChild.replaceChildren(forte, t('Type your app address above and press Enter (for example localhost:3000), or open an HTML file.'));
  }

  // ---------- voltar, avançar, recarregar ----------

  // Cada aparelho tem a sua lista de páginas: o histórico do navegador é um só para todos os quadros.
  function anotar(q, href, ev) {
    if (q.indo !== null) {
      q.i = q.indo;
      q.indo = null;
      q.pilha[q.i] = href;
    } else if (q.i < 0 || (ev === 'push' && q.pilha[q.i] !== href)) {
      q.pilha = q.pilha.slice(0, q.i + 1).concat(href);
      q.i = q.pilha.length - 1;
    } else if (ev === 'traverse') { // a própria página chamou history.back()
      const alvo = [q.i - 1, q.i + 1].find((i) => q.pilha[i] === href);
      if (alvo !== undefined) q.i = alvo;
      else q.pilha[q.i] = href;
    } else {
      q.pilha[q.i] = href;
    }
    q.fora = false;
  }

  const podeIr = (q, passo) => (passo < 0 ? q.fora || q.i > 0 : !q.fora && q.i < q.pilha.length - 1);

  function ir(q, passo) {
    if (!podeIr(q, passo)) return;
    q.indo = q.fora ? q.i : q.i + passo;
    const href = q.pilha[q.indo];
    const origem = origemDe(href);
    if (q.fora || origem !== origemDe(q.href)) { // a página aberta não ouve o simulador, ou só navega na própria origem
      q.cena.classList.add('carregando');
      q.iframe.src = href;
      return;
    }
    q.iframe.contentWindow.postMessage({ simcel: 'ir', passo, href, nativo: quadros.size === 1 }, origem);
  }

  function recarregarUm(q) {
    if (!url) return;
    q.cena.classList.add('carregando');
    // Página servida pelo simulador recarrega onde está; as outras voltam ao endereço carregado.
    if (q.href && !q.fora) q.iframe.contentWindow.postMessage({ simcel: 'recarregar' }, origemDe(q.href));
    else q.iframe.src = q.fora ? q.iframe.src : url;
  }

  function atualizarBotoes() {
    const todos = [...quadros.values()];
    ui.voltar.disabled = !todos.some((q) => podeIr(q, -1));
    ui.avancar.disabled = !todos.some((q) => podeIr(q, 1));
    for (const q of todos) {
      for (const b of q.corpo.querySelectorAll('[data-acao]')) {
        const acao = b.dataset.acao;
        b.disabled = acao === 'recarregar' ? !url : !podeIr(q, acao === 'voltar' ? -1 : 1);
      }
    }
  }

  // Só refaz as barras quando o browser muda; o quadro da página nunca é recriado.
  function desenharBrowser(q, so, b) {
    const chave = `${so}-${b.id}-${SimTextos.idioma()}`;
    if (q.desenhado === chave) return;
    q.desenhado = chave;
    q.topo.innerHTML = b.htmlTopo;
    q.pe.innerHTML = b.htmlPe;
    const nomes = { voltar: t('Back'), avancar: t('Forward'), recarregar: t('Reload') };
    for (const n of q.corpo.querySelectorAll('[data-acao]')) {
      const acao = n.dataset.acao;
      n.title = nomes[acao];
      n.setAttribute('aria-label', nomes[acao]);
      n.addEventListener('click', () => (acao === 'recarregar' ? recarregarUm(q) : ir(q, acao === 'voltar' ? -1 : 1)));
    }
    escreverEndereco(q, q.endereco || '');
  }

  function carregarEm(q) {
    escreverEndereco(q, exibida);
    q.href = '';
    q.indo = null;
    q.vazio.hidden = Boolean(url);
    if (!url) {
      q.cena.classList.remove('carregando');
      q.iframe.src = 'about:blank';
      return;
    }
    q.cena.classList.add('carregando');
    q.iframe.src = url;
  }

  function recarregar() {
    for (const q of quadros.values()) recarregarUm(q);
  }

  function desenhar(q, a, m, s, removivel) {
    const c = q.corpo;
    const semMoldura = est.moldura === 'nenhuma';
    const { b, barra, topo, pe } = navegador(a);
    c.className = `corpo tipo-${a.tipo} moldura-${est.moldura}${est.girado ? ' girado' : ''}${barra ? ' com-barra' : ''}` +
      ` so-${a.so} nb-${b.id} tema-${est.temaBrowser}${topo ? ' com-topo' : ''}${pe ? ' com-pe' : ''}`;
    c.style.setProperty('--barra', barra + 'px');
    c.style.setProperty('--topo', topo + 'px');
    c.style.setProperty('--pe', pe + 'px');
    c.style.setProperty('--pe-util', (a.tipo === 'botao' ? pe : b.pe) + 'px');
    desenharBrowser(q, a.so, b);
    c.style.width = m.W + 'px';
    c.style.height = m.H + 'px';
    c.style.transform = `scale(${s})`;
    c.style.setProperty('--pt', m.t + 'px');
    c.style.setProperty('--pr', m.r + 'px');
    c.style.setProperty('--pb', m.b + 'px');
    c.style.setProperty('--pl', m.l + 'px');
    c.style.setProperty('--raio-tela', (semMoldura ? 0 : m.g.raioTela) + 'px');
    c.style.setProperty('--raio-corpo', (semMoldura ? 0 : m.g.raioCorpo) + 'px');
    c.style.setProperty('--fio', Math.max(1, 1.5 / s).toFixed(2) + 'px');
    q.tela.style.width = m.w + 'px';
    q.tela.style.height = m.h + 'px';
    q.caixa.style.width = Math.ceil(m.W * s) + 'px';
    q.caixa.style.height = Math.ceil(m.H * s) + 'px';
    q.cena.style.width = q.caixa.style.width; // legenda comprida não empurra a fila
    q.iframe.title = t('Page on {0}', t(a.nome));

    const nome = el('strong');
    nome.textContent = t(a.nome);
    const dim = el('span');
    dim.textContent = `${m.w} × ${m.h}`;
    q.legenda.replaceChildren(nome, dim);
    const dica = [a.tambem && t('Same size: {0}', t(a.tambem)), a.nota && t('Note: {0}', t(a.nota))].filter(Boolean).join('\n');
    if (dica) q.legenda.title = dica;
    else q.legenda.removeAttribute('title');
    if (removivel && est.comparar.length > 1) {
      const x = el('button', 'x');
      x.type = 'button';
      x.textContent = '×';
      x.title = t('Remove {0} from the comparison', t(a.nome));
      x.setAttribute('aria-label', x.title);
      x.addEventListener('click', () => {
        est.comparar = est.comparar.filter((id) => id !== a.id);
        guardar();
        render();
      });
      q.legenda.append(x);
    }
  }

  function render() {
    if (!est) return;
    const comparar = est.modo === 'comparar';
    const itens = comparar
      ? est.comparar.map((id) => ({ chave: id, a: porId(id) })).filter((i) => i.a)
      : [{ chave: 'unico', a: porId(est.aparelho) || aparelhos[0] }];

    for (const [chave, q] of quadros) {
      if (!itens.some((i) => i.chave === chave)) {
        q.cena.remove();
        quadros.delete(chave);
      }
    }
    // Quadro novo entra sempre no fim: mover um iframe de lugar no DOM recarrega a página.
    for (const i of itens) {
      if (!quadros.has(i.chave)) {
        const q = criarQuadro();
        quadros.set(i.chave, q);
        ui.palco.append(q.cena);
      }
    }

    const ms = itens.map((i) => medidas(i.a));
    escalaAtual = escala(ms);
    itens.forEach((i, n) => desenhar(quadros.get(i.chave), i.a, ms[n], escalaAtual, comparar));
    sincronizarBarra();
    atualizarBotoes();
    atualizarInfo();
  }

  // ---------- barra de cima ----------

  function sincronizarBarra() {
    const comparar = est.modo === 'comparar';
    ui.modoUm.setAttribute('aria-pressed', String(!comparar));
    ui.modoComparar.setAttribute('aria-pressed', String(comparar));
    ui.zoom.value = est.zoom;
    ui.moldura.value = est.moldura;
    ui.girar.setAttribute('aria-pressed', String(est.girado));
    const favorito = est.favoritos.includes(est.aparelho);
    ui.fav.hidden = comparar;
    ui.fav.setAttribute('aria-pressed', String(favorito));
    ui.fav.title = favorito ? t('Remove from favorites') : t('Add this device to favorites');
    sincronizarAjustes();
    preencherAparelhos();
    preencherFavoritos();
  }

  function traduzir() {
    SimTextos.definir(SimTextos.resolver(est.idioma, idiomaSistema));
    document.documentElement.lang = SimTextos.idioma();
    for (const n of document.querySelectorAll('[data-t]')) n.textContent = t(n.dataset.t);
    for (const n of document.querySelectorAll('[data-t-title]')) n.title = t(n.dataset.tTitle);
    for (const n of document.querySelectorAll('[data-t-aria]')) n.setAttribute('aria-label', t(n.dataset.tAria));
    for (const q of quadros.values()) escreverVazio(q);
    montarOpcoes();
  }

  function montarOpcoes() {
    for (const [so, campo] of [['ios', 'browserIos'], ['android', 'browserAndroid']]) {
      $(campo).replaceChildren(...SimBrowsers.BROWSERS[so].map((b) => {
        const rotulo = el('label', 'opcao');
        const n = el('input');
        n.type = 'radio';
        n.name = campo;
        n.value = b.id;
        n.addEventListener('change', () => {
          est[campo] = b.id;
          guardar();
          render();
        });
        rotulo.append(n, t(b.nome));
        return rotulo;
      }));
    }
  }

  function sincronizarAjustes() {
    ui.simular.checked = est.simularBrowser;
    ui.tema.value = est.temaBrowser;
    ui.idioma.value = est.idioma;
    ui.notaSafari.hidden = est.browserIos !== 'safari';
    for (const campo of ['browserIos', 'browserAndroid']) {
      $(campo).disabled = !est.simularBrowser;
      for (const n of $(campo).querySelectorAll('input')) n.checked = n.value === est[campo];
    }
    ui.tema.disabled = !est.simularBrowser;
  }

  function preencherAparelhos() {
    const comparar = est.modo === 'comparar';
    const s = ui.aparelho;
    s.replaceChildren();
    if (comparar) s.append(new Option(t('＋ Add device…'), ''));
    let grupo = null;
    let og = null;
    for (const a of aparelhos) {
      if (a.grupo !== grupo) {
        og = el('optgroup');
        og.label = t(a.grupo);
        s.append(og);
        grupo = a.grupo;
      }
      const o = new Option(`${t(a.nome)}  ·  ${a.w}×${a.h}`, a.id);
      if (a.tambem) o.title = t('Same size: {0}', t(a.tambem));
      if (comparar && est.comparar.includes(a.id)) o.disabled = true;
      og.append(o);
    }
    s.value = comparar ? '' : est.aparelho;
    s.title = comparar ? t('Add a device to the comparison') : t('Device');
  }

  function preencherFavoritos() {
    const f = ui.favoritos;
    f.replaceChildren();
    const lista = est.favoritos.filter(porId);
    if (!lista.length) {
      f.textContent = t('Tip: click the star to save up to 5 favorite devices and switch with Ctrl+Alt+1 to 5.');
      return;
    }
    const comparar = est.modo === 'comparar';
    lista.forEach((id, i) => {
      const a = porId(id);
      const b = el('button', 'chip');
      b.type = 'button';
      const n = el('b');
      n.textContent = String(i + 1);
      b.append(n, document.createTextNode(t(a.nome)));
      const ativo = comparar ? est.comparar.includes(id) : id === est.aparelho;
      if (ativo) b.classList.add('ativo');
      b.title = comparar
        ? (ativo ? t('Remove from the comparison') : t('Add to the comparison'))
        : `${a.w} × ${a.h} · Ctrl+Alt+${i + 1}`;
      b.addEventListener('click', () => {
        if (!comparar) return irFavorito(i);
        if (ativo && est.comparar.length > 1) est.comparar = est.comparar.filter((x) => x !== id);
        else if (!ativo) est.comparar.push(id);
        guardar();
        render();
      });
      f.append(b);
    });
  }

  function irFavorito(i) {
    const id = est.favoritos.filter(porId)[i];
    if (!id) return avisar(t('There is no favorite {0}. Click the star next to the device to save one.', i + 1));
    est.modo = 'um';
    est.aparelho = id;
    guardar();
    render();
  }

  function atualizarInfo() {
    if (Date.now() < avisoAte) return;
    ui.info.classList.remove('aviso');
    const pct = Math.round(escalaAtual * 100);
    let partes;
    if (est.modo === 'comparar') {
      partes = [t('{0} devices side by side', quadros.size), t('zoom {0}%', pct)];
    } else {
      const a = porId(est.aparelho) || aparelhos[0];
      const w = est.girado ? a.h : a.w;
      const h = est.girado ? a.w : a.h;
      const { b, barra, topo, pe } = navegador(a);
      partes = [t(a.nome), `${w} × ${h} px`, `DPR ${a.dpr}`, t('zoom {0}%', pct)];
      if (barra || topo || pe) partes.push(t('the page sees {0} × {1}', w, h - barra - topo - pe));
      if (b.flutua) partes.push(t('{0} floats over the page', b.nome));
      else if (topo || pe) partes.push(t(b.aprox ? '{0} bars (approximate height)' : '{0} bars', t(b.nome)));
      if (barra && a.barraAprox) partes.push(t('approximate status bar'));
      if (a.tambem) partes.push(t('same size: {0}', t(a.tambem)));
      if (a.nota) partes.push(t('note: {0}', t(a.nota)));
    }
    if (fonteLocal) partes.push(t('serving the folder {0}', fonteLocal));
    if (mapa) partes.push(t('through the simulator proxy'));
    const texto = partes.join(' · ');
    ui.info.textContent = texto;
    ui.info.title = texto;
  }

  function avisar(texto) {
    avisoAte = Date.now() + 5000;
    ui.info.textContent = texto;
    ui.info.title = texto;
    ui.info.classList.add('aviso');
    setTimeout(atualizarInfo, 5100);
  }

  // ---------- eventos da barra ----------

  ui.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = ui.url.value.trim();
    if (texto) vscode.postMessage({ tipo: 'navegar', url: texto });
    ui.url.blur(); // com o cursor na barra ela não acompanha a página (ex.: redirecionou para o login)
  });
  ui.url.addEventListener('focus', () => ui.url.select());
  ui.recarregar.addEventListener('click', recarregar);
  ui.voltar.addEventListener('click', () => { for (const q of quadros.values()) ir(q, -1); });
  ui.avancar.addEventListener('click', () => { for (const q of quadros.values()) ir(q, 1); });

  const aoMudar = (campo, valor) => () => {
    est[campo] = valor();
    guardar();
    render();
  };
  ui.simular.addEventListener('change', aoMudar('simularBrowser', () => ui.simular.checked));
  ui.tema.addEventListener('change', aoMudar('temaBrowser', () => ui.tema.value));
  ui.idioma.addEventListener('change', () => {
    est.idioma = ui.idioma.value;
    guardar();
    traduzir();
    render();
  });
  // Painel estreito: a gaveta anda para a esquerda até caber.
  ui.ajustes.addEventListener('toggle', () => {
    const gaveta = ui.ajustes.lastElementChild;
    const sobra = document.documentElement.clientWidth - 10 - gaveta.offsetWidth - ui.ajustes.getBoundingClientRect().left;
    gaveta.style.setProperty('--recuo', Math.min(0, sobra) + 'px');
  });
  // Fecha com Esc, clique fora ou clique na página (que tira o foco desta janela).
  const fecharAjustes = () => { ui.ajustes.open = false; };
  document.addEventListener('click', (e) => { if (!ui.ajustes.contains(e.target)) fecharAjustes(); });
  window.addEventListener('blur', fecharAjustes);
  ui.ajustes.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    fecharAjustes();
    ui.ajustes.querySelector('summary').focus();
  });
  ui.arquivo.addEventListener('click', () => vscode.postMessage({ tipo: 'escolherArquivo' }));
  ui.externo.addEventListener('click', () => {
    const alvo = ui.url.value.trim() || exibida;
    if (alvo) vscode.postMessage({ tipo: 'externo', url: alvo });
  });
  ui.devtools.addEventListener('click', () => vscode.postMessage({ tipo: 'devtools' }));

  ui.aparelho.addEventListener('change', () => {
    const id = ui.aparelho.value;
    if (!id) return;
    if (est.modo === 'comparar') {
      if (!est.comparar.includes(id)) est.comparar.push(id);
    } else {
      est.aparelho = id;
    }
    guardar();
    render();
  });
  ui.fav.addEventListener('click', () => {
    const id = est.aparelho;
    if (est.favoritos.includes(id)) {
      est.favoritos = est.favoritos.filter((x) => x !== id);
    } else if (est.favoritos.filter(porId).length >= MAX_FAVORITOS) {
      return avisar(t('You already have 5 favorites. Remove one (click its chip, then the star) to save another.'));
    } else {
      est.favoritos = est.favoritos.filter(porId).concat(id);
    }
    guardar();
    render();
  });
  ui.girar.addEventListener('click', girar);
  ui.zoom.addEventListener('change', () => {
    est.zoom = ui.zoom.value;
    guardar();
    render();
  });
  ui.moldura.addEventListener('change', () => {
    est.moldura = ui.moldura.value;
    guardar();
    render();
  });
  ui.modoUm.addEventListener('click', () => trocarModo('um'));
  ui.modoComparar.addEventListener('click', () => trocarModo('comparar'));

  function girar() {
    est.girado = !est.girado;
    guardar();
    render();
  }

  function trocarModo(modo) {
    if (est.modo === modo) return;
    est.modo = modo;
    if (modo === 'comparar' && !est.comparar.filter(porId).length) est.comparar = PADRAO_COMPARAR.filter(porId);
    guardar();
    render();
  }

  // Encaixar acompanha o tamanho do painel.
  let quadroPedido = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(quadroPedido);
    quadroPedido = requestAnimationFrame(render);
  }).observe(ui.palco);

  // ---------- mensagens ----------

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;

    // Mensagem de uma página dentro do aparelho (ou de um quadro dentro dela): só vale o aviso
    // de endereço. A extensão fala pela janela de cima (o VS Code), nunca por um desses quadros.
    const deQuadro = [...quadros.values()].some((q) => q.iframe.contentWindow === e.source);
    if (deQuadro || (/^(https?:|null$)/.test(e.origin) && e.source !== window.parent)) {
      if (d.simcel === 'cor' && typeof d.cor === 'string' && /^rgba?\([\d.,\s%/]+\)$/.test(d.cor)) {
        for (const q of quadros.values()) if (q.iframe.contentWindow === e.source) pintarBarra(q, d.cor);
        return;
      }
      if (d.simcel !== 'local' || !/^https?:/.test(d.href) || origemDe(d.href) !== e.origin) return; // a página só fala por si
      const href = mapa && d.href.startsWith(mapa.de) ? mapa.para + d.href.slice(mapa.de.length) : d.href;
      let primeiro = true;
      for (const q of quadros.values()) {
        if (q.iframe.contentWindow === e.source) {
          q.href = d.href;
          if (d.carga) q.chegou = true;
          anotar(q, d.href, d.ev);
          escreverEndereco(q, href);
          if (primeiro && document.activeElement !== ui.url) {
            ui.url.value = href;
            exibida = href;
          }
        }
        primeiro = false;
      }
      atualizarBotoes();
      return;
    }

    switch (d.tipo) {
      case 'init':
        aparelhos = Array.isArray(d.aparelhos) ? d.aparelhos : [];
        est = iniciarEstado(d.estado || {});
        idiomaSistema = d.idiomaSistema || 'en';
        traduzir();
        render();
        break;
      case 'aparelhos':
        aparelhos = Array.isArray(d.aparelhos) ? d.aparelhos : aparelhos;
        if (!est) break;
        est = iniciarEstado(est);
        render();
        break;
      case 'carregar':
        if (origemDe(url) !== origemDe(d.url)) { // outro site: o endereço do anterior já não responde
          for (const q of quadros.values()) {
            q.pilha = [];
            q.i = -1;
          }
        }
        url = d.url || '';
        exibida = d.exibir || url;
        fonteLocal = d.local ? d.raiz || null : null;
        mapa = d.mapa && typeof d.mapa.de === 'string' && typeof d.mapa.para === 'string' ? d.mapa : null;
        ui.url.value = exibida || d.sugestao || '';
        for (const q of quadros.values()) carregarEm(q);
        atualizarBotoes();
        atualizarInfo();
        break;
      case 'recarregar':
        recarregar();
        break;
      case 'girar':
        if (est) girar();
        break;
      case 'favorito':
        if (est) irFavorito(Number(d.indice) || 0);
        break;
      case 'aparelho':
        if (est && porId(d.id)) {
          est.modo = 'um';
          est.aparelho = d.id;
          guardar();
          render();
        }
        break;
    }
  });

  function iniciarEstado(e) {
    const s = {
      aparelho: 'iphone-15',
      girado: false,
      zoom: 'encaixar',
      moldura: 'escura',
      modo: 'um',
      favoritos: [],
      comparar: [],
      simularBrowser: true,
      browserIos: 'safari',
      browserAndroid: 'chrome',
      temaBrowser: 'escuro',
      idioma: 'auto',
    };
    for (const k of Object.keys(s)) if (k in e) s[k] = e[k];
    if (!porId(s.aparelho)) s.aparelho = (porId('iphone-15') || aparelhos[0]).id;
    if (!['encaixar', '50', '75', '100', '125', '150'].includes(String(s.zoom))) s.zoom = 'encaixar';
    s.zoom = String(s.zoom);
    if (!['escura', 'prata', 'nenhuma'].includes(s.moldura)) s.moldura = 'escura';
    if (s.modo !== 'comparar') s.modo = 'um';
    s.girado = Boolean(s.girado);
    s.simularBrowser = Boolean(s.simularBrowser);
    s.browserIos = SimBrowsers.achar('ios', s.browserIos).id;
    s.browserAndroid = SimBrowsers.achar('android', s.browserAndroid).id;
    if (s.temaBrowser !== 'claro') s.temaBrowser = 'escuro';
    if (!['en', 'pt-BR'].includes(s.idioma)) s.idioma = 'auto';
    s.favoritos = (Array.isArray(s.favoritos) ? s.favoritos : []).filter(porId).slice(0, MAX_FAVORITOS);
    s.comparar = (Array.isArray(s.comparar) ? s.comparar : []).filter(porId);
    if (!s.comparar.length) s.comparar = PADRAO_COMPARAR.filter(porId);
    return s;
  }

  vscode.postMessage({ tipo: 'pronto' });
})();
