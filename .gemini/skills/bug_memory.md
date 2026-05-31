# 🧠 Memória de Problemas Identificados e Corrigidos (Bug Memory)

Esta base de conhecimento serve como registro histórico de bugs técnicos sutis identificados no **ERP Lollipop** e suas respectivas soluções de engenharia, prevenindo a reintrodução desses comportamentos.

---

## 🔍 1. Congelamento de Foco e Entrada de Texto em Modais (Electron/Chromium)

### Sintoma
Ao clicar no botão de edição de um atributo no modal, um campo de texto `<input>` era exibido substituindo o botão. O usuário ficava impossibilitado de digitar no campo, a menos que alternasse de janela (Alt-Tab) e retornasse ao aplicativo para destravar a entrada de texto.

### Causa Raiz
* **Perda de Foco Físico:** O botão que possuía o foco ativo no momento do clique era removido do DOM para renderizar o input. O Chromium resetava o foco ativo para o `body`.
* **In eficácia do `autoFocus` React:** O atributo `autoFocus` do React é executado imediatamente no ciclo de montagem. Se o elemento for renderizado antes que a janela do Electron atualize seu layout interno, o Chromium ignora o foco.
* **Foco travado no Electron:** O Electron perdia a sincronia do elemento ativo, bloqueando eventos de teclado para o novo input.

### Solução de Engenharia Senior
1. Evitar o uso exclusivo do atributo `autoFocus` para transições de elementos no DOM.
2. Utilizar `useRef` para referenciar o `<input>` dinâmico.
3. Disparar o foco programmaticamente dentro de um `useEffect` com um pequeno delay (`setTimeout` de 50ms). Isso garante que o elemento esteja totalmente visível e anexado ao DOM do Chromium antes do foco ser requisitado.
4. Reposicionar o cursor do mouse no final do texto para melhorar a experiência do usuário.

```typescript
const inputRef = useRef<HTMLInputElement>(null);

useEffect(() => {
  if (editingId !== null) {
    const timer = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        // Move cursor para o final
        const val = inputRef.current.value;
        inputRef.current.value = '';
        inputRef.current.value = val;
      }
    }, 50);
    return () => clearTimeout(timer);
  }
}, [editingId]);
```

---

## 🎨 2. Bordas Brancas Saturadas e Estilos Inválidos no Tailwind com Variáveis CSS

### Sintoma
Os cards e caixas do modal de atributos apresentavam bordas brancas muito fortes e com alto contraste, destoando do design dark moderno.

### Causa Raiz
* No arquivo `tailwind.config.js`, a cor da borda estava mapeada como `'border': 'var(--border)'`.
* No arquivo `src/index.css`, a variável `--border` estava definida em formato hexadecimal: `--border: #373A40;`.
* No componente, foi utilizada a classe `border-border/60`.
* **O Bug do Tailwind:** O Tailwind tenta compilar a classe de opacidade `/60` gerando a função `rgba(var(--border), 0.6)`. Como o navegador recebe `rgba(#373A40, 0.6)`, a propriedade de CSS torna-se **inválida**.
* **Comportamento do Navegador:** Ao falhar ao parsear a borda inválida, o navegador aplica a cor de borda padrão do agente de usuário (User Agent), que no modo dark costumava renderizar uma borda branca de altíssimo contraste (saturada).

### Solução de Engenharia Senior
* **Substituição por Classes Sólidas:** Remover classes com modificadores de opacidade (`/60`, `/40`) em variáveis CSS puras que contêm códigos hexadecimais.
* Usar `border-border` diretamente, que compila perfeitamente para `border-color: var(--border)`, aproveitando as cores suaves e consistentes do tema dark.

---

## ☁️ 3. Sincronização em Nuvem Tardia (Supabase) e Atraso na Atualização da UI Local

### Sintoma
Ao renomear uma categoria (ex: de `TESTE-AUTO` para `TESTE-AUTO2`), a atualização local ocorria no SQLite, mas não era refletida imediatamente no banco de dados na nuvem (Supabase), além de não atualizar a tabela principal de produtos na tela ativa (`Produtos.tsx`) após fechar os modais.

### Causa Raiz
1. **Intervalo Longo de Sync:** O agendamento da rotina `sync.sincronizarTudo()` ocorria apenas na inicialização e a cada 2 horas em background, causando um grande delay para atualizações remotas na nuvem.
2. **Falta de Gatilho de Mutação:** O processo do Electron principal (`main.cjs`) não disparava a sincronização ativamente ao receber IPCs de mutação bem-sucedidos (criação, edição e exclusão de produtos e atributos).
3. **Ausência de Refresh na UI:** A listagem de produtos (`Produtos.tsx`) carregava os produtos no `useEffect` de montagem inicial. Quando o usuário abria o modal de edição de atributos e alterava uma categoria, as atualizações locais do SQLite ocorriam em cascata, mas o fechamento simples do modal não recarregava o estado da tabela principal.

