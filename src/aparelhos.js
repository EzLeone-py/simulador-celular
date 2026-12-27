'use strict';

// Tamanho de tela em pixels CSS (o que o site enxerga), sempre em pé, na configuração de fábrica.
// tipo = desenho da moldura: ilha (Dynamic Island), entalhe (notch do iPhone), gota (entalhe pequeno
// dos Galaxy A e Redmi), botao (botão Home), furo (câmera no furo), reto (sem recorte), tablet.
// "nota" aparece no rodapé quando a medida foi deduzida de um irmão com o mesmo painel.
// Toda medida tem fonte (conferida em 22/09/2026). Número sem fonte não entra.

const F = {
  // Chromium, lista oficial de aparelhos do DevTools (atualizada em 15/06/2026)
  devtools: 'https://github.com/ChromeDevTools/devtools-frontend/blob/main/front_end/models/emulation/EmulatedDevices.ts',
  // ios-resolution.com (atualizado em 18/09/2026)
  ios: 'https://www.ios-resolution.com/',
  // DeviceAtlas, medição real em 20,4 milhões de acessos (18/05/2026)
  atlas: 'https://deviceatlas.com/blog/viewport-resolution-diagonal-screen-size-and-dpi-most-popular-smartphones',
  apple18: 'https://www.apple.com/iphone-18-pro/specs/',
  apple17: 'https://www.apple.com/iphone-17/specs/',
  apple17e: 'https://www.apple.com/iphone-17e/specs/',
  appleAir: 'https://www.apple.com/iphone-air/specs/',
  s26: 'https://www.gsmarena.com/samsung_galaxy_s26_5g-14456.php',
  s26u: 'https://www.gsmarena.com/samsung_galaxy_s26_ultra_5g-14320.php',
  s25: 'https://www.gsmarena.com/samsung_galaxy_s25-13610.php',
  a17: 'https://www.gsmarena.com/samsung_galaxy_a17_5g-14041.php',
  a16: 'https://www.gsmarena.com/samsung_galaxy_a16-13383.php',
  a15: 'https://www.gsmarena.com/samsung_galaxy_a15-12637.php',
  a56: 'https://www.gsmarena.com/samsung_galaxy_a56-13603.php',
  a07: 'https://www.gsmarena.com/samsung_galaxy_a07_5g-14409.php',
  a06: 'https://www.gsmarena.com/samsung_galaxy_a06-13265.php',
  motoPlay: 'https://www.gsmarena.com/motorola_moto_g_play_5g_%282026%29-14139.php',
  motoG05: 'https://www.gsmarena.com/motorola_moto_g05-13573.php',
  redmiA5: 'https://www.gsmarena.com/xiaomi_redmi_a5_4g-13737.php',
  note14: 'https://www.gsmarena.com/xiaomi_redmi_note_14_4g_%28global%29-13616.php',
};

const NOTA_LINHA_A = 'derived size: DeviceAtlas measured 384 px on Galaxy A phones with a 1080 px panel (A54)';

