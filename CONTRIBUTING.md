# Contributing

[Português](CONTRIBUTING.pt-BR.md)

You need Node 20 or newer and VS Code. There are no dependencies to install.

1. Fork and clone.
2. Run `npm test`.
3. To see the panel without installing anything, run `npm run painel` and open the address it prints.
4. To test inside VS Code, open the folder and press F5.

## Where things are

The code and its comments are in Portuguese. Issues and pull requests are welcome in English or Portuguese.

| Path | What it has |
| --- | --- |
| `extension.js` | commands, panel and communication with VS Code |
| `src/aparelhos.js` | device list, each with the source of its size |
| `src/servidor.js` | local server that opens an HTML file |
| `src/intermediario.js` | local proxy that lets a site appear inside the panel |
| `media/browsers.js` | browser bars: heights, sources and drawings |
| `media/textos.js` | interface text: English is the key, Portuguese is the translation |
| `media/` | the simulator screen (HTML, CSS and JavaScript) |
| `package.nls*.json` | command and setting names in each language |
| `exemplos/` | sample pages used in the screenshots |
| `test/` | automated tests |

## New device or browser

A size goes in only when it is confirmed: a published link or a reading from the device itself. Without a source, open an issue and we will look for one together. A bar height read from an image is marked with `aprox: true`, and the panel shows that it is approximate.
