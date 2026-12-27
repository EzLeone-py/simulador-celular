# Phone Simulator for VS Code

[![tests](https://github.com/EzLeone-py/simulador-celular/actions/workflows/testes.yml/badge.svg)](https://github.com/EzLeone-py/simulador-celular/actions/workflows/testes.yml)

[Português](README.pt-BR.md)

See your site on iPhone, Android and iPad without leaving VS Code, with the browser bars your visitors have on screen. Made for designers and people who build sites. Free and open source.

![The same page on four devices side by side: iPhone SE, iPhone 15, Galaxy S24 and iPad mini](docs/imagens/compare.png)

## Install

1. Download the `.vsix` file from the [latest release](https://github.com/EzLeone-py/simulador-celular/releases/latest).
2. In VS Code, open **Extensions**, click the three dots and choose **Install from VSIX**.
3. Select the file you downloaded.

The extension is not in the VS Code Marketplace yet, so searching there will not find it.

## Use

- Click **Phone** in the bar at the bottom of VS Code and type an address, for example `localhost:3000`.
- With an `.html` file open, right-click and choose **View this HTML on a phone**. The page reloads when you save.
- In the Command Palette (Ctrl+Shift+P), search for **Phone Simulator**.

## Browser settings

A page rarely has the whole screen to itself. Click **Browser settings** and choose which browser to simulate on each system:

| iPhone | Android |
| --- | --- |
| Safari, Chrome, Firefox, Edge | Chrome, Chrome with a tab group, Edge, Firefox, Samsung Internet |
| ![Chrome on an iPhone 15 Pro Max](docs/imagens/iphone-chrome.png) | ![Samsung Internet on a Galaxy S26](docs/imagens/android-samsung.png) |

The page gets the space that is left, so you can see whether a button ends up behind a bar. Bars come in dark and light. For a page with no bars, choose **Clean screen** or turn off **Simulate a real browser**.

**Back**, **Forward** and **Reload** work, both in the panel and on the simulated browser. The other buttons are drawings.

## What you get

- 64 devices: iPhone 11 to 18 Pro Max, Galaxy S, A and Z Fold, Moto G, Redmi, Pixel, iPad and Surface. The source of each size is in [`src/aparelhos.js`](src/aparelhos.js).
- **Compare**: the same page on several devices at once.
- **Favorites**: up to 5, with Ctrl+Alt+1 to 5 while the panel is focused.
- Rotate, zoom from 50% to 150%, and three frame options.
- English and Brazilian Portuguese. The panel follows the language of VS Code, and you can change it at the bottom of the panel.

## Add your own device

In Settings, search for `simCel.aparelhosExtras`:

```json
"simCel.aparelhosExtras": [
  { "name": "My Moto", "width": 412, "height": 915, "dpr": 2.6, "type": "hole" }
]
```

`type` can be `island`, `notch`, `drop`, `home`, `hole`, `straight` or `tablet`.

## What it does not do

The screen size matches the device, so the layout responds as it does on the phone. The engine is still the one in VS Code. Because of that:

- touch is the mouse, and hover effects still work;
- a site that decides by browser name shows its desktop version;
- the real Safari may break a line at a different point;
- browser bars appear in portrait only, and do not shrink when you scroll;
- Edge, Samsung Internet and Firefox for iPhone have approximate bar heights, and so does the Android status bar. The panel tells you when a height is approximate.

Before you publish a site, open it on a real phone too.

## Security: read this before opening an internet site

Many sites refuse to be shown inside another page. To display them, the extension creates a proxy on your own computer (`127.0.0.1`) that removes this restriction and adjusts cookies. The rest of the site's content security policy (CSP) is kept.

This is a development tool, not a browser. Use it with your own sites, and do not type bank or email passwords into it. In a remote window (SSH, WSL, Codespaces), the proxy uses the common address that VS Code forwards: sites opened there share cookies with each other and can be framed by another page. Prefer a local window to test a site with login.

An `.html` file outside a trusted project (a download, for example) asks before it opens, once per file and folder. It can load web files from its own folder, but it cannot list the folder or read `.pdf`, `.txt` and other documents. To remove these limits, open its folder in VS Code and trust it.

An `https` address on your local network (such as `https://192.168.0.10:5173`) asks before it opens when its certificate cannot be verified, and asks again if the certificate changes. `localhost` never asks.

To turn the proxy off, set `simCel.usarIntermediario` to `false`. Back and Forward stop working without it.

## Help

- Something did not work, or a device is missing: [open an issue](https://github.com/EzLeone-py/simulador-celular/issues/new/choose).
- Want to work on the code: see [CONTRIBUTING.md](CONTRIBUTING.md).

[MIT](LICENSE) license. iPhone, iPad, Safari, Chrome, Edge, Firefox, Samsung Internet, Galaxy, Pixel and the other names are trademarks of their owners. This project is not affiliated with them.
