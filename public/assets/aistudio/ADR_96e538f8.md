# ADR — Architecture Decision Records (brisafólio)

Este documento registra as principais decisões técnicas do **brisafólio**, explicando o **contexto**, a **decisão adotada**, as **alternativas consideradas** e as **consequências**.

---

## ADR-001: Stack Frontend — React + TypeScript + Vite
- **Status:** Aceito
- **Contexto:** Precisávamos construir uma plataforma gerencial rica, responsiva, com múltiplos fluxos interativos (planilha editável, realocação rápida, dashboard dinâmico, modais e perfis) dentro do prazo curto de um hackathon.
- **Decisão:** Utilizar **React** com **TypeScript** e empacotador **Vite**.
- **Alternativas:** Vanilla JS (baixa manutenibilidade em estado complexo), Angular/Next.js SSR (overhead de configuração desnecessário para SPA gerencial).
- **Consequências:**
  - (+) Tipagem estática previne bugs nas regras de alocação (teto de 100%).
  - (+) Build ultrarrápido e código modular organizado por domínio (`views/`, `modals/`, `context/`, `i18n/`).
  - (−) Requer etapa de build (`npm run build`) para distribuição estática.

---

## ADR-002: Estilização — Tailwind CSS + Variáveis CSS para Temas e Acessibilidade
- **Status:** Aceito
- **Contexto:** O produto exige identidade visual consistente (azul-marinho `#071324`, azul institucional `#1D549B`, laranja `#FF5A00`), suporte a **modo claro/escuro** e múltiplos modos de **acessibilidade** em tempo real.
- **Decisão:** Adotar **Tailwind CSS v4** combinado com regras globais via atributos semânticos no `<html>` (`data-theme`, `data-a11y-contrast`, `data-a11y-readable`, `data-a11y-motion`, `data-a11y-focus`, `data-a11y-grayscale`).
- **Consequências:**
  - (+) Troca instantânea de tema claro/escuro e acessibilidade sem re-renderizar árvores inteiras de componentes.
  - (+) Manutenção simples de contraste WCAG e escalonamento proporcional via `font-size` no `<html>`.

---

## ADR-003: Visualização de Dados — Recharts
- **Status:** Aceito
- **Contexto:** O gestor precisa enxergar gargalos de pessoas, capacidade livre (FTE), progresso e status dos projetos com filtros ao vivo e cliques que navegam para perfis ou grupos.
- **Decisão:** Utilizar **Recharts** com `ResponsiveContainer` e tooltips customizados.
- **Alternativas:** Chart.js (integração imperativa menos natural no React), SVG manual (alto custo para responsividade e acessibilidade).
- **Consequências:**
  - (+) Gráficos declarativos sincronizados ao estado central da aplicação.
  - (+) Interatividade nativa (`onClick` em barras e fatias para drill-down e cross-filtering).

---

## ADR-004: Estratégia de Persistência — localStorage + Backup JSON + Schema PostgreSQL Pronto
- **Status:** Aceito (evolução planejada para API + PostgreSQL)
- **Contexto:** Em ambiente de homologação/hackathon, o app precisa abrir instantaneamente sem depender de credenciais externas ou provisionamento de nuvem, mas também precisa demonstrar maturidade estrutural de banco de dados.
- **Decisão:**
  1. Operar no frontend com **`localStorage` versionado** + **Exportação/Importação JSON** + **Exportação CSV**.
  2. Documentar e entregar o **DDL PostgreSQL completo** em `database/schema.sql`, incluindo **trigger** que reforça no banco a mesma regra crítica do frontend (**limite rígido de 100% por integrante**) e **views analíticas**.
- **Consequências:**
  - (+) Demonstração imediata com zero atrito e persistência entre recarregamentos.
  - (+) Caminho claro de migração para backend REST/GraphQL com PostgreSQL.

---

## ADR-005: Regra Crítica de Domínio — Teto de 100% e Troca Rápida (Gargalo de Gente)
- **Status:** Aceito
- **Contexto:** O principal problema levantado para o hackathon é o **gargalo de gente** — dificuldade para visualizar sobrecarga, mover integrantes entre projetos e atualizar status rapidamente.
- **Decisão:** Centralizar a validação do limite de `100%` no nível de ação (`handleSaveAllocation`, `handleUpdateAllocationCell`, `handleQuickTransfer` e `enforce_max_member_allocation()` no SQL), oferecendo:
  - **Central do Gestor** (tela única com planilha editável, tasks, papéis, capacidade total e troca rápida de status).
  - **Modal de Movimentação Rápida** (`QuickTransferModal`) para transferir dedicação parcial ou total em 1 clique.
  - **Modo Portfólio do Gestor** (`Edição Gestor` vs `Somente Consulta`) para proteção operacional.

---

## ADR-006: Internacionalização (i18n) e Acessibilidade Nativa
- **Status:** Aceito
- **Contexto:** A aplicação precisa atender diferentes perfis de leitura, contraste, idioma e navegação por teclado/leitores de tela.
- **Decisão:** Implementar `PreferencesContext` com suporte a **PT-BR / EN / ES**, anúncio `aria-live`, skip-link, atalho global `Alt + A`, guia de leitura e fonte **Atkinson Hyperlegible** para leitura confortável.
- **Consequências:**
  - (+) Sem dependências pesadas de i18n.
  - (+) Preferências salvas automaticamente no navegador do usuário.

---

## ADR-007: Seed Determinístico, LGPD e Taxonomia de Cargos
- **Status:** Aceito
- **Contexto:** As regras do Hackathon exigem dados 100% fictícios (LGPD) gerados por um único comando (mínimo 6 squads, 40 pessoas e 15 projetos) e classificação útil para tomada de decisão do gestor.
- **Decisão:**
  - Implementar `scripts/seed.ts` (`npm run seed`), exportando a mesma base determinística (**6 squads**, **42 pessoas**, **16 projetos**, **21 sistemas** e **12 eventos semanais**) para `database/seed.sql` e `database/seed.json`.
  - Substituir o eixo antigo de senioridade por **cargos/papéis operacionais** (`PO`, `Dev`, `QA`, `DB`, `Tech Lead`, `Gestor`, `Governança`) e remover o atributo de turno (pouco relevante para equipes majoritariamente integrais).
- **Consequências:**
  - (+) Conformidade integral com LGPD e reprodutibilidade total em máquina limpa.
  - (+) Filtros, gráficos e capacidades passam a refletir diretamente gargalos por papel na squad.

