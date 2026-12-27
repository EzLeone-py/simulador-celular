# Changelog

[Português](CHANGELOG.pt-BR.md)

## 1.4.4

Security:

- An `https` address on your local network asks before it opens when its certificate cannot be verified. The answer is saved for that certificate only: if it changes, the simulator sends nothing and asks again.
- An accepted HTML file asks again if the folder it can read changes.
- `localhost`, `http` addresses and internet sites open as before.

Fixed:

- Live reload (WebSocket) failed on `https` addresses that use an IP number, such as `https://127.0.0.1:5173`.

## 1.4.3

Security:

- The question before opening an HTML file outside a trusted project is now once per file, not per folder. Accepting one download does not allow the next one.

## 1.4.2

Security:

- An HTML file outside a trusted project asks before it opens, once per folder. It cannot list its folder or read documents such as `.pdf` and `.txt`.
- Files in your project, `localhost` and internet sites open as before.

## 1.4.1

- **Browser settings**: simulate Safari, Chrome, Firefox or Edge on iPhone, and Chrome, Edge, Firefox or Samsung Internet on Android, in dark or light. You can also choose a clean screen.
- **Back**, **Forward** and **Reload** work, in the panel and on the simulated browser. When comparing, each device has its own history.
- The page inside the simulator only goes back or forward to an address of its own site.
- Interface in English and Brazilian Portuguese.
