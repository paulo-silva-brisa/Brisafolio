# brisafólio — Portfólio de Squads, Capacidade & Central do Gestor

> **Hackathon · Jovens Aprendizes** (Kickoff: 21 dez. 2026 · Entrega: 6 jan. 2027, 23h59 · Banca: 8 jan. 2027)
>
> Plataforma executiva para responder à pergunta central do gestor:
> **"Quem está em qual squad, trabalhando em quê, e onde há gargalo de gente?"**

---

## 1. Equipe & Papéis (Autogestão)

Conforme as regras do Hackathon (3 a 5 aprendizes por equipe, sem líder indicado pela empresa), preencha os papéis definidos pela equipe antes da entrega:

| Integrante | Papel na equipe | Principais responsabilidades |
| :--- | :--- | :--- |
| _Preencher nome 1_ | PO (Product Owner) | Priorização do MVP, validação de critérios e roteiro da banca |
| _Preencher nome 2_ | Tech Lead | Arquitetura, revisão de código, ADR e regra de teto de 100% |
| _Preencher nome 3_ | Dev Frontend | Telas, formulários com validação, acessibilidade e responsividade |
| _Preencher nome 4_ | Dev Dados / Seed | Script `npm run seed`, schema SQL e integridade dos dados fictícios |
| _Preencher nome 5_ | QA | Testes dos fluxos CRUD, filtros, seed e máquina limpa |

---

## 2. Checklist do MVP Obrigatório (01–07)

| Código | Requisito | Status | Onde encontrar na aplicação |
| :---: | :--- | :---: | :--- |
| **01** | **Cadastros (CRUD)** de squads, pessoas e projetos com validação de campos | ✅ | Abas **Squads**, **Integrantes** (`+ Novo integrante`, edição e exclusão) e **Projetos** (prioridade, prazos, status e sistemas) |
| **02** | **Alocação** com percentual e bloqueio automático acima de **100%** por pessoa | ✅ | Modal **Ajustar alocação**, **Central do Gestor**, **Mover integrante** e trigger SQL `trg_enforce_max_allocation` |
| **03** | **Portfólio** com todas as squads, membros, status e projetos | ✅ | Aba **Squads** (`Ativa` / `Pausada` / `Encerrada`, líder, time completo e projetos) |
| **04** | **Detalhe da squad** com membros, papéis, cargos, projetos e capacidade total | ✅ | Clique em qualquer squad → **Visão Geral**, **Time completo**, **Projetos** e **Sistemas** |
| **05** | **Busca e filtros** por squad, papel, habilidade e status do projeto | ✅ | Abas **Integrantes** (squad, papel, habilidade, cargo: PO/Dev/QA/DB/Tech Lead/Gestor/Governança, sem alocação), **Projetos** (status, prazo, grupo) e **Dashboard** |
| **06** | **Dashboard** com total de pessoas, squads, projetos por status e pessoas sem alocação | ✅ | Abas **Visão Geral** e **Dashboard** (KPI clicável **Sem alocação (0%)**, gráficos e exportação CSV) |
| **07** | **Seed em 1 comando** (mín. 6 squads, 40 pessoas, 15 projetos) | ✅ | `npm run seed` gera **6 squads**, **42 pessoas** (4 sem alocação), **21 sistemas** e **16 projetos** |

---

## 3. Como rodar localmente (máquina limpa)

Sem serviços pagos e sem nuvem obrigatória.

### Pré-requisitos
- **Node.js 18+** e **npm**

### Passo a passo
```bash
# 1. Instalar dependências
npm install

# 2. (Opcional) Regerar os artefatos de seed fictício (SQL + JSON)
npm run seed

# 3. Subir ambiente de desenvolvimento (acesse http://localhost:3000)
npm run dev

# 4. Validar tipos TypeScript
npm run lint

# 5. Gerar build de produção
npm run build
```

