# Roteiro Técnico de Apresentação — brisafólio (Hackathon)

Objetivo: contar a história completa da aplicação de forma técnica, direta e sem enrolação (~3 minutos).

---

## 1. O Problema (20s)
- **Gargalo de gente:** gestores não têm visão única de quem está em qual projeto, qual papel exerce, qual o status dos sistemas e se alguém passou de **100%** de carga.
- A informação ficava espalhada entre planilhas, tasks e links.

## 2. A Solução (20s)
- **brisafólio**: plataforma de portfólio e capacidade exclusiva do gestor, unindo **planilha editável**, **tasks por projeto**, **sistemas integrados**, **resumo semanal do gestor** e **dashboard interativo** em uma só aplicação com **regra rígida de 100%**.

## 3. Arquitetura & Decisões Técnicas (45s)
- **Frontend:** React + TypeScript + Vite (build rápido e tipagem estática protegendo regras de domínio).
- **UI & Temas:** Tailwind CSS v4 com variáveis semânticas controlando **modo claro/escuro** e **acessibilidade** em tempo real (`Alt + A`, `Atkinson Hyperlegible`, alto contraste, foco forte, guia de leitura, `aria-live`, skip-link).
- **i18n:** Context API com suporte nativo a **PT-BR / EN / ES**.
- **Analytics:** Recharts com filtros cruzados, clique em barras/fatias e exportação **CSV**.
- **Dados:** `localStorage` versionado + backup/restore **JSON** para demo imediata, e modelagem **PostgreSQL pronta** em `database/schema.sql` com **trigger SQL** (`enforce_max_member_allocation`) e views analíticas (`vw_member_capacity`, `vw_project_capacity`).
- *(Justificativas completas registradas em `docs/ADR.md`.)*

## 4. Demo ao Vivo — Roteiro (90s)
1. **Visão Geral:** mostrar o alerta automático de quem está próximo/no limite de 100% e os links diretos de sistemas.
2. **Central do Gestor (tela única):**
   - Alterar um percentual direto na **planilha** e tentar passar de 100% (mostrar o bloqueio imediato).
   - Clicar em **Mover integrante** e transferir dedicação de um projeto para outro em 1 clique.
   - Criar e avançar uma **task** e alterar o **status** de um projeto e sistema inline.
   - Alternar **Edição Gestor ↔ Somente Consulta** (portfólio restrito ao gestor).
3. **Dashboard:** filtrar por grupo/cargo/status, clicar em uma barra para abrir o perfil do integrante e exportar **CSV**.
4. **Acessibilidade / Tema / Idioma:** trocar `PT → EN`, ativar **Modo Escuro** e abrir `Alt + A` para demonstrar leitura confortável / alto contraste.

## 5. Próximo Passo Técnico (15s)
- Conectar a camada de estado a uma API REST/Node consumindo o `database/schema.sql` já pronto em PostgreSQL e adicionar autenticação corporativa (SSO/RBAC) para o perfil de gestor.
