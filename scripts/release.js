import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageJsonPath = path.join(__dirname, '..', 'package.json');

// Função utilitária para executar comandos do sistema exibindo a saída
function runCommand(command) {
  console.log(`\x1b[36m> Executando: ${command}\x1b[0m`);
  try {
    execSync(command, { stdio: 'inherit' });
    return true;
  } catch (error) {
    console.error(`\x1b[31m❌ Erro ao executar o comando: ${command}\x1b[0m`);
    return false;
  }
}

// Perguntar interativamente no terminal
function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => rl.question(query, (ans) => {
    rl.close();
    resolve(ans.trim());
  }));
}

async function main() {
  console.log('\n\x1b[35m==================================================');
  console.log('🚀 INICIANDO AUTOMATIZAÇÃO DE RELEASE - ERP LOLLIPOP');
  console.log('==================================================\x1b[0m\n');

  // FASE 1: Verificar se há alterações não commitadas no Git
  console.log('🔍 Verificando status do repositório Git...');
  try {
    const gitStatus = execSync('git status --porcelain').toString().trim();
    if (gitStatus) {
      console.log('\n\x1b[33m⚠️  Aviso: Você possui alterações não salvas no Git:\x1b[0m');
      console.log(gitStatus);
      const prosseguir = await askQuestion('\nDeseja prosseguir mesmo assim? (s/N): ');
      if (prosseguir.toLowerCase() !== 's') {
        console.log('\n\x1b[31m❌ Release abortado pelo usuário para salvar as alterações do Git primeiro.\x1b[0m\n');
        process.exit(1);
      }
    }
  } catch (err) {
    console.warn('\x1b[33m⚠️ Não foi possível validar o status do Git. Certifique-se de que o Git está instalado.\x1b[0m');
  }

  // FASE 2: Ler versão atual do package.json
  let packageData;
  try {
    packageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  } catch (err) {
    console.error('\x1b[31m❌ Não foi possível ler o arquivo package.json.\x1b[0m', err);
    process.exit(1);
  }

  const versaoAtual = packageData.version;
  console.log(`\n📌 Versão atual no package.json: \x1b[32m${versaoAtual}\x1b[0m`);

  // FASE 3: Definir o tipo de incremento de versão
  let type = process.argv[2]; // ex: node release.js patch
  const validTypes = ['patch', 'minor', 'major'];

  if (!type || !validTypes.includes(type.toLowerCase())) {
    console.log('\nEscolha o tipo de incremento para a nova versão:');
    console.log('  1. \x1b[36mpatch\x1b[0m  (ex: 1.0.1 -> 1.0.2 - Correções de bugs)');
    console.log('  2. \x1b[36mminor\x1b[0m  (ex: 1.0.1 -> 1.1.0 - Novas funcionalidades)');
    console.log('  3. \x1b[36mmajor\x1b[0m  (ex: 1.0.1 -> 2.0.0 - Alterações incompatíveis)');
    
    const opcao = await askQuestion('\nSelecione uma opção (1, 2, 3) ou digite o tipo: ');
    
    if (opcao === '1' || opcao.toLowerCase() === 'patch') {
      type = 'patch';
    } else if (opcao === '2' || opcao.toLowerCase() === 'minor') {
      type = 'minor';
    } else if (opcao === '3' || opcao.toLowerCase() === 'major') {
      type = 'major';
    } else {
      console.log('\x1b[33mOpção inválida! Assumindo incremento tipo "patch" por padrão.\x1b[0m');
      type = 'patch';
    }
  }

  // FASE 4: Incrementar versão usando npm version (sem gerar tag do git ainda)
  console.log(`\n🔄 Incrementando versão (${type})...`);
  const versionSuccess = runCommand(`npm version ${type} --no-git-tag-version`);
  if (!versionSuccess) {
    console.error('\x1b[31m❌ Falha ao incrementar a versão no package.json.\x1b[0m');
    process.exit(1);
  }

  // Relê o package.json para obter a nova versão exata
  const novoPackageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const novaVersao = novoPackageData.version;
  console.log(`🎉 Nova versão definida: \x1b[32mv${novaVersao}\x1b[0m\n`);

  // FASE 5: Executar o build e upload para o GitHub Releases
  console.log('🏗️  Iniciando processo de compilação (build) e deploy da release...');
  console.log('\x1b[33mIsso pode levar alguns minutos enquanto o Electron compila os instaladores e faz o upload...\x1b[0m\n');
  
  const buildSuccess = runCommand('npx cross-env ELECTRON=true GH_TOKEN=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 vite build && npx cross-env GH_TOKEN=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 electron-builder -p always');
  if (!buildSuccess) {
    console.error('\n\x1b[31m❌ Erro crítico no processo de build ou upload da release para o GitHub.\x1b[0m');
    console.log('\x1b[33mRevertendo alteração de versão no package.json para evitar inconsistências...\x1b[0m');
    runCommand('git checkout package.json package-lock.json');
    process.exit(1);
  }

  console.log('\n\x1b[32m✨ Build compilado e instalador publicado com sucesso no GitHub Releases!\x1b[0m\n');

  // FASE 6: Commitar, criar Tag e enviar ao Git principal
  console.log('💾 Salvando alterações de versão no repositório de código fonte...');
  
  const gitSteps = [
    `git add package.json package-lock.json`,
    `git commit -m "chore(release): v${novaVersao}"`,
    `git tag v${novaVersao}`,
    `git push origin main`,
    `git push origin v${novaVersao}`
  ];

  let gitSuccess = true;
  for (const step of gitSteps) {
    if (!runCommand(step)) {
      gitSuccess = false;
      break;
    }
  }

  if (gitSuccess) {
    console.log('\n\x1b[35m==================================================');
    console.log(`✅ PROCESSO DE RELEASE v${novaVersao} CONCLUÍDO COM SUCESSO!`);
    console.log('==================================================\x1b[0m');
    console.log(`\nOs artefatos foram carregados em: https://github.com/jpnune/erp-loja--roupa/releases`);
    console.log(`O código fonte e a tag foram enviados para: https://github.com/jpnune/erp.git`);
    console.log(`Quando os clientes abrirem o ERP Lollipop, ele se atualizará automaticamente para a versão v${novaVersao}.\n`);
  } else {
    console.warn('\n\x1b[33m⚠️  O build e upload foram bem-sucedidos, mas houve uma falha ao enviar os commits ou tags para o Git remoto.\x1b[0m');
    console.log('Por favor, execute manualmente `git push origin main --tags` para sincronizar seu código.\n');
  }
}

main().catch((err) => {
  console.error('\x1b[31mOcorreu um erro inesperado no script de release:\x1b[0m', err);
  process.exit(1);
});
