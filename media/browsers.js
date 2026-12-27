(function (raiz, criar) {
  if (typeof module === 'object' && module.exports) module.exports = criar();
  else raiz.SimBrowsers = criar();
})(this, function () {
  'use strict';

  // Barras dos browsers, desenhadas do zero (sem logotipo de ninguém). Medidas em px CSS.
  // topo: altura da barra de cima, fora a barra de status. pe: altura da de baixo, fora a área de gesto.
  // peSemGesto: aparelho com botão Home. flutua: fica por cima da página, em vez de encolher a página.
  // aprox: altura lida em imagem, não em código-fonte nem no aparelho (aparece como aviso no painel).

  const GESTO = { ios: 34, android: 24 }; // iPhone: safe-area; Android: navigation_bar_height do AOSP (gesto)

  const T = {
    voltar: '<path d="M15 5l-7 7 7 7"/>',
    avancar: '<path d="M9 5l7 7-7 7"/>',
    voltarSeta: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
    avancarSeta: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    recarregar: '<path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/>',
    casa: '<path d="M4 11l8-7 8 7M6 9.5V20h4.5v-6h3v6H18V9.5"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    pontosV: '<path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke-width="3.4"/>',
    pontosH: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3.6"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    abas: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M10.6 10l1.8-1.2V15.4"/>',
    abasDuplas: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 5.5A3 3 0 0 0 13 4H7a3 3 0 0 0-3 3v6a3 3 0 0 0 1.5 2.6"/>',
    enviar: '<path d="M12 15V3.5M8 7l4-4 4 4M8 10.5H6V21h12V10.5h-2"/>',
    ajustes: '<path d="M4 8h7M17 8h3M4 16h3M13 16h7"/><circle cx="14" cy="8" r="2.6"/><circle cx="10" cy="16" r="2.6"/>',
    cadeado: '<rect x="5.5" y="10.5" width="13" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
    escudo: '<path d="M12 3l7.5 2.6V11c0 5-3.2 8.4-7.5 10-4.3-1.6-7.5-5-7.5-10V5.6z"/>',
    perfil: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9.5" r="3.2"/><path d="M5.8 19c1-3 3.3-4.3 6.2-4.3s5.2 1.300 6.200 4.300"/>',
    estrela: '<path d="M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1.100 5.900L12 16.800l-5.300 2.900 1.100-5.900-4.300-4.100 5.900-.800z"/>',
    favoritos: '<path d="M10 4l2.200 4.700 5 .600-3.700 3.400.900 5L10 15.200l-4.400 2.500.900-5L2.800 9.300l5-.600zM17 15h5M17 19h5"/>',
    brilho: '<path d="M10 5l1.700 5.300L17 12l-5.300 1.700L10 19l-1.700-5.300L3 12l5.300-1.700zM18.500 3.500v5M16 6h5"/>',
    assistente: '<rect x="3.500" y="7" width="10" height="13" rx="3.500" transform="skewX(-10) translate(3 0)"/><rect x="9" y="4" width="10" height="13" rx="3.500" transform="skewX(-10) translate(3 0)"/>',
    pagina: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    leitor: '<rect x="5.500" y="3.500" width="13" height="17" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    lupa: '<circle cx="10" cy="11" r="6.500"/><path d="M15 16l5 5M19 3v5M16.500 5.500h5"/>',
    subir: '<path d="M6 15l6-6 6 6"/>',
    ponto: '<circle cx="12" cy="12" r="6" fill="currentColor"/>',
  };

  const svg = (nome) => `<svg viewBox="0 0 24 24" aria-hidden="true">${T[nome]}</svg>`;
  const enfeite = (nome, classe) => `<span class="nb-i${classe ? ' ' + classe : ''}" aria-hidden="true">${svg(nome)}</span>`;
  // Só estes três funcionam; o resto é desenho.
  const botao = (acao, nome) => `<button type="button" class="nb-i" data-acao="${acao}">${svg(nome || acao)}</button>`;
  const texto = (qual) => `<span class="nb-texto"><span data-endereco="${qual}" dir="ltr"></span></span>`;
  const pilula = (antes, qual, depois) => `<span class="nb-pilula">${antes || ''}${texto(qual)}${depois || ''}</span>`;

  const F = {
    chromium: 'https://chromium.googlesource.com/chromium/src/+/refs/heads/main/components/browser_ui/styles/android/java/res/values/dimens.xml',
    fenix: 'https://github.com/mozilla-firefox/firefox/blob/main/mobile/android/fenix/app/src/main/res/values/dimens.xml',
    firefoxIos: 'https://github.com/mozilla-mobile/firefox-ios/blob/main/firefox-ios/Client/Frontend/Browser/Toolbars/NavigationToolbarContainer.swift',
    samsung: 'https://play.google.com/store/apps/details?id=com.sec.android.app.sbrowser',
    edgeIos: 'https://apps.apple.com/us/app/microsoft-edge-ai-browser/id1288723196',
  };

  const chromeAndroid = enfeite('casa') + pilula(enfeite('ajustes'), 'url') + enfeite('mais') + enfeite('abas') + enfeite('pontosV');
  const LIMPO = { id: 'limpo', nome: 'Clean screen (no browser)', topo: 0, pe: 0, htmlTopo: '', htmlPe: '' };

  const BROWSERS = {
    ios: [
      {
        // Medida em print de iPhone 15 Pro Max real (23/12/2026).
        id: 'safari', nome: 'Safari', topo: 0, pe: 0, flutua: true, htmlTopo: '',
        htmlPe: `<b class="sf-c">${botao('voltar')}${botao('avancar')}</b><b class="sf-p">${enfeite('pagina')}${texto('dominio')}${botao('recarregar')}</b><b class="sf-c">${enfeite('abasDuplas')}</b>`,
      },
      {
        // Medida em print de iPhone de 430 px (26/12/2026): página de 113 a 863 px.
        id: 'chrome', nome: 'Chrome', topo: 54, pe: 35, peSemGesto: 44,
        htmlTopo: enfeite('enviar') + pilula('', 'dominio') + enfeite('pontosH'),
        htmlPe: botao('voltar', 'voltarSeta') + botao('avancar', 'avancarSeta') + enfeite('mais', 'nb-redondo') + enfeite('abas') + enfeite('lupa'),
      },
      {
        // Barra de botões: 48 (código). Barra de endereço: 56 (TopToolbarHeight), embaixo como na App Store.
        id: 'firefox', nome: 'Firefox', topo: 0, pe: 104, fonte: F.firefoxIos, aprox: true, htmlTopo: '',
        htmlPe: `<div class="nb-linha">${pilula(enfeite('enviar') + enfeite('escudo', 'nb-mini'), 'dominio', enfeite('leitor') + botao('recarregar'))}</div>` +
          `<div class="nb-linha">${botao('voltar')}${botao('avancar')}${enfeite('mais')}${enfeite('menu')}${enfeite('abas')}</div>`,
      },
      {
        id: 'edge', nome: 'Edge', topo: 0, pe: 103, fonte: F.edgeIos, aprox: true, htmlTopo: '',
        htmlPe: `<div class="nb-linha">${pilula(enfeite('assistente'), 'dominio', botao('recarregar'))}</div>` +
          `<div class="nb-linha">${botao('voltar')}${botao('avancar')}${enfeite('mais')}${enfeite('abas')}${enfeite('menu')}</div>`,
      },
      LIMPO,
    ],
    android: [
      { id: 'chrome', nome: 'Chrome', topo: 56, pe: 0, fonte: F.chromium, htmlTopo: chromeAndroid, htmlPe: '' },
      {
        // Faixa de baixo só aparece quando a aba está num grupo: tab_group_ui_height = 48.
        id: 'chrome-grupo', nome: 'Chrome (tab group)', topo: 56, pe: 48, fonte: F.chromium, htmlTopo: chromeAndroid,
        htmlPe: enfeite('subir') + enfeite('ponto', 'nb-atual') + enfeite('ponto') + enfeite('ponto') + '<span class="nb-vao"></span>' + enfeite('mais'),
      },
      {
        id: 'edge', nome: 'Edge', topo: 48, pe: 48, aprox: true,
        htmlTopo: enfeite('perfil') + pilula(enfeite('cadeado'), 'url') + botao('recarregar'),
        htmlPe: botao('voltar', 'voltarSeta') + botao('avancar', 'avancarSeta') + enfeite('assistente') + enfeite('abas') + enfeite('menu'),
      },
      {
        id: 'firefox', nome: 'Firefox', topo: 64, pe: 0, fonte: F.fenix,
        htmlTopo: enfeite('casa') + pilula(enfeite('cadeado'), 'url') + enfeite('abas') + enfeite('pontosV'), htmlPe: '',
      },
      {
        // Lida nas imagens oficiais da Play Store (360 dp de largura).
        id: 'samsung', nome: 'Samsung Internet', topo: 48, pe: 48, fonte: F.samsung, aprox: true,
        htmlTopo: pilula(enfeite('estrela') + enfeite('cadeado', 'nb-mini'), 'dominio', botao('recarregar')),
        htmlPe: botao('voltar') + botao('avancar') + enfeite('casa') + enfeite('brilho') + enfeite('favoritos') + enfeite('abas') + enfeite('pontosV'),
      },
      LIMPO,
    ],
  };

  const achar = (so, id) => (BROWSERS[so] ? BROWSERS[so].find((b) => b.id === id) || BROWSERS[so][0] : LIMPO);

  // Alturas que saem da página: [cima, baixo], sem a barra de status.
  function alturas(b, so, comBotaoHome) {
    if (!b.topo && !b.pe) return [0, 0];
    if (so === 'ios' && comBotaoHome) return [b.topo, b.peSemGesto || b.pe];
    return [b.topo, b.pe + GESTO[so]];
  }

  return { BROWSERS, LIMPO, achar, alturas };
});
