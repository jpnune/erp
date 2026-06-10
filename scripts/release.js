import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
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

async function main() {
  console.log('\n\x1b[35m==================================================');
  console.log('🚀 INICIANDO AUTOMATIZAÇÃO DE RELEASE TOTAL - ERP LOLLIPOP');
  console.log('==================================================\x1b[0m\n');

  // FASE 1: Commit automático de qualquer alteração pendente
  console.log('🔍 Verificando status do repositório Git...');
  try {
    const gitStatus = execSync('git status --porcelain').toString().trim();
    if (gitStatus) {
      console.log('\n\x1b[33m📝 Detectadas alterações pendentes no repositório. Realizando commit automático...\x1b[0m');
      runCommand('git add -A');
      
      // Mensagem de commit profissional descrevendo os ajustes feitos
      const commitMsg = 'fix(pdv): corrige selecao de cliente e estabiliza testes de UI';
      runCommand(`git commit -m "${commitMsg}"`);
    } else {
      console.log('✅ Repositório limpo, nenhuma alteração pendente para salvar.');
    }
  } catch (err) {
    console.warn('\x1b[33m⚠️ Não foi possível validar o Git local.\x1b[0m');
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

  // FASE 3: Definir tipo de incremento (sempre patch por padrão para releases automáticos rápidos)
  const type = 'patch';

  // FASE 4: Incrementar versão localmente no package.json
  console.log(`\n🔄 Incrementando versão local (${type})...`);
  const versionSuccess = runCommand(`npm version ${type} --no-git-tag-version`);
  if (!versionSuccess) {
    console.error('\x1b[31m❌ Falha ao incrementar a versão no package.json.\x1b[0m');
    process.exit(1);
  }

  const novoPackageData = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const novaVersao = novoPackageData.version;
  console.log(`🎉 Nova versão definida: \x1b[32mv${novaVersao}\x1b[0m\n`);

  // Limpeza pré-compilação para evitar corrupção de ASAR/blockmaps
  console.log('🧹 Limpando pastas de compilações anteriores (dist/ e release/)...');
  const releasePath = path.join(__dirname, '..', 'release');
  const distPath = path.join(__dirname, '..', 'dist');
  try {
    if (fs.existsSync(releasePath)) {
      fs.rmSync(releasePath, { recursive: true, force: true });
    }
    if (fs.existsSync(distPath)) {
      fs.rmSync(distPath, { recursive: true, force: true });
    }
    console.log('✅ Pastas limpas com sucesso.');
  } catch (err) {
    console.warn('⚠️ Não foi possível limpar todas as pastas temporárias:', err.message);
  }

  // FASE 5: Compilar e publicar no GitHub Releases
  console.log('🏗️  Iniciando processo de compilação (build) e deploy da release...');
  console.log('\x1b[33mCompilando instaladores e realizando upload para o GitHub Releases. Aguarde...\x1b[0m\n');
  
  const buildSuccess = runCommand('npx cross-env ELECTRON=true GH_TOKEN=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 vite build && npx cross-env GH_TOKEN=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 electron-builder -p always');
  if (!buildSuccess) {
    console.error('\n\x1b[31m❌ Erro crítico no processo de build ou upload da release para o GitHub.\x1b[0m');
    console.log('\x1b[33mRevertendo alterações locais para manter integridade...\x1b[0m');
    runCommand('git checkout package.json package-lock.json');
    process.exit(1);
  }

  console.log('\n\x1b[32m✨ Build e instalador publicados com sucesso no GitHub Releases!\x1b[0m\n');

  // FASE 6: Commitar a versão e enviar a tag para o repositório
  console.log('💾 Salvando alteração de versão e criando tag no Git...');
  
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
    console.log(`✅ PROCESSO DE RELEASE v${novaVersao} FINALIZADO SEM PERGUNTAS!`);
    console.log('==================================================\x1b[0m');
    console.log(`\nInstaladores carregados: https://github.com/jpnune/erp-loja--roupa/releases`);
    console.log(`Código fonte atualizado: https://github.com/jpnune/erp.git`);
    console.log(`Quando os clientes abrirem o ERP Lollipop, ele atualizará para v${novaVersao} automaticamente.\n`);
  } else {
    console.warn('\n\x1b[33m⚠️ O build/upload funcionou, mas houve falha ao enviar tags para o Git remoto.\x1b[0m');
    console.log('Por favor, execute manualmente `git push origin main --tags` se necessário.\n');
  }
}

main().catch((err) => {
  console.error('\x1b[31mOcorreu um erro inesperado no script de release:\x1b[0m', err);
  process.exit(1);
});