### Solução de Engenharia Senior
1. **Sincronização Otimista em Background:** Criamos uma função utilitária `dispararSyncOtimista()` no processo principal do Electron (`main.cjs`). Ela executa `sync.sincronizarTudo()` de forma totalmente assíncrona (sem travar o IPC principal do renderer) imediatamente após qualquer mutação bem-sucedida (IPCs de criar, atualizar ou deletar produtos e atributos).
2. **Atualização Reativa de UI:** Atualizamos o handler `onClose` do `ProdutoModal` na página principal de listagem (`Produtos.tsx`) para chamar `loadProdutos()` ao fechar. Isso força a UI a ler o SQLite local atualizado em cascata e renderizar imediatamente a categoria renomeada na tabela sem atrasos.

---

## 🩹 4. Inconsistência de Atributos Órfãos / Não Listados (Auto-Cura de Banco de Dados)

### Sintoma
Alguns produtos apresentavam categorias órfãs (ex: `CAT-EXCL-1779033062438`) que não constavam de forma alguma na lista do "Gerenciador de Atributos". Isso impedia que tais atributos fossem devidamente renomeados, alterados ou excluídos no fluxo convencional.

### Causa Raiz
* **Remoção de Vínculo Lógico / Sementes de Teste:** O banco de dados local SQLite ou a nuvem Supabase possuíam produtos cadastrados com nomes de atributos (categorias, marcas, cores e tamanhos) cujos registros correspondentes nas tabelas de controle de atributos haviam sido excluídos ou nunca foram criados em sementes de testes automatizados ou importações truncadas.
* **Orfanato Relacional:** O produto mantinha uma string de categoria (como `CAT-EXCL-1779033062438`), mas o ID original da categoria já não constava na tabela `categorias`, criando uma inconsistência de catálogo.

### Solução de Engenharia Senior
* **Auto-Cura Transacional no Bootloader (`electron/database.cjs`):** Implementamos a rotina `autoCorrigirAtributosOrfaos()` executada transacionalmente em SQLite assim que o banco de dados é inicializado na inicialização do Electron.
* A rotina varre os produtos ativos em busca de quaisquer categorias, marcas, cores e tamanhos únicos utilizados que estejam ausentes nas respectivas tabelas de parametrização de atributos (`categorias`, `marcas`, `cores`, `tamanhos`).
* Qualquer atributo órfão é recriado de forma automática e silenciosa em sua tabela correspondente.
* **Resultado:** Os atributos reaparecem no "Gerenciador de Atributos", permitindo que o usuário os gerencie normalmente e regularize a base de dados em definitivo sem precisar de scripts de banco de dados externos.


---

## ☁️ 5. Falha de Sincronização Imediata de Novos Atributos com o Banco de Dados Online (Supabase)

### Sintoma
Novos atributos (categorias, marcas, cores e tamanhos) criados a partir do fluxo de importação e cadastro em lote de produtos não eram sincronizados imediatamente com o banco de dados online (Supabase). Isso causava inconsistências de sincronização e perda de dados temporária em outros terminais que dependiam do catálogo sincronizado, necessitando de uma sincronização manual ou posterior.

### Causa Raiz
* **Persistência Puramente Volátil no Frontend:** Anteriormente, o componente `CadastroLoteModal` apenas adicionava as strings criadas no estado React local temporário da tela de lote, sem persistir na base de dados SQLite local ativa.
* **Falta de Gatilho de Sincronização em Nuvem (Supabase):** Por não executar a gravação formal via IPC, o módulo do Electron principal não disparava a rotina otimista de sincronização com a nuvem, deixando de verificar o status da internet e replicar imediatamente os dados de catálogo no Supabase.

### Solução de Engenharia Sênior
* **Gravação via IPC e Sincronização Otimista**: Substituímos a adição local do estado por chamadas IPC formais (`categorias:criar`, `marcas:criar`, etc.). O backend valida a operação local e, possuindo conectividade com a internet, dispara a sincronização otimista imediata (`dispararSyncOtimista()`), replicando o catálogo em tempo real no Supabase.
* **Garantia de Sincronização em Nuvem**: Sempre garanta que mutações de catálogo disparem gatilhos que verifiquem a internet e sincronizem imediatamente com o Supabase, mantendo a consistência offline-first sem prejudicar a responsividade local.

---

*Link de referência:* [Regras do Desenvolvedor Sênior](file:///c:/Users/jpnun/Desktop/erp_lollipop/.gemini/skills/agent_senior_developer.md)

