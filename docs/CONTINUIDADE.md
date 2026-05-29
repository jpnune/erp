# 🔄 CONTINUIDADE — ERP Lollipop

> **Instrução para o próximo agente/chat:**  
> Leia este arquivo PRIMEIRO antes de qualquer coisa. Ele contém o estado atual do projeto,  
> o que foi feito, o que falta, e como continuar sem perder contexto.

---

## Identidade do Projeto

- **Nome:** ERP Lollipop
- **Tipo:** Aplicação Desktop Offline (Electron + React + TypeScript + SQLite)
- **OS alvo:** Windows 10/11 apenas
- **Pasta do projeto:** `C:\Users\jpnun\Desktop\erp_lollipop\`
- **Docs:** `C:\Users\jpnun\Desktop\erp_lollipop\docs\`

---

## Contexto do Usuário

- Loja física de roupas no Brasil.
- Sistema roda em **um único computador** (sem rede local multi-caixa).
- **HD externo**: usado SOMENTE para backup.
- **Sem emissão fiscal** por enquanto (NF-e / NFC-e fora do escopo).
- Controle interno apenas.
- Usuário fala **português brasileiro**.

---

## Stack Tecnológica (Definitiva — NÃO ALTERAR)

```
Frontend:     React 18 + TypeScript + Tailwind CSS v3
Desktop:      Electron (main process em .cjs, preload em .cjs)
Banco:        SQLite via better-sqlite3 (arquivo local)
Estado:       Zustand
Roteamento:   React Router DOM v7
E2E Testing:  Playwright (Conectado ao Electron)
Build:        Vite 5 + electron-builder → .exe Windows
```

> **IMPORTANTE:** O main process e preload do Electron usam `.cjs` (CommonJS). O projeto usa `"type": "module"` no package.json.

---

## Estado Atual do Desenvolvimento (Atualizado em 17/05/2026)

### ✅ Concluído (Funcionalidades & Automação)
- **Funcionalidades Core:** PDV, Clientes, Estoque, Fornecedores, Relatórios e Admin estão 100% implementados.
- **Automação E2E (Playwright):** Implementada uma infraestrutura robusta de testes que roda diretamente no Electron.
- **Injeção de IDs:** Quase todas as páginas receberam IDs semânticos (ex: `#input-cliente-nome`, `#btn-venda-finalizar`) para garantir testes resilientes.
- **Bootloader Híbrido de Atualização em Cascata (BIOS Update Style):** Desenvolvida rotina inteligente no [main.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/electron/main.cjs) que busca atualizações seguindo a ordem de boot: (1) Pen Drive com assinatura digital secreta (`"identificador": "ERP_LOLLIPOP_OFFICIAL_UPDATE"` no arquivo `update.json`), (2) GitHub Releases via `electron-updater` em segundo plano, e (3) Boot Limpo e Silencioso em caso negativo.
- **Blindagem e Privacidade LGPD:** A pasta `/release` foi integrada ao [.gitignore](file:///c:/Users/jpnun/Desktop/erp_lollipop/.gitignore) para que instaladores de build não sejam submetidos. O banco local SQLite está 100% offline, garantindo conformidade.
- **Refinamento do Modal de Exclusão:** Inserido card de destaque com o nome exato e ícone `Tag` no painel de deleção crítica do [ProdutoModal.tsx](file:///c:/Users/jpnun/Desktop/erp_lollipop/src/components/Modals/ProdutoModal.tsx) para evitar rolagens verticais.
- **Repositório Privado no GitHub:** Conexão remota e push realizados com sucesso absoluto na branch padrão **`main`** para `https://github.com/jpnune/erp.git`.

### 🧪 Status das Suites de Testes (Master Suites)
As "Master Suites" realizam o ciclo de vida completo de cada módulo:
- `suite_clientes_master.spec.cjs`: ✅ **PASSOU** (Criação, Busca, Edição, Vale-Troca).
- `suite_estoque_master.spec.cjs`: ✅ **PASSOU** (Ajuste de Estoque, Histórico).
- `suite_fornecedores_master.spec.cjs`: ✅ **PASSOU** (Criação, Busca, Edição).
- `suite_relatorios_master.spec.cjs`: ✅ **PASSOU** (Vendas, Estoque, Fluxo).
- `suite_pdv_master.spec.cjs`: ✅ **PASSOU** (Venda completa, Sangria, Suprimento).
- `suite_admin_master.spec.cjs`: ✅ **PASSOU** (Criar Usuário, Bloquear, Excluir com diálogo).
- `suite_cotacao_master.spec.cjs`: ✅ **PASSOU** (Calculadora de Cotação, Rateio Proporcional de Frete, Cadastro em Lote).

---

## ⚠️ BLOQUEIOS / PENDÊNCIAS IMEDIATAS

* **Transição Arquitetural para IA & Blindagem de Produção (EM ANDAMENTO):**
  O projeto está passando por uma reestruturação estratégica dividida em 5 fases para torná-lo amigável a agentes de IA e blindá-lo em ambiente de produção contra bots hackers.
  - **Onde está o Planejamento Detalhado?** No artefato de plano de implementação: [implementation_plan.md](file:///C:/Users/jpnun/.gemini/antigravity-ide/brain/92bcdb28-c769-46b0-a9b7-819fa00294c1/implementation_plan.md)
  - **Onde está a Lista de Tarefas (Checklist)?** No arquivo de tarefas: [task.md](file:///C:/Users/jpnun/.gemini/antigravity-ide/brain/92bcdb28-c769-46b0-a9b7-819fa00294c1/task.md)
  - **Diretrizes e Regras da Nova Arquitetura:** Consulte o guia mestre em [.gemini/skills/agent_architectural_blueprint.md](file:///.gemini/skills/agent_architectural_blueprint.md).
  - **Skills dos Agentes Especialistas (Orquestração Multi-Agente):** 
    - [Refactoring Expert](file:///.gemini/skills/agent_role_refactoring_expert.md)
    - [Security Expert](file:///.gemini/skills/agent_role_security_expert.md)
    - [QA Expert](file:///.gemini/skills/agent_role_qa_expert.md)
  - **Status Atual:**
    - **Fase 1 (IA Blueprint)**: ✅ **Concluído** (Skills de IA criadas, regras e diretrizes estabelecidas).
    - **Fase 2 (IPC Shield)**: ✅ **Concluído** (Blindagem total do canal IPC via HMAC-SHA256, drift de tempo de 10s contra replay e chaves destruídas após inicialização).
    - **Fase 3 (Desacoplamento de Modais)**: 🚧 **Em Andamento** (Modais `ClienteModal` e `PDVSangriaModal` extraídos e fatiados em componentes isolados < 120 linhas. Ambas as suítes de testes foram endurecidas de acordo com a 5ª Lei contra credenciais administrativas chumbadas).
  - **Próximo Passo:** Continuar o desacoplamento de modais inline remanescentes ou executar as fases subsequentes de segurança e build ofuscado.


---

## 🛠️ Diretrizes para o Próximo Agente (CRÍTICO)

1. **PROIBIDO BROWSER EXTERNO:** Todos os testes DEVEM rodar via `playwright` conectado ao processo do Electron (`main.cjs`). Nunca tente abrir `http://localhost:5173` no Chrome/Edge.
2. **IDs SEMÂNTICOS:** Se precisar automatizar algo novo, injete um ID no componente React primeiro. Não use seletores baseados em texto ou CSS volátil.
3. **LOGS DE CHECKPOINT:** Mantenha o padrão de `updateUI` nos testes para que o usuário veja o progresso em tempo real no overlay do Electron.

---

## Como Rodar os Testes

```bash
# Rodar uma suite específica (ex: Clientes Master)
npx playwright test tests/ui/suite_clientes_master.spec.cjs

# Rodar a suite de Estoque Master
npx playwright test tests/ui/suite_estoque_master.spec.cjs

# Rodar todos os testes automatizados em lote (workers síncronos)
npx playwright test tests/ui/ --workers=1
```

---

## 📸 Mapeamento Visual e Lista de Testes Recomendados

Para cada aba principal do ERP Lollipop, capturamos um print de tela cheia (salvo na pasta `tests/ui/screenshots/` e espelhado na pasta de artifacts da conversa) para planejar e verificar testes automatizados robustos.

### 1. Dashboard (Início)
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_dashboard.png`
* **O que faz:** Exibe painéis resumidos de vendas de hoje, faturamento do mês, ticket médio, clientes ativos, gráfico de desempenho comercial e alerta em destaque de estoque crítico.
* **Testes Existentes:**
  * Coberto parcialmente na navegação do [mapa_visual.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/mapa_visual.spec.cjs).
* **Testes Recomendados:**
  * **Verificação de Cards e Indicadores:** Validar se os 4 principais cards numéricos estão visíveis e renderizam valores monetários ou inteiros formatados.
  * **Alerta de Estoque Crítico:** Adicionar um produto com estoque abaixo do mínimo e validar se ele aparece imediatamente na listagem de alertas do Dashboard.

### 2. Frente de Caixa (PDV)
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_pdv.png`
* **O que faz:** Ambiente operacional de vendas, abertura/fechamento manual de caixa com reconciliação financeira, sangria, suprimento e múltiplos métodos de pagamento (incluindo Vale-Troca e Cashback).
* **Testes Existentes:**
  * [suite_pdv_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_pdv_master.spec.cjs): ✅ **100% PASSOU!** (Abertura de Caixa -> Venda Completa -> Suprimento -> Fechamento Reconciliado).
* **Testes Recomendados:**
  * **Venda com Vale-Troca:** Realizar uma venda usando o saldo de Vale-Troca do cliente e validar a redução do saldo após finalizar a venda.
  * **Trava de Caixa Fechado:** Validar se o sistema bloqueia tentativas de venda caso o caixa esteja formalmente fechado.

### 3. Produtos
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_produtos.png`
* **O que faz:** Cadastro, edição e exclusão de produtos do catálogo. Contém trava de segurança para deleções acidentais e geração de SKU/Código de barras.
* **Testes Existentes:**
  * [teste_edicao_avancada.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/teste_edicao_avancada.spec.cjs): ✅ **100% PASSOU!** (Cadastro -> Busca por Nome -> Busca por Barras -> Edição de Campos).
  * [teste_delecao_produto.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/teste_delecao_produto.spec.cjs): ✅ **100% PASSOU!** (Verificação da trava de segurança por digitação de nome para habilitar deleção).
* **Testes Recomendados:**
  * **Duplicidade de Código de Barras:** Tentar cadastrar dois produtos com o mesmo código de barras e validar se o sistema exibe alerta e impede o salvamento no SQLite.

### 4. Estoque
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_estoque.png`
* **O que faz:** Monitoramento dos saldos de itens, entrada e saída manual de mercadorias, semáforo visual de criticidade (Crítico, Bom) e histórico completo.
* **Testes Existentes:**
  * [suite_estoque_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_estoque_master.spec.cjs): ✅ **100% PASSOU!** (Busca -> Entrada (+5) com regex exato -> Saída (-3) com regex exato -> Validação de histórico).
  * [teste_estoque_filtros.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/teste_estoque_filtros.spec.cjs): ✅ **100% PASSOU!** (Filtragem por status de semáforo crítico/saudável e limpeza de busca).
* **Testes Recomendados:**
  * **Exportação do Histórico:** Validar se o botão de exportar histórico de movimentações funciona (simular clique e verificar se exporta corretamente).

### 5. Clientes
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_clientes.png`
* **O que faz:** Cadastro de clientes com máscara de campos (CPF, Telefone), histórico de compras e controle financeiro de Vale-Troca e Cashback.
* **Testes Existentes:**
  * [suite_clientes_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_clientes_master.spec.cjs): ✅ **100% PASSOU!** (Cadastro -> Edição -> Vale-Troca).
  * [teste_clientes_cadastro.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/teste_clientes_cadastro.spec.cjs): ✅ **100% PASSOU!** (Validação semântica e resiliência de CPF dinâmico).
* **Testes Recomendados:**
  * **Validação de Máscaras de Input:** Tentar inserir letras nos campos de CPF e Telefone e verificar se os campos aceitam apenas formatação numérica adequada.

### 6. Fornecedores
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_fornecedores.png`
* **O que faz:** Cadastro completo de parceiros comerciais, incluindo CNPJ, Razão Social, contatos e endereço.
* **Testes Existentes:**
  * [suite_fornecedores_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_fornecedores_master.spec.cjs): ✅ **100% PASSOU!** (Criar fornecedor -> Buscar -> Editar).
* **Testes Recomendados:**
  * **Validação de CNPJ:** Testar inserção de CNPJ inválido ou duplicado e conferir a reação do validador.

### 7. Cotação de Compra
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_cotacao.png`
* **O que faz:** Gestão de pedidos e orçamentos para fornecedores. Permite criar cotações, adicionar múltiplos itens, comparar preços e atualizar o status (Rascunho, Enviada, Aprovada).
* **Testes Existentes:**
  * *Nenhum teste automatizado implementado até o momento (Módulo Pendente).*
* **Testes Recomendados:**
  * **Ciclo de Vida da Cotação:** Criar cotação rascunho -> Adicionar produtos -> Mudar status para "Aprovada" -> Validar a persistência no SQLite.
  * **Comparativo de Menor Preço:** Inserir cotações de fornecedores concorrentes e testar a identificação automática da opção de melhor custo-benefício.

### 8. Relatórios
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_relatorios.png`
* **O que faz:** Painéis gerenciais consolidados, relatórios analíticos de vendas por forma de pagamento/período e demonstrativo financeiro simplificado (DRE).
* **Testes Existentes:**
  * [suite_relatorios_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_relatorios_master.spec.cjs): ✅ **100% PASSOU!** (Auditoria de relatórios de faturamento e fluxo de caixa).
* **Testes Recomendados:**
  * **Filtro por Período Personalizado:** Selecionar datas específicas e validar se os valores somados na tabela batem com o faturamento das vendas daquele intervalo no banco.

### 9. Administração
* **Imagem de Referência:** `tests/ui/screenshots/exploracao_administracao.png`
* **O que faz:** Controle de usuários (Criar, Editar, Bloquear e Excluir), definição de cargos/perfis de acesso e backup manual do banco SQLite.
* **Testes Existentes:**
  * [suite_admin_master.spec.cjs](file:///c:/Users/jpnun/Desktop/erp_lollipop/tests/ui/suite_admin_master.spec.cjs): ✅ **100% PASSOU!** (Criar Usuário -> Bloquear Acesso -> Deletar Usuário com confirmação de diálogo).
* **Testes Recomendados:**
  * **Backup de Banco de Dados:** Simular o clique do botão de Backup e verificar se o arquivo `.db` é copiado corretamente para a pasta de destino do backup.

---

*Última atualização: 17/05/2026 — Screenshots de todas as 9 abas capturados com sucesso. Suítes de testes auditadas e 100% verdes!*  
