# MoneyMate — Architecture & Planning Documentation

Welcome to the engineering documentation for **MoneyMate**, a full-stack personal finance management SaaS platform built on the MERN stack.

> [!NOTE]
> These documents define the complete technical architecture, data model, API contract, security model, financial calculation rules, AI assistant integration, frontend component architecture, and phased delivery roadmap. Application code generation begins only after this architecture is reviewed and approved.

## Document Index

| Document | Scope |
| :--- | :--- |
| [01-architecture.md](./01-architecture.md) | High-level system architecture, repository layout, frontend/backend separation, configuration, and observability |
| [02-database-schema.md](./02-database-schema.md) | MongoDB collections, Mongoose schemas, indexes, relationships, and money representation |
| [03-api-specification.md](./03-api-specification.md) | Versioned REST API endpoints, envelope format, pagination, filtering, and error codes |
| [04-auth-and-security.md](./04-auth-and-security.md) | JWT + refresh token lifecycle, bcrypt hashing, tenant/user isolation, rate limiting, and hardening |
| [05-financial-rules-and-validation.md](./05-financial-rules-and-validation.md) | Integer minor-unit arithmetic, KPI formulas, budget/goal calculations, and validation rules |
| [06-ai-assistant-architecture.md](./06-ai-assistant-architecture.md) | Provider-independent LLM adapter, scoped financial context, read-only tool calls, and safety guardrails |
| [07-frontend-architecture.md](./07-frontend-architecture.md) | React + Vite + Tailwind + Recharts + Axios structure, design system, and reusable component specs |
| [08-roadmap.md](./08-roadmap.md) | Phased implementation plan, deliverables, verification gates, and dependencies |

## Core Stack Summary

- **Frontend:** React.js + Vite (JavaScript), Tailwind CSS + custom CSS variables, Recharts, Axios
- **Backend:** Node.js + Express.js (REST API)
- **Database:** MongoDB + Mongoose ODM
- **Authentication:** JWT (access + HTTP-only refresh token rotation) + `bcrypt`
- **AI Integration:** Provider-independent LLM service layer (server-side only)
