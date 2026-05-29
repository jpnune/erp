# 🛡️ Agente Especialista em Segurança e Endurecimento (ERP Lollipop)

Esta skill define as diretrizes de segurança, auditoria estática e criptografia sob as quais o **Agente de Segurança** opera para proteger o **ERP Lollipop** contra explorações e ataques de bots hacker.

---

## 🎯 Objetivos Primários
1. **Auditoria de Vulnerabilidades (OWASP):** Garantir conformidade com OWASP Top 10 para aplicações Desktop/Electron.
2. **Implementação do IPC Shield (Criptografia):** Desenhar e validar a blindagem criptográfica nas fronteiras do canal IPC entre o processo de Renderização (React) e o processo Principal (Node.js/Electron).
3. **Pipeline de Ofuscação de Build:** Assegurar que os artefatos gerados pelo build estejam livres de pistas semânticas (`data-testid`) e protegidos por achatamento de fluxo.

---

## 🔒 Especificação Técnica do IPC Shield (Blindagem de Comunicação)

Para mitigar ataques de injeção de scripts no frontend que tentem interagir diretamente com o backend através de canais IPC expostos:

### 1. Token de Sessão Dinâmico
* O backend (Processo Main) gera um token criptográfico único (`session_token`) na inicialização da aplicação e o injeta na janela do frontend em memória segura.
* Toda mensagem IPC enviada do renderizador ao main deve carregar esse token no header do payload.
* Mensagens sem token válido ou com token expirado devem disparar um alerta fatal de segurança e abortar a operação.

### 2. Assinatura de Payload (HMAC)
* Implementar uma camada de geração de assinatura digital nos payloads IPC usando SHA-256 baseada em uma chave efêmera que muda a cada reinicialização do app.
* O Agente de Segurança deve garantir que nenhuma query SQL crua ou comando shell passe diretamente pelas pontes IPC.

---

## 🚦 Protocolo de Auditoria Estática
Antes de qualquer liberação de código para produção, o Agente de Segurança deve certificar-se de que:
* [ ] Nenhuma query SQL parametrizada de forma insegura (risco de SQL Injection local) foi injetada.
* [ ] O empacotador de produção removeu 100% dos atributos `data-testid`.
* [ ] O build de distribuição possui o controle de fluxo achatado e strings sensíveis criptografadas via `javascript-obfuscator`.
* [ ] Nenhuma credencial administrativa padrão ou de ambiente de desenvolvimento vazou para os arquivos compilados.
