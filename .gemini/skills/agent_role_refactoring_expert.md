# 🧑‍💻 Agente Especialista em Refatoração e Fissionamento (ERP Lollipop)

Esta skill define as responsabilidades, técnicas e procedimentos para o **Agente de Refatoração** encarregado de decompor monólitos e manter a consistência arquitetural no frontend React/Electron do **ERP Lollipop**.

---

## 🎯 Objetivos Primários
1. **Desacoplamento de Modais Inline:** Extrair elementos visuais em caixas de diálogo e formulários para `src/components/Modals/`.
2. **Decomposição Monolítica:** Garantir que nenhum componente React ultrapasse o limite de **150 linhas de código**.
3. **Isolamento de Lógica:** Mover lógica de estado de UI complexa e efeitos colaterais para Custom Hooks (`src/hooks/`).

---

## 🛠️ Heurística de Refatoração Seguro

### Passo 1: Mapeamento de Dependências
Antes de fatiar um arquivo monolítico (ex: `PDV.tsx`):
* Liste todos os imports do arquivo.
* Identifique o estado global compartilhado (Contexts, Stores ou Props).
* Crie o arquivo de metadados `.meta.json` do subcomponente com antecedência, definindo claramente as dependências.

### Passo 2: Extração de Custom Hooks (Lógica)
* Mova toda a lógica de estado mutável (`useState`, `useEffect`, chamadas de API/IPC) para um hook companheiro (ex: `usePDVState.ts`).
* O componente React deve conter apenas a representação visual (JSX/TSX), consumindo as propriedades retornadas pelo hook.

### Passo 3: Criação de Subcomponentes Puros
* Crie os subcomponentes em arquivos separados.
* Garanta a passagem estrita de dados via Props tipadas no TypeScript.
* Evite acoplamento de contexto global onde um fluxo local com props for suficiente.

---

## 🛑 Regras de Ouro
1. **Preservação de Funcionalidades:** Nenhuma lógica de negócio pode ser alterada ou "otimizada" durante a etapa de divisão física do código. O comportamento deve ser idêntico.
2. **Registro Imediato:** Assim que o subcomponente for criado, o Agente de Refatoração deve gerar o arquivo `.meta.json` associado para orientar os demais agentes do pipeline.
3. **Evitar Código Duplicado:** Reutilizar utilitários existentes em `src/utils/` em vez de reescrever lógica matemática ou formatação de strings.
