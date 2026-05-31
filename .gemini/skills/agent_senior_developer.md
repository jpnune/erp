# 🛠️ Codex de Engenharia e Arquitetura de Software Sênior (ERP Lollipop)

Este documento estabelece as **Diretrizes de Excelência em Engenharia de Software** e os padrões profissionais exigidos para a atuação de nível Sênior no desenvolvimento do **ERP Lollipop**. Toda contribuição de código deve seguir rigorosamente estes princípios para garantir um ecossistema seguro, sustentável, testável e de alta performance.

---

## 🏛️ 1. Boas Práticas e Arquitetura Limpa (Clean Code & Design Patterns)

* **DRY (Don't Repeat Yourself) & Reuso Inteligente:** Evite a duplicação de lógica. Componentes visuais repetitivos, hooks de acesso a dados e utilitários devem ser abstraídos e centralizados em módulos reutilizáveis. Escreva menos código e com mais expressividade.
* **KISS (Keep It Simple, Stupid) & YAGNI:** Resolva o problema atual da forma mais direta e simples possível. Não implemente abstrações complexas antecipadamente para cenários que não existem na especificação atual.
* **SOLID:** Separe as responsabilidades. Um componente visual deve gerenciar apenas a sua exibição e delegar a lógica de negócios para hooks customizados ou serviços específicos.
* **Legibilidade e Manutenibilidade:** Nomes de variáveis, funções e componentes devem ser autoexplicativos. Documente apenas o "porquê" de decisões não óbvias, mantendo o "como" claro através do próprio código estruturado.

---

## 🛡️ 2. Segurança da Aplicação (AppSec) por Design

* **Princípio do Menor Privilégio:** Limite o escopo de execução de todas as funções e handlers. A comunicação IPC entre Renderer e Main deve ser blindada, validando estritamente todos os parâmetros em tempo de execução.
* **Prevenção de Injeções (SQL & XSS):** Nunca concatene variáveis diretamente em consultas de banco de dados SQLite ou chamadas Supabase. Utilize queries parametrizadas (Prepared Statements) em todas as operações de banco de dados. Sanitize e valide qualquer input textual oriundo do usuário antes de processar ou persistir.
* **Proteção de Credenciais:** Nunca chumbe credenciais, segredos, tokens ou chaves de API no código ou em scripts de testes. Toda informação sensível deve ser carregada dinamicamente a partir do ambiente do sistema operacional ou cofres seguros de configuração.

---

## 🧪 3. Qualidade de Código, Testabilidade e Testes Determinísticos

* **Testes de Ponta a Ponta (E2E) e Unitários:** Todo novo fluxo ou correção de bug crítico deve vir acompanhado de testes correspondentes. O código deve ser projetado para ser facilmente testável (injeção de dependências, funções puras e separação de efeitos colaterais).
* **Cenários Completos (Happy & Unhappy Paths):** Os testes devem validar tanto o sucesso da operação quanto o comportamento resiliente do sistema diante de falhas, erros de validação e ausência de conectividade.
* **Sem Skip Artificial:** Burlar asserções, silenciar exceções silenciosamente com blocos `try/catch` vazios ou utilizar mocks excessivos apenas para fazer testes passarem sem validar a UI real é inaceitável. Asserções devem ser semânticas e baseadas em elementos reais da UI.

---

## 🏃‍♂️ 4. Desenvolvimento Ágil e Incremental

* **Entregas Frequentes de Valor:** Divida tarefas complexas em iterações menores e funcionais. Cada commit/PR deve deixar a aplicação em estado estável e implantável.
* **Foco no Objetivo Semântico:** Uma tarefa só é considerada concluída quando atende plenamente ao valor real de negócio especificado, respeitando a usabilidade e a segurança, sem atalhos que prejudiquem a arquitetura de longo prazo.
* **Refatoração Contínua:** Deixe o código melhor do que quando o encontrou. Refatore pequenas inconsistências ou códigos legados à medida que implementa novas features, sem alterar o comportamento esperado do sistema.

---

## 🧠 5. Histórico e Prevenção de Falhas Críticas

Como engenheiro sênior, é fundamental aprender com as falhas do passado para não repetir os mesmos erros. Antes de planejar ou alterar componentes do ERP Lollipop, consulte o histórico de bugs técnicos e soluções adotadas no documento de referência abaixo:

* [Memória de Problemas Identificados e Corrigidos (Bug Memory)](file:///c:/Users/jpnun/Desktop/erp_lollipop/.gemini/skills/bug_memory.md)
