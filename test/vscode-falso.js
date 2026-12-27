'use strict';

// Imita só o pedaço da API do VS Code que a extensão usa, para testar sem abrir o VS Code.
const path = require('path');

const registro = {
  comandos: new Map(),
  executados: [],
  paineis: [],
  vigias: [],
  avisos: [],
  abertosFora: [],
  config: {},
  dialogo: null,
  resposta: undefined, // botão escolhido na pergunta
  editorAtivo: undefined,
};

class Uri {
  constructor(scheme, fsPath, texto) {
    this.scheme = scheme;
    this.fsPath = fsPath;
    this._texto = texto;
  }
  static file(p) {
    return new Uri('file', path.resolve(p), 'file:///' + path.resolve(p).replace(/\\/g, '/'));
  }
  static parse(s) {
    return new Uri(String(s).split(':')[0], '', String(s));
  }
  static joinPath(base, ...partes) {
    return Uri.file(path.join(base.fsPath, ...partes));
  }
  toString() {
    return this._texto;
  }
}

function evento() {
  const ouvintes = [];
  const fn = (cb) => {
    ouvintes.push(cb);
    return { dispose() {} };
  };
  fn.disparar = (...a) => ouvintes.forEach((cb) => cb(...a));
  return fn;
}

function criarPainel(tipo, titulo) {
  const aoReceber = evento();
  const aoFechar = evento();
  const p = {
    tipo,
    titulo,
    enviadas: [],
    revelado: 0,
    webview: {
      options: {},
      html: '',
      cspSource: 'https://*.vscode-cdn.net',
      asWebviewUri: (u) => ({ toString: () => 'https://file+.vscode-resource.vscode-cdn.net' + u.fsPath.replace(/\\/g, '/') }),
      postMessage: (m) => {
        p.enviadas.push(m);
        return Promise.resolve(true);
      },
      onDidReceiveMessage: aoReceber,
    },
    onDidDispose: aoFechar,
    reveal() {
      p.revelado++;
    },
    dispose() {
      aoFechar.disparar();
    },
    // do lado do teste: finge que o painel mandou uma mensagem
    async doPainel(m) {
      await Promise.all([aoReceber.disparar(m)]);
      await new Promise((r) => setTimeout(r, 30));
    },
  };
  registro.paineis.push(p);
  return p;
}

const aoMudarConfig = evento();
const aoSalvar = evento();

module.exports = {
  _registro: registro,
  _aoSalvar: aoSalvar,
  Uri,
  ViewColumn: { Beside: -2 },
  StatusBarAlignment: { Left: 1, Right: 2 },
  QuickPickItemKind: { Separator: -1, Default: 0 },
  UIKind: { Desktop: 1, Web: 2 },
  RelativePattern: class {
    constructor(base, padrao) {
      this.base = base;
      this.pattern = padrao;
    }
  },
  commands: {
    registerCommand(id, fn) {
      registro.comandos.set(id, fn);
      return { dispose() {} };
    },
    async executeCommand(id, ...args) {
      registro.executados.push([id, ...args]);
      const fn = registro.comandos.get(id);
      return fn ? fn(...args) : undefined;
    },
  },
  window: {
    createWebviewPanel: criarPainel,
    registerWebviewPanelSerializer: () => ({ dispose() {} }),
    createStatusBarItem: () => ({ show() { this.visivel = true; }, hide() { this.visivel = false; }, dispose() {} }),
    showWarningMessage: async (m) => { registro.avisos.push(m); return registro.resposta; },
    showErrorMessage: (m) => registro.avisos.push(m),
    showInputBox: async () => undefined,
    showQuickPick: async (itens) => itens.find((i) => i.id === 'pixel-7'),
    showOpenDialog: async () => registro.dialogo,
    get activeTextEditor() {
      return registro.editorAtivo;
    },
  },
  workspace: {
    getConfiguration: () => ({
      get: (k, padrao) => (k in registro.config ? registro.config[k] : ({ urlPadrao: 'http://localhost:3000' }[k] ?? padrao)),
    }),
    onDidChangeConfiguration: aoMudarConfig,
    onDidSaveTextDocument: aoSalvar,
    isTrusted: true,
    getWorkspaceFolder: (u) => (registro.projeto && !path.relative(registro.projeto, u.fsPath).startsWith('..') ? { uri: Uri.file(registro.projeto) } : undefined),
    workspaceFolders: undefined,
    createFileSystemWatcher(padrao) {
      const v = { padrao, onDidChange: evento(), onDidCreate: evento(), onDidDelete: evento(), descartado: false, dispose() { this.descartado = true; } };
      registro.vigias.push(v);
      return v;
    },
  },
  env: {
    language: 'en',
    remoteName: undefined,
    uiKind: 1,
    openExternal: async (u) => registro.abertosFora.push(u.toString()),
    asExternalUri: async (u) => u,
  },
};
