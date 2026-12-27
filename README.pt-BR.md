# Simulador de Celular para VS Code

[![testes](https://github.com/EzLeone-py/simulador-celular/actions/workflows/testes.yml/badge.svg)](https://github.com/EzLeone-py/simulador-celular/actions/workflows/testes.yml)

[English](README.md)

Veja seu site dentro de iPhone, Android e iPad sem sair do VS Code, com as barras do browser que o visitante tem na tela. Feito para designer e para quem monta site. É grátis e de código aberto.

![Quatro aparelhos lado a lado com a mesma página: iPhone SE, iPhone 15, Galaxy S24 e iPad mini](docs/imagens/comparar-pt.png)

## Instalar

1. Baixe o arquivo `.vsix` na [última versão](https://github.com/EzLeone-py/simulador-celular/releases/latest).
2. No VS Code, abra **Extensões**, clique nos três pontos e escolha **Instalar do VSIX**.
3. Selecione o arquivo baixado.

A extensão ainda não está na loja do VS Code. Pela loja, a busca não encontra.

## Usar

- Clique em **Celular** na barra de baixo do VS Code e digite o endereço, por exemplo `localhost:3000`.
- Com um arquivo `.html` aberto, clique com o botão direito e escolha **Ver este HTML no celular**. A página recarrega quando você salva.
- Pela paleta (Ctrl+Shift+P), procure **Simulador de Celular**.

## Ajustes de browser

A página quase nunca tem a tela inteira. Clique em **Ajustes de browser** e escolha qual simular em cada sistema:

| iPhone | Android |
| --- | --- |
| Safari, Chrome, Firefox, Edge | Chrome, Chrome com grupo de abas, Edge, Firefox, Samsung Internet |
| ![Chrome no iPhone 15 Pro Max](docs/imagens/iphone-chrome-pt.png) | ![Samsung Internet no Galaxy S26](docs/imagens/android-samsung-pt.png) |

A página fica com o espaço que sobra, e você vê se um botão acaba atrás de uma barra. As barras têm versão escura e clara. Para ver a página sem barras, escolha **Tela limpa** ou desligue **Simular browser real**.

**Voltar**, **avançar** e **recarregar** funcionam, no painel e no browser simulado. Os outros botões são desenho.

## O que tem

- 64 aparelhos: iPhone do 11 ao 18 Pro Max, Galaxy S, A e Z Fold, Moto G, Redmi, Pixel, iPad e Surface. A fonte de cada medida está em [`src/aparelhos.js`](src/aparelhos.js).
- **Comparar**: a mesma página em vários aparelhos ao mesmo tempo.
- **Favoritos**: até 5, com atalho Ctrl+Alt+1 a 5 com o painel em foco.
- Girar, zoom de 50% a 150% e três opções de moldura.
- Inglês e português do Brasil. O painel segue o idioma do VS Code, e dá para trocar no rodapé dele.

## Colocar o seu aparelho

Em Configurações, procure `simCel.aparelhosExtras`:

```json
"simCel.aparelhosExtras": [
  { "nome": "Meu Moto", "largura": 412, "altura": 915, "dpr": 2.6, "tipo": "furo" }
]
```

`tipo` pode ser `ilha`, `entalhe`, `gota`, `botao`, `furo`, `reto` ou `tablet`.

## O que ele não faz

O tamanho da tela é igual ao do aparelho, então o layout responde como no celular. O motor continua sendo o do VS Code. Por isso:

- o toque é o mouse, e efeitos de passar o cursor continuam funcionando;
- site que decide pelo nome do navegador mostra a versão de computador;
- o Safari de verdade pode quebrar uma linha em outro ponto;
- as barras do browser só aparecem com o celular em pé e não encolhem ao rolar;
- Edge, Samsung Internet e Firefox do iPhone têm altura de barra aproximada, e a barra de status do Android também. O painel avisa quando a altura é aproximada.

Antes de publicar um site, abra também em um celular real.

## Segurança: leia antes de abrir site da internet

Muitos sites proíbem ser mostrados dentro de outra página. Para eles aparecerem, a extensão cria uma passagem no seu próprio computador (`127.0.0.1`) que retira essa proibição e ajusta os cookies. O resto da política de segurança (CSP) do site é mantido.

É uma ferramenta de desenvolvimento, não um navegador. Use com os seus sites e não digite senha de banco ou de e-mail nela. Em janela remota (SSH, WSL, Codespaces), a passagem usa o endereço comum que o VS Code encaminha: os sites abertos nela dividem os cookies entre si e podem ser colocados em um quadro por outra página. Prefira janela local para testar site com login.

Um arquivo `.html` fora de um projeto confiável (um download, por exemplo) pergunta antes de abrir, uma vez por arquivo e pasta. Ele carrega os arquivos de site da própria pasta, mas não vê a lista de arquivos nem lê `.pdf`, `.txt` e outros documentos. Para tirar esses limites, abra a pasta no VS Code e marque como confiável.

Um endereço `https` da sua rede local (como `https://192.168.0.10:5173`) pergunta antes de abrir quando não dá para conferir o certificado, e pergunta de novo se o certificado mudar. `localhost` nunca pergunta.

Para desligar a passagem, mude `simCel.usarIntermediario` para `false`. Sem ela, voltar e avançar não funcionam.

## Ajudar

- Algo não funcionou ou falta um aparelho: [abra uma issue](https://github.com/EzLeone-py/simulador-celular/issues/new/choose).
- Quer mexer no código: veja [CONTRIBUTING.pt-BR.md](CONTRIBUTING.pt-BR.md).

Licença [MIT](LICENSE). iPhone, iPad, Safari, Chrome, Edge, Firefox, Samsung Internet, Galaxy, Pixel e os outros nomes são marcas dos seus donos. Este projeto não tem ligação com eles.
