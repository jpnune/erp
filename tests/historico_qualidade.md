# Histórico de Qualidade - ERP Lollipop

Abaixo está o registro de todos os testes automatizados realizados e seu status atual.

## 🛡️ Suite de Segurança (E2E)
| Teste | Status | Data | Observação |
| :--- | :--- | :--- | :--- |
| **01 - Login Administrativo** | ✅ PASSOU | 16/05/2026 | Valida entrada com credenciais padrão. |
| **02 - Bloqueio e Senha Mestra** | ✅ PASSOU | 16/05/2026 | Valida bloqueio após 3 erros e bypass via `lollipop99`. |
| **03 - Proteção de Configurações** | ✅ PASSOU | 16/05/2026 | Valida modal de segurança ("123") e alteração de e-mail. |

## 🚀 Próximos Testes (Fila)
- [ ] Integração real de E-mail (Nodemailer) quando a Senha Mestra for usada.
- [ ] Persistência de novas senhas mestras após alteração nas configurações.
- [ ] Fluxo de PDV (Frente de Caixa) com abertura e fechamento.

---
*Nota: Todos os testes antigos devem permanecer funcionando ao adicionar novos.*
