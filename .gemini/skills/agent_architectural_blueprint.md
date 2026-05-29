# 📐 Blueprint de Arquitetura Otimizada para Agentes de IA e Blindagem de Produção (ERP Lollipop)

Este documento é a diretriz mestre que rege a organização do código, a estrutura de diretórios e o protocolo de desenvolvimento do **ERP Lollipop**. Toda e qualquer alteração, refatoração ou criação de código por agentes de IA neste repositório deve obrigatoriamente obedecer a este guia, garantindo previsibilidade de leitura pelas IAs e segurança contra bots atacantes.

---

## 🧭 1. Princípios Fundamentais da Arquitetura

A arquitetura baseia-se em uma divisão clara de propósitos:
1. **Camada de Desenvolvimento (Semântica Máxima):** Projetada para que agentes de IA naveguem, compreendam e alterem o código sem risco de alucinação ou estouro de contexto.
2. **Camada de Produção/Distribuição (Entropia Máxima):** Totalmente hostil a ataques de bots engenheiros reversos, utilizando ofuscação profunda, expurgo de identificadores de testes e criptografia.

---

## 🛠️ 2. Regras de Código para Agentes de Desenvolvimento

### Regra 1: Micro-Arquivos e Limite de 150 Linhas (Single Responsibility)
* Nenhum arquivo de componente visual (`.tsx`), lógica (`.ts`), hook ou utilitário deve exceder **150 linhas de código**.
* Caso um componente comece a crescer, ele deve ser imediatamente quebrado e refatorado em subcomponentes menores ou hooks de lógica isolada.
* **Por que:** Evita a sobrecarga do contexto da IA e minimiza erros de edição e revisão de código.

### Regra 2: O Padrão de Arquivos de Metadados (`.meta.json`)
* Cada componente de tela principal ou modal complexo em `src/` deve vir acompanhado de um arquivo `.meta.json` correspondente no mesmo diretório.
* Este arquivo deve descrever o papel do componente, suas dependências diretas, sinais de IPC que dispara e restrições de acesso.
* **Exemplo de formato para `MeuComponente.meta.json`:**
  ```json
  {
    "componentName": "MeuComponente",
    "type": "Modal | Page | Widget",
    "responsibilities": ["Descrição concisa da finalidade do componente"],
    "dependencies": ["src/hooks/useMeuHook.ts"],
    "securityConstraints": {
      "requiresAuth": true,
      "rolesAllowed": ["operator", "manager"],
      "ipcSignals": ["db:acao-especifica"]
    },
    "testSpecs": ["tests/ui/meu_componente.spec.cjs"]
  }
  ```

### Regra 3: Contratos Rígidos de Dados (Zod / TypeScript Estrito)
* Nenhuma mensagem IPC, resposta de banco de dados ou payload de formulário pode circular sem uma validação explícita de runtime (ex: **Zod** ou **TypeScript estrito**).
* **Por que:** Permite que agentes de teste e desenvolvimento saibam exatamente os formatos de dados aceitos, reduzindo testes manuais e quebras silenciosas.

### Regra 4: Divisão Físico-Semântica de Modais
* Modais de negócios complexos (cadastro, edição, configurações) **não podem** ser codificados de forma inline dentro de páginas monolíticas.
* Todos devem ser criados em `src/components/Modals/` como componentes independentes.

---

## 🔒 3. Regras de Compilação (Blindagem contra Bots Hackers)

Durante o processo de build de produção (`npm run build`), o código deve passar pelo seguinte pipeline automático de endurecimento:
1. **Expurgo de Identificadores de Testes:** Todas as propriedades `data-testid` ou de depuração usadas por agentes de teste devem ser completamente deletadas do código HTML compilado.
2. **Achatamento de Fluxo de Controle (Control Flow Flattening):** O código JavaScript compilado deve ser reestruturado dinamicamente por ferramentas de ofuscação (como `javascript-obfuscator`), embaralhando condicionais e laços de repetição.
3. **Ofuscação e Renomeação de Globais:** Todas as variáveis, funções e nomes de componentes internos devem ser transformados em hashes hexadecimais aleatórios sem sentido semântico (ex: `_0x1b4f`).

---

## 📝 4. Protocolo de Execução Incremental em Micropassos (Para IAs)

Para garantir que o agente de IA nunca perca o foco ou cometa erros em grandes blocos de código, o desenvolvimento deve ser fatiado em **ciclos de microexecução de 5 etapas**:

```mermaid
graph TD
    A[Etapa 1: Leitura do Contexto e .meta.json] --> B[Etapa 2: Planejamento do Micro-Escopo]
    B --> C[Etapa 3: Alteração Focalizada < 50 linhas]
    C --> D[Etapa 4: Validação Funcional e Execução de Testes]
    D --> E[Etapa 5: Atualização dos Metadados .meta.json]
```

### Protocolo de Execução:
1. **Etapa 1 — Leitura Concentrada:** Ler apenas o arquivo específico de alteração e seu respectivo `.meta.json` antes de planejar.
2. **Etapa 2 — Micro-Planejamento:** Declarar no chat a alteração cirúrgica que será feita (com limite máximo sugerido de 50 linhas modificadas por turno).
3. **Etapa 3 — Escrita Precisa:** Efetuar a modificação de código sem mexer em nenhuma outra responsabilidade periférica do arquivo.
4. **Etapa 4 — Validação Estrita:** Executar os testes automatizados daquele componente para assegurar que nenhuma regressão ocorreu.
5. **Etapa 5 — Registro de Metadados:** Se a interface de dados ou as dependências mudaram, o agente deve atualizar o arquivo `.meta.json` antes de encerrar o turno.

---

*Nota: Qualquer desvio das regras descritas neste Blueprint será considerado uma burla de segurança e o código será rejeitado no processo de auditoria cruzada.*