const APARELHOS = [
  { id: 'iphone-18-pro-max', grupo: 'iPhone 18', nome: 'iPhone 18 Pro Max', w: 440, h: 956, dpr: 3, tipo: 'ilha', fonte: F.apple18 },
  { id: 'iphone-18-pro', grupo: 'iPhone 18', nome: 'iPhone 18 Pro', w: 402, h: 874, dpr: 3, tipo: 'ilha', fonte: F.apple18 },

  { id: 'iphone-17-pro-max', grupo: 'iPhone 17', nome: 'iPhone 17 Pro Max', w: 440, h: 956, dpr: 3, tipo: 'ilha', fonte: F.ios },
  { id: 'iphone-17-pro', grupo: 'iPhone 17', nome: 'iPhone 17 Pro', w: 402, h: 874, dpr: 3, tipo: 'ilha', fonte: F.ios },
  { id: 'iphone-air', grupo: 'iPhone 17', nome: 'iPhone Air', w: 420, h: 912, dpr: 3, tipo: 'ilha', fonte: F.appleAir },
  { id: 'iphone-17', grupo: 'iPhone 17', nome: 'iPhone 17', w: 402, h: 874, dpr: 3, tipo: 'ilha', fonte: F.apple17 },
  { id: 'iphone-17e', grupo: 'iPhone 17', nome: 'iPhone 17e', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.apple17e },

  { id: 'iphone-16-pro-max', grupo: 'iPhone 16', nome: 'iPhone 16 Pro Max', w: 440, h: 956, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-16-pro', grupo: 'iPhone 16', nome: 'iPhone 16 Pro', w: 402, h: 874, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-16-plus', grupo: 'iPhone 16', nome: 'iPhone 16 Plus', w: 430, h: 932, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-16', grupo: 'iPhone 16', nome: 'iPhone 16', w: 393, h: 852, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-16e', grupo: 'iPhone 16', nome: 'iPhone 16e', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.devtools },

  { id: 'iphone-15-pro-max', grupo: 'iPhone 15', nome: 'iPhone 15 Pro Max', w: 430, h: 932, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-15-pro', grupo: 'iPhone 15', nome: 'iPhone 15 Pro', w: 393, h: 852, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-15-plus', grupo: 'iPhone 15', nome: 'iPhone 15 Plus', w: 430, h: 932, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-15', grupo: 'iPhone 15', nome: 'iPhone 15', w: 393, h: 852, dpr: 3, tipo: 'ilha', fonte: F.devtools },

  { id: 'iphone-14-pro-max', grupo: 'iPhone 14', nome: 'iPhone 14 Pro Max', w: 430, h: 932, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-14-pro', grupo: 'iPhone 14', nome: 'iPhone 14 Pro', w: 393, h: 852, dpr: 3, tipo: 'ilha', fonte: F.devtools },
  { id: 'iphone-14-plus', grupo: 'iPhone 14', nome: 'iPhone 14 Plus', w: 428, h: 926, dpr: 3, tipo: 'entalhe', fonte: F.devtools },
  { id: 'iphone-14', grupo: 'iPhone 14', nome: 'iPhone 14', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.devtools },

  { id: 'iphone-13-pro-max', grupo: 'iPhone 13', nome: 'iPhone 13 Pro Max', w: 428, h: 926, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-13-pro', grupo: 'iPhone 13', nome: 'iPhone 13 Pro', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-13', grupo: 'iPhone 13', nome: 'iPhone 13', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-13-mini', grupo: 'iPhone 13', nome: 'iPhone 13 mini', w: 375, h: 812, dpr: 3, tipo: 'entalhe', fonte: F.atlas },

  { id: 'iphone-12-pro-max', grupo: 'iPhone 12', nome: 'iPhone 12 Pro Max', w: 428, h: 926, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-12-pro', grupo: 'iPhone 12', nome: 'iPhone 12 Pro', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.devtools },
  { id: 'iphone-12', grupo: 'iPhone 12', nome: 'iPhone 12', w: 390, h: 844, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-12-mini', grupo: 'iPhone 12', nome: 'iPhone 12 mini', w: 375, h: 812, dpr: 3, tipo: 'entalhe', fonte: F.atlas },

  { id: 'iphone-11-pro-max', grupo: 'iPhone 11', nome: 'iPhone 11 Pro Max', w: 414, h: 896, dpr: 3, tipo: 'entalhe', fonte: F.ios },
  { id: 'iphone-11-pro', grupo: 'iPhone 11', nome: 'iPhone 11 Pro', w: 375, h: 812, dpr: 3, tipo: 'entalhe', fonte: F.atlas },
  { id: 'iphone-11', grupo: 'iPhone 11', nome: 'iPhone 11', w: 414, h: 896, dpr: 2, tipo: 'entalhe', fonte: F.ios },

  { id: 'iphone-se', grupo: 'iPhone SE', nome: 'iPhone SE', tambem: '2nd and 3rd generation, 6, 7, 8', w: 375, h: 667, dpr: 2, tipo: 'botao', fonte: F.devtools },

  { id: 'galaxy-s26-ultra', grupo: 'Samsung Galaxy S', nome: 'Galaxy S26 Ultra', w: 384, h: 832, dpr: 2.8125, tipo: 'furo', fonte: F.s26u, nota: 'factory setting (FHD+), same as the S25 Ultra measured by DeviceAtlas' },
  { id: 'galaxy-s26', grupo: 'Samsung Galaxy S', nome: 'Galaxy S26', w: 360, h: 780, dpr: 3, tipo: 'furo', fonte: F.s26, nota: '1080×2340 panel like the S24, measured by DeviceAtlas' },
  { id: 'galaxy-s25-ultra', grupo: 'Samsung Galaxy S', nome: 'Galaxy S25 Ultra', w: 384, h: 832, dpr: 2.8125, tipo: 'furo', fonte: F.atlas },
  { id: 'galaxy-s25', grupo: 'Samsung Galaxy S', nome: 'Galaxy S25', w: 360, h: 780, dpr: 3, tipo: 'furo', fonte: F.s25, nota: 'same panel as the S24, measured by DeviceAtlas' },
  { id: 'galaxy-s24-ultra', grupo: 'Samsung Galaxy S', nome: 'Galaxy S24 Ultra', w: 384, h: 832, dpr: 2.8125, tipo: 'furo', fonte: F.atlas },
  { id: 'galaxy-s24', grupo: 'Samsung Galaxy S', nome: 'Galaxy S24', w: 360, h: 780, dpr: 3, tipo: 'furo', fonte: F.atlas },

  { id: 'galaxy-a56', grupo: 'Samsung Galaxy A', nome: 'Galaxy A56', tambem: 'A36', w: 384, h: 832, dpr: 2.8125, tipo: 'furo', fonte: F.a56, nota: NOTA_LINHA_A },
  { id: 'galaxy-a17', grupo: 'Samsung Galaxy A', nome: 'Galaxy A17', tambem: '4G and 5G', w: 384, h: 832, dpr: 2.8125, tipo: 'gota', fonte: F.a17, nota: NOTA_LINHA_A },
  { id: 'galaxy-a16', grupo: 'Samsung Galaxy A', nome: 'Galaxy A16', tambem: '4G and 5G', w: 384, h: 832, dpr: 2.8125, tipo: 'gota', fonte: F.a16, nota: NOTA_LINHA_A },
  { id: 'galaxy-a15', grupo: 'Samsung Galaxy A', nome: 'Galaxy A15', w: 384, h: 832, dpr: 2.8125, tipo: 'gota', fonte: F.a15, nota: NOTA_LINHA_A },
  { id: 'galaxy-a07', grupo: 'Samsung Galaxy A', nome: 'Galaxy A07', tambem: '4G and 5G', w: 385, h: 854, dpr: 1.875, tipo: 'gota', fonte: F.a07, nota: 'size of the Galaxy A12 (same 720×1600 panel), measured by DeviceAtlas' },
  { id: 'galaxy-a06', grupo: 'Samsung Galaxy A', nome: 'Galaxy A06', w: 385, h: 854, dpr: 1.875, tipo: 'gota', fonte: F.a06, nota: 'size of the Galaxy A12 (same 720×1600 panel), measured by DeviceAtlas' },

  { id: 'galaxy-z-fold7', grupo: 'Samsung foldable', nome: 'Galaxy Z Fold7 (closed)', w: 412, h: 960, dpr: 2.625, tipo: 'furo', fonte: F.atlas },
  { id: 'galaxy-z-fold7-aberto', grupo: 'Samsung foldable', nome: 'Galaxy Z Fold7 (open)', w: 750, h: 832, dpr: 2.625, tipo: 'furo', fonte: F.atlas },

  { id: 'moto-g-2025', grupo: 'Motorola', nome: 'Moto G (2025)', w: 412, h: 917, dpr: 1.75, tipo: 'furo', fonte: F.atlas },
  { id: 'moto-g-play-2026', grupo: 'Motorola', nome: 'Moto G Play (2026)', tambem: 'Moto G (2026)', w: 412, h: 917, dpr: 1.75, tipo: 'furo', fonte: F.motoPlay, nota: 'same 720×1604 panel as the Moto G (2025), measured by DeviceAtlas' },
  { id: 'moto-g05', grupo: 'Motorola', nome: 'Moto G05', w: 412, h: 917, dpr: 1.75, tipo: 'furo', fonte: F.motoG05, nota: 'same 720×1604 panel as the Moto G (2025), measured by DeviceAtlas' },
  { id: 'moto-g-stylus-2024', grupo: 'Motorola', nome: 'Moto G Stylus 5G (2024)', w: 432, h: 960, dpr: 2.5, tipo: 'furo', fonte: F.atlas },

  { id: 'redmi-note-14', grupo: 'Xiaomi', nome: 'Redmi Note 14 4G', w: 393, h: 873, dpr: 2.75, tipo: 'furo', fonte: F.note14, nota: 'screen inherited from the Redmi Note 13 4G, measured by DeviceAtlas' },
  { id: 'redmi-note-13', grupo: 'Xiaomi', nome: 'Redmi Note 13 4G', w: 393, h: 873, dpr: 2.75, tipo: 'furo', fonte: F.atlas },
  { id: 'redmi-14c', grupo: 'Xiaomi', nome: 'Redmi 14C', w: 360, h: 820, dpr: 2, tipo: 'gota', fonte: F.atlas },
  { id: 'redmi-a5', grupo: 'Xiaomi', nome: 'Redmi A5', w: 360, h: 820, dpr: 2, tipo: 'gota', fonte: F.redmiA5, nota: 'same 720×1640 panel as the Redmi 14C, measured by DeviceAtlas' },

  { id: 'pixel-10', grupo: 'Google Pixel', nome: 'Pixel 10', w: 412, h: 924, dpr: 2.625, tipo: 'furo', fonte: F.devtools },
  { id: 'pixel-9a', grupo: 'Google Pixel', nome: 'Pixel 9a', w: 412, h: 924, dpr: 2.625, tipo: 'furo', fonte: F.atlas },
  { id: 'pixel-7', grupo: 'Google Pixel', nome: 'Pixel 7', tambem: 'Pixel 8', w: 412, h: 915, dpr: 2.625, tipo: 'furo', fonte: F.devtools },

  { id: 'ipad-mini', grupo: 'Tablet', nome: 'iPad mini', tambem: '6th and 7th generation', w: 744, h: 1133, dpr: 2, tipo: 'tablet', fonte: F.ios },
  { id: 'ipad-air', grupo: 'Tablet', nome: 'iPad Air 11"', tambem: 'iPad 10th generation', w: 820, h: 1180, dpr: 2, tipo: 'tablet', fonte: F.ios },
  { id: 'ipad-pro-11-m4', grupo: 'Tablet', nome: 'iPad Pro 11" (M4 and later)', w: 834, h: 1210, dpr: 2, tipo: 'tablet', fonte: F.ios },
  { id: 'ipad-pro-11', grupo: 'Tablet', nome: 'iPad Pro 11" (up to 2022)', w: 834, h: 1194, dpr: 2, tipo: 'tablet', fonte: F.ios },
  { id: 'ipad-pro-13-m4', grupo: 'Tablet', nome: 'iPad Pro 13" (M4 and later)', w: 1032, h: 1376, dpr: 2, tipo: 'tablet', fonte: F.devtools },
  { id: 'ipad-pro-13', grupo: 'Tablet', nome: 'iPad Pro 12.9" (up to 2022)', w: 1024, h: 1366, dpr: 2, tipo: 'tablet', fonte: F.ios },
  { id: 'surface-pro-7', grupo: 'Tablet', nome: 'Surface Pro 7', w: 912, h: 1368, dpr: 2, tipo: 'tablet', fonte: F.devtools },
];

// Barra de status do iPhone em pé (safe-area-inset-top), em pixels CSS: no Safari a página começa abaixo dela.
// useyourloaf.com, lido em 23/12/2026. Sem medida publicada: valor do mesmo tipo de tela, com nota.
const UYL = (n) => `https://useyourloaf.com/blog/iphone-${n}-screen-sizes/`;
const BARRA = {
  'iphone-17-pro-max': [62, UYL(17)], 'iphone-17-pro': [62, UYL(17)], 'iphone-17': [62, UYL(17)], 'iphone-air': [68, UYL(17)],
  'iphone-16-pro-max': [62, UYL(16)], 'iphone-16-pro': [62, UYL(16)], 'iphone-16-plus': [59, UYL(16)], 'iphone-16': [59, UYL(16)],
  'iphone-15-pro-max': [59, UYL(15)], 'iphone-15-pro': [59, UYL(15)], 'iphone-15-plus': [59, UYL(15)], 'iphone-15': [59, UYL(15)],
  'iphone-14-pro-max': [59, UYL(14)], 'iphone-14-pro': [59, UYL(14)], 'iphone-14-plus': [47, UYL(14)], 'iphone-14': [47, UYL(14)],
  'iphone-13-pro-max': [47, UYL(13)], 'iphone-13-pro': [47, UYL(13)], 'iphone-13': [47, UYL(13)], 'iphone-13-mini': [50, UYL(13)],
  'iphone-12': [47, UYL(12)], 'iphone-12-mini': [50, UYL(12)],
};
// Android: 24 é o padrão do AOSP (status_bar_height_portrait); com câmera na tela o fabricante aumenta, e 36 é aproximado.
const BARRA_DO_TIPO = { ilha: 62, entalhe: 47, botao: 20, furo: 36, gota: 36, reto: 24 };
const SISTEMA_DO_TIPO = { ilha: 'ios', entalhe: 'ios', botao: 'ios', furo: 'android', gota: 'android', reto: 'android' };

// so: 'ios' ou 'android' (decide a lista de browsers); tablet fica sem, porque a barra dele é outra.
function completar(a) {
  a.so = SISTEMA_DO_TIPO[a.tipo] || null;
  if (BARRA[a.id]) [a.barra, a.fonteBarra] = BARRA[a.id];
  else if (a.so) {
    a.barra = BARRA_DO_TIPO[a.tipo];
    a.barraAprox = true;
  }
  return a;
}
APARELHOS.forEach(completar);

const TIPOS = ['ilha', 'entalhe', 'gota', 'botao', 'furo', 'reto', 'tablet'];

// IDs de versões antigas da lista -> ID atual (favoritos e comparação guardados continuam valendo).
const ALIASES = {
  'iphone-mini': 'iphone-13-mini',
  'galaxy-s9': 'galaxy-s24',
  'galaxy-s20-ultra': 'galaxy-s25-ultra',
  'galaxy-z-fold5': 'galaxy-z-fold7',
  'redmi-note': 'redmi-note-14',
  'moto-g-power': 'moto-g-2025',
  'galaxy-tab-s9': 'ipad-air', // saiu por falta de fonte confiável da medida
};

// Nome em inglês do desenho da moldura, para "simCel.aparelhosExtras".
const TIPO_EM_INGLES = { island: 'ilha', notch: 'entalhe', drop: 'gota', home: 'botao', hole: 'furo', straight: 'reto' };

const resolverId = (id) => ALIASES[id] || id;

function slug(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Aparelhos que a pessoa cadastra em "simCel.aparelhosExtras". Aceita as chaves em inglês e em português.
function aparelhosExtras(lista) {
  if (!Array.isArray(lista)) return [];
  const vistos = new Set();
  const saida = [];
  for (const x of lista) {
    const nome = x && (x.name || x.nome);
    if (!nome) continue;
    const w = Math.round(Number(x.width ?? x.largura));
    const h = Math.round(Number(x.height ?? x.altura));
    const tipo = TIPO_EM_INGLES[x.type] || x.type || x.tipo;
    if (!(w >= 100 && w <= 4000 && h >= 100 && h <= 4000)) continue;
    const id = 'meu-' + slug(nome);
    if (vistos.has(id)) continue;
    vistos.add(id);
    saida.push(completar({
      id,
      grupo: 'My devices',
      nome: String(nome).slice(0, 60),
      tambem: '',
      w,
      h,
      dpr: Number(x.dpr) > 0 ? Number(x.dpr) : 2,
      tipo: TIPOS.includes(tipo) ? tipo : (Math.min(w, h) >= 600 ? 'tablet' : 'furo'),
    }));
  }
  return saida;
}

module.exports = { APARELHOS, TIPOS, ALIASES, BARRA, resolverId, aparelhosExtras };
