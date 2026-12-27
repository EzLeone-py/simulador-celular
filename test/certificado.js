'use strict';

// Certificado de mentira, feito na hora: nenhuma chave fica guardada no repositório.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function certificado() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'simcel-cert-'));
  try {
    fs.writeFileSync(path.join(pasta, 'c.cnf'), '[req]\ndistinguished_name=d\nprompt=no\n[d]\nCN=simulador-teste\n');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-config', 'c.cnf', '-keyout', 'k.pem', '-out', 'c.pem'], { cwd: pasta, stdio: 'pipe' });
    return { key: fs.readFileSync(path.join(pasta, 'k.pem')), cert: fs.readFileSync(path.join(pasta, 'c.pem')) };
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

module.exports = { certificado };
