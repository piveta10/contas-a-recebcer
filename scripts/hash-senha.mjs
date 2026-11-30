// Emergência: gera o hash de uma senha para colar no banco pelo SQL Editor do Neon.
// Uso: npm run hash -- MinhaSenhaNova
import bcrypt from "bcryptjs";
const senha = process.argv[2];
if (!senha) { console.log("Uso: npm run hash -- SuaSenha"); process.exit(1); }
const h = bcrypt.hashSync(senha, 10);
console.log(`\nRode no SQL Editor do Neon:\nUPDATE usuarios SET senha_hash='${h}', ativo=TRUE WHERE login='admin';\n`);
