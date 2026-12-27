# Mudanças

[English](CHANGELOG.md)

## 1.4.4

Segurança:

- Um endereço `https` da rede local pergunta antes de abrir quando não dá para conferir o certificado. A resposta vale só para aquele certificado: se ele mudar, o simulador não envia nada e pergunta de novo.
- Um arquivo HTML já aceito pergunta de novo se a pasta que ele pode ler mudar.
- `localhost`, endereços `http` e sites da internet abrem como antes.

Corrigido:

- A recarga automática (WebSocket) falhava em endereço `https` com número de IP, como `https://127.0.0.1:5173`.

## 1.4.3

Segurança:

- A pergunta antes de abrir um HTML fora de um projeto confiável agora é por arquivo, não por pasta. Aceitar um download não libera o próximo.

## 1.4.2

Segurança:

- Um arquivo HTML fora de um projeto confiável pergunta antes de abrir, uma vez por pasta. Ele não vê a lista de arquivos da pasta nem lê documentos, como `.pdf` e `.txt`.
- Arquivos do seu projeto, `localhost` e sites da internet abrem como antes.

## 1.4.1

- **Ajustes de browser**: simule Safari, Chrome, Firefox ou Edge no iPhone, e Chrome, Edge, Firefox ou Samsung Internet no Android, em versão escura ou clara. Também dá para escolher a tela limpa.
- **Voltar**, **avançar** e **recarregar** funcionam, no painel e no browser simulado. Ao comparar, cada aparelho tem o seu histórico.
- A página dentro do simulador só volta ou avança para endereço do próprio site.
- Tela em inglês e em português do Brasil.
