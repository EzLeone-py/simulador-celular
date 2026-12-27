(function (raiz, criar) {
  if (typeof module === 'object' && module.exports) module.exports = criar();
  else raiz.SimTextos = criar();
})(this, function () {
  'use strict';

  // O texto em inglês é a chave. Sem tradução aqui, aparece em inglês. test/textos.test.js acusa o que faltar.
  const PT = {
    // barra de cima
    'Phone': 'Celular',
    'Open Phone Simulator': 'Abrir o Simulador de Celular',
    'Back': 'Voltar',
    'Forward': 'Avançar',
    'Reload': 'Recarregar a página',
    'Page address': 'Endereço da página',
    'Load this address (Enter)': 'Carregar este endereço (Enter)',
    'Open an HTML file from your computer': 'Abrir um arquivo HTML do computador',
    'Open in your browser': 'Abrir no navegador',
    'Inspect (developer tools)': 'Inspecionar (ferramentas de desenvolvedor)',
    'Device': 'Aparelho',
    'Add this device to favorites': 'Favoritar este aparelho',
    'Remove from favorites': 'Tirar dos favoritos',
    'Rotate (portrait / landscape)': 'Girar (em pé / deitado)',
    'Zoom': 'Zoom',
    'Fit': 'Encaixar',
    'Frame': 'Moldura',
    'Dark frame': 'Moldura escura',
    'Silver frame': 'Moldura prata',
    'No frame': 'Sem moldura',
    'Mode': 'Modo',
    '1 device': '1 aparelho',
    'Compare': 'Comparar',
    'Favorite devices': 'Aparelhos favoritos',
    'Language': 'Idioma',
    'Automatic': 'Automático',

    // ajustes de browser
    'Browser settings': 'Ajustes de browser',
    'Simulate a real browser': 'Simular browser real',
    'Bar color': 'Cor das barras',
    'Dark': 'Escura',
    'Light': 'Clara',
    'Only Back, Forward and Reload work. The other buttons are drawings.': 'Só voltar, avançar e recarregar funcionam. Os outros botões são desenho.',
    'Bars appear in portrait, on phones. Tablets show the clean page.': 'As barras aparecem com o celular em pé. Tablet mostra a página limpa.',
    'Safari takes its color from the page.': 'O Safari usa a cor da página.',
    'Clean screen (no browser)': 'Tela limpa (sem browser)',
    'Chrome (tab group)': 'Chrome (grupo de abas)',

    // palco e rodapé
    'Nothing loaded yet': 'Nada carregado ainda',
    'Type your app address above and press Enter (for example localhost:3000), or open an HTML file.': 'Digite o endereço do seu app lá em cima e aperte Enter (por exemplo localhost:3000), ou abra um arquivo HTML.',
    'Page on {0}': 'Página no {0}',
    'Same size: {0}': 'Mesma medida: {0}',
    'Note: {0}': 'Obs.: {0}',
    'Remove {0} from the comparison': 'Tirar {0} da comparação',
    '＋ Add device…': '＋ Adicionar aparelho…',
    'Add a device to the comparison': 'Adicionar um aparelho à comparação',
    'Tip: click the star to save up to 5 favorite devices and switch with Ctrl+Alt+1 to 5.': 'Dica: clique na estrela para guardar até 5 aparelhos favoritos e trocar com Ctrl+Alt+1 a 5.',
    'Remove from the comparison': 'Tirar da comparação',
    'Add to the comparison': 'Pôr na comparação',
    'There is no favorite {0}. Click the star next to the device to save one.': 'Não há favorito {0}. Clique na estrela ao lado do aparelho para guardar.',
    'You already have 5 favorites. Remove one (click its chip, then the star) to save another.': 'Você já tem 5 favoritos. Tire um (clique no chip dele e depois na estrela) para guardar outro.',
    '{0} devices side by side': '{0} aparelhos lado a lado',
    'zoom {0}%': 'zoom {0}%',
    'the page sees {0} × {1}': 'a página vê {0} × {1}',
    '{0} bars': 'barras do {0}',
    '{0} bars (approximate height)': 'barras do {0} (altura aproximada)',
    '{0} floats over the page': '{0} por cima da página',
    'approximate status bar': 'barra de status aproximada',
    'same size: {0}': 'mesma medida: {0}',
    'note: {0}': 'obs.: {0}',
    'serving the folder {0}': 'servindo a pasta {0}',
    'through the simulator proxy': 'via intermediário do simulador',
    'ⓘ Limits': 'ⓘ Limites',
    'The simulator shows the real screen size of each device. These stay the same as on your computer: touch (here it is the mouse), the user agent and the pixel density (DPR). Browser bars are drawn in portrait and do not shrink when you scroll. Links to another site leave the simulator proxy, and some sites refuse to open inside another page. For the final check, open the page on a real phone.':
      'O simulador mostra o tamanho real da tela de cada aparelho. Continuam iguais aos do computador: o toque (aqui é o mouse), o user-agent e a densidade de pixels (DPR). As barras do browser são desenhadas com o celular em pé e não encolhem ao rolar. Link para outro site sai do intermediário do simulador, e alguns sites se recusam a abrir dentro de outra página. Para o teste final, abra a página em um celular de verdade.',

    // aparelhos
    'My devices': 'Meus aparelhos',
    'Samsung foldable': 'Samsung dobrável',
    'Galaxy Z Fold7 (closed)': 'Galaxy Z Fold7 (fechado)',
    'Galaxy Z Fold7 (open)': 'Galaxy Z Fold7 (aberto)',
    'iPad Pro 11" (M4 and later)': 'iPad Pro 11" (M4 em diante)',
    'iPad Pro 13" (M4 and later)': 'iPad Pro 13" (M4 em diante)',
    'iPad Pro 11" (up to 2022)': 'iPad Pro 11" (até 2022)',
    'iPad Pro 12.9" (up to 2022)': 'iPad Pro 12,9" (até 2022)',
    '2nd and 3rd generation, 6, 7, 8': '2ª e 3ª geração, 6, 7, 8',
    '6th and 7th generation': '6ª e 7ª geração',
    'iPad 10th generation': 'iPad 10ª geração',
    '4G and 5G': '4G e 5G',
    'derived size: DeviceAtlas measured 384 px on Galaxy A phones with a 1080 px panel (A54)': 'medida deduzida: o DeviceAtlas mediu 384 px na linha Galaxy A com painel de 1080 px (A54)',
    'factory setting (FHD+), same as the S25 Ultra measured by DeviceAtlas': 'medida de fábrica (FHD+) igual à do S25 Ultra medido pelo DeviceAtlas',
    '1080×2340 panel like the S24, measured by DeviceAtlas': 'painel 1080×2340 como o S24, medido pelo DeviceAtlas',
    'same panel as the S24, measured by DeviceAtlas': 'mesmo painel do S24, medido pelo DeviceAtlas',
    'size of the Galaxy A12 (same 720×1600 panel), measured by DeviceAtlas': 'medida do Galaxy A12 (mesmo painel 720×1600), medido pelo DeviceAtlas',
    'same 720×1604 panel as the Moto G (2025), measured by DeviceAtlas': 'mesmo painel 720×1604 do Moto G (2025), medido pelo DeviceAtlas',
    'screen inherited from the Redmi Note 13 4G, measured by DeviceAtlas': 'tela herdada do Redmi Note 13 4G, medido pelo DeviceAtlas',
    'same 720×1640 panel as the Redmi 14C, measured by DeviceAtlas': 'mesmo painel 720×1640 do Redmi 14C, medido pelo DeviceAtlas',

    // avisos da extensão
    'Phone Simulator': 'Simulador de Celular',
    'Simulator: the file {0} no longer exists.': 'Simulador: o arquivo {0} não existe mais.',
    'Simulator: could not start the local server ({0}).': 'Simulador: não consegui abrir o servidor local ({0}).',
    'Simulator: that address does not look valid. Example: localhost:3000': 'Simulador: esse endereço não parece válido. Exemplo: localhost:3000',
    'Address of your app (just the port also works: 3000)': 'Endereço do app (só a porta também serve: 3000)',
    'HTML pages': 'Páginas HTML',
    'View on phone': 'Ver no celular',
    'Simulator: I can only open files that are on disk.': 'Simulador: só consigo abrir arquivos que estão no disco.',
    'Open page': 'Abrir página',
    'Open {0} in the simulator?': 'Abrir {0} no simulador?',
    'This page is not in a trusted project. It will be able to read other web files in {0}. Open it only if you know where it came from.': 'Esta página não está em um projeto confiável. Ela vai poder ler outros arquivos de site em {0}. Abra só se você sabe de onde ela veio.',
    'Choose a device': 'Escolha o aparelho',

    // páginas de erro
    'Simulator': 'Simulador',
    'Error {0}': 'Erro {0}',
    'Unexpected error in the simulator server.': 'Erro inesperado no servidor do simulador.',
    'Unexpected error in the simulator proxy.': 'Erro inesperado no intermediário do simulador.',
    'Method not supported.': 'Método não suportado.',
    'Address not allowed.': 'Endereço não permitido.',
    'Invalid address.': 'Endereço inválido.',
    'Outside the project folder.': 'Fora da pasta do projeto.',
    'Hidden file, or outside the project folder.': 'Arquivo oculto ou fora da pasta do projeto.',
    'Not available to a page outside your project. To allow it, open its folder in VS Code.': 'Não disponível para página de fora do seu projeto. Para liberar, abra a pasta dela no VS Code.',
    'Could not find {0} in the project folder.': 'Não achei {0} na pasta do projeto.',
    'Could not read the file.': 'Não consegui ler o arquivo.',
    'Could not read the folder.': 'Não consegui ler a pasta.',
    'The certificate of this address could not be verified. This is common for a development server on your network. Open it only if you recognize the address.': 'Não deu para conferir o certificado deste endereço. Isso é comum em servidor de desenvolvimento na sua rede. Abra só se você reconhece o endereço.',
    'The certificate of {0} changed. Enter the address again to check it.': 'O certificado de {0} mudou. Digite o endereço de novo para conferir.',
    'The address {0} did not respond ({1}).': 'O endereço {0} não respondeu ({1}).',
    'Is it running? Check your project terminal (npm run dev).': 'Ele está rodando? Confira o terminal do projeto (npm run dev).',
    'Check the address and your connection.': 'Confira o endereço e a internet.',
  };

  let atual = 'en';
  const resolver = (escolha, doSistema) => (escolha === 'en' || escolha === 'pt-BR' ? escolha : /^pt/i.test(doSistema || '') ? 'pt-BR' : 'en');

  return {
    PT,
    resolver,
    definir(idioma) { atual = idioma === 'pt-BR' ? 'pt-BR' : 'en'; },
    idioma: () => atual,
    t(texto, ...valores) {
      const base = (atual === 'pt-BR' && Object.prototype.hasOwnProperty.call(PT, texto) && PT[texto]) || texto;
      return base.replace(/\{(\d)\}/g, (tudo, n) => (n in valores ? String(valores[n]) : tudo));
    },
  };
});