> **Sobre o seed:** ao abrir `http://localhost:3000` pela primeira vez (ou clicar em **Restaurar dados iniciais** no topo), o **brisafólio** carrega automaticamente **6 squads, 42 pessoas e 16 projetos** 100% fictícios em `localStorage`. O comando `npm run seed` exporta a mesma base determinística para `database/seed.sql` (opcionalmente aplicável no PostgreSQL após `database/schema.sql`) e `database/seed.json` (importável pelo botão de backup).

---

## 4. LGPD & Dados 100% Fictícios

- Todos os nomes, e-mails (`@exemplo.com.br`), matrículas, fotos (avatares gerados por iniciais), projetos e unidades são **100% fictícios**.
- Nenhum dado real de colaborador (nome, e-mail, CPF ou foto) é armazenado ou exigido pela aplicação.
- A persistência ocorre localmente no navegador (`localStorage`) com suporte a **Exportação/Importação JSON**.

---

## 5. Marcos do Hackathon

- **21 dez. 2026** — Kickoff e formação das equipes
- **6 jan. 2027 (23h59)** — Prazo final e congelamento de código
- **8 jan. 2027** — Apresentação para a banca

---

## 6. Estrutura do repositório

```text
├── database/
│   ├── schema.sql            # DDL PostgreSQL completo (enums, tabelas, trigger 100%, views)
│   ├── seed.sql              # Gerado por `npm run seed` (6 squads, 42 pessoas, 16 projetos)
│   └── seed.json             # Gerado por `npm run seed` (compatível com Importar JSON)
├── docs/
│   ├── ADR.md                # Decisões arquiteturais (stack, dados, UX, regras)
│   └── APRESENTACAO.md       # Roteiro técnico para apresentação na banca
├── scripts/
│   └── seed.ts               # Script determinístico de geração do seed (`npm run seed`)
├── public/assets/            # Logo oficial brisafólio e ativos estáticos
├── src/
│   ├── components/
│   │   ├── modals/           # Modais (Novo Integrante, Editar Perfil, Alocação, Projeto, Grupo, Sistema, Mover Integrante)
│   │   ├── views/            # Telas (Visão Geral, Central, Dashboard, Alocação, Projetos, Squads, Detalhe da Squad, Sistemas, Integrantes, Perfil, Resumo Semanal)
│   │   ├── AccessibilityDrawer.tsx
│   │   ├── BrisafolioLogo.tsx
│   │   ├── MemberAvatar.tsx
│   │   └── ProjectLogoBadge.tsx
│   ├── context/
│   │   └── PreferencesContext.tsx  # Idioma (PT-BR/EN/ES), tema claro/escuro, acessibilidade e modo gestor
│   ├── data/
│   │   └── brisafolioData.ts       # Seed inicial determinístico (6 squads, 42 pessoas, 16 projetos)
│   ├── i18n/
│   │   └── translations.ts         # Dicionários PT-BR, EN e ES
│   ├── types/
│   │   └── brisafolio.ts           # Contratos TypeScript do domínio
│   └── utils/
│       └── brisafolio.ts           # Cálculos de capacidade, prazos, URLs seguras e backup JSON
└── README.md
```

---

## 7. Recursos extras implementados

- **Central do Gestor:** planilha **Integrante × Projeto**, transferência rápida de pessoa entre projetos, gestão de tasks e atualização inline de status.
- **Resumo Semanal do Gestor:** linha do tempo por semana (com navegação entre semanas anteriores), narrativa executiva automática do que aconteceu, registro manual de destaques/decisões e cópia rápida do relatório.
- **Acessibilidade, Idiomas e Temas:** PT-BR / EN / ES, tema Claro / Escuro e painel de acessibilidade (`Alt + A`) com ajuste de fonte, alto contraste, leitura confortável, guia de leitura e `aria-live`.
- **Campo Unidade híbrido:** permite selecionar uma unidade existente na lista ou digitar uma nova livremente.

---

## 8. Documentação complementar

- [Decisões de Arquitetura (ADR)](./docs/ADR.md)
- [Roteiro Técnico de Apresentação](./docs/APRESENTACAO.md)
- [Esquema SQL (PostgreSQL)](./database/schema.sql)
