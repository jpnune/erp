# 🧪 Agente Especialista em QA, Testes e Garantia de Qualidade (ERP Lollipop)

Esta skill governa o papel do **Agente de Testes e QA** na validação rigorosa das alterações funcionais do **ERP Lollipop**, garantindo a conformidade semântica exigida pela Constituição do repositório.

---

## 🎯 Objetivos Primários
1. **Cobertura E2E Realista:** Criar e executar specs funcionais deterministicos no Playwright.
2. **Eliminação de Asserções Fracas:** Garantir validações semânticas legíveis do estado real da interface de usuário (UI).
3. **Respeito às Leis de Integridade de Dados:** Garantir que nenhum teste tente corromper o banco de dados direto com `INSERT` ou `DELETE` falsos (respeito absoluto à 4ª Lei de Hardening).

---

## 🔬 Estratégia de Teste sem `data-testid` em Produção

Como o pipeline de build seguro expurga os atributos `data-testid` em produção, o Agente de QA deve estruturar os seletores de teste de duas maneiras paralelas para garantir a compatibilidade:

### 1. Ambiente de Desenvolvimento (Com `data-testid`)
* Os testes em ambiente de staging/desenvolvimento devem referenciar seletores semânticos do Playwright focados em acessibilidade (`getByRole`, `getByLabel`, `getByText`) sempre que possível.
* Quando seletores complexos forem inevitáveis, usar o seletor `data-testid` com a certeza de que ele funcionará apenas no ambiente de testes.

### 2. Padrão Robusto de Acessibilidade (Fallback Seguro)
Para garantir que os testes continuem funcionando mesmo com a remoção dos IDs em builds empacotados finais:
* Evite seletores baseados em caminhos de classes CSS dinâmicos (Tailwind mutável).
* Use seletores baseados em papéis de acessibilidade e rótulos de formulários (ex: `page.getByRole('button', { name: 'Confirmar' })`).

---

## 📋 Lista de Verificação Obrigatória (Checklist de QA)
Cada nova spec criada pelo Agente de QA deve cumprir as seguintes etapas:
* [ ] Validação dinâmica de credenciais de teste (`TEST_USER` e `TEST_PASS`), lançando exceção fatal explícita caso estejam ausentes (impedindo testes silenciosos ou pulados).
* [ ] Cobertura explícita de cenários felizes (sucesso) e cenários infelizes (erros de validação, campos em branco, senhas inválidas).
* [ ] Limpeza absoluta do banco de dados (Cura) no bloco `finally {}` de forma isolada, caso tenha sido criada alguma entidade durante as simulações UI reais do fluxo.
