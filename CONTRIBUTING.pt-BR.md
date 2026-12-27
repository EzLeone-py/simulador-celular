# Como contribuir

[English](CONTRIBUTING.md)

Você precisa do Node 20 ou mais novo e do VS Code. O projeto não tem dependências para instalar.

1. Faça um fork e clone.
2. Rode `npm test`.
3. Para ver a tela sem instalar nada, rode `npm run painel` e abra o endereço que aparece.
4. Para testar dentro do VS Code, abra a pasta e aperte F5.

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `extension.js` | comandos, painel e conversa com o VS Code |
| `src/aparelhos.js` | lista de aparelhos, cada um com a fonte da medida |
| `src/servidor.js` | servidor local para abrir um arquivo HTML |
| `src/intermediario.js` | passagem local que permite mostrar o site dentro do painel |
| `media/browsers.js` | barras dos browsers: alturas, fontes e desenhos |
| `media/textos.js` | textos da tela: o inglês é a chave, o português é a tradução |
| `package.nls*.json` | nome dos comandos e das configurações em cada idioma |
| `media/` | tela do simulador (HTML, CSS e JavaScript) |
| `exemplos/` | páginas de exemplo usadas nas imagens |
| `test/` | testes automáticos |

## Aparelho ou browser novo

Só entra com medida confirmada: link publicado ou leitura no próprio aparelho. Sem fonte, abra uma issue e a gente procura junto. Altura de barra lida em imagem leva `aprox: true`, e o painel avisa que é aproximada.
