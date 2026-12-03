# Saqr — Official Tech Stack Documentation

**Purpose:** A curated directory of official primary-source documentation for the technologies used or considered by Saqr. The repository manifests and lockfiles—not this link directory—determine what is actually installed.

**Reference checked:** 2 December 2026  
**Status:** Documentation directory only. This file does not pin package versions, approve a provider, or authorize dependency upgrades.

> **For AI coding agents:** Use this page as a link directory. Open only the documentation relevant to the current task and the version actually installed in the repository. Do not read every linked site on every prompt.

## 1. How to use these references

Before writing or changing code that depends on a framework, library, provider API, or hosting platform:

1. Inspect the repository first. Read the applicable `package.json`, lockfile, `pyproject.toml`, Python lock/requirements file, runtime configuration, CI workflow, and existing integration code.
2. Identify the exact installed version and package name. A design document saying “Next.js”, “SQLAlchemy”, or “Framer Motion” is not proof of the version or package currently installed.
3. Open the official documentation linked below for the relevant feature. When the site offers versioned documentation, select the version compatible with the project's dependency and runtime versions.
4. For recently changed APIs, also inspect the official changelog, migration guide, deprecation notice, or API reference. Do not rely on search snippets or remembered examples alone.
5. Treat the repository lockfile and runtime constraints as authoritative for the current implementation. Do not silently upgrade, rename, replace, or add dependencies just because the latest docs show a newer approach.
6. If an upgrade is requested or technically necessary, explain the compatibility impact, update dependency declarations and lockfiles deliberately, and run the relevant tests/builds.
7. Prefer official vendor/library documentation over blog posts, generated tutorials, forum answers, or copied code. Use community sources only as secondary evidence when official docs do not cover the issue.
8. Record important version-sensitive decisions in the relevant focused Saqr document when they become accepted project decisions.

### Documentation freshness versus project compatibility

“Latest documentation” and “correct documentation for this repository” are not always the same thing. Use the latest official docs to discover current APIs, but use the version matching the installed dependency when implementing the project. Never copy code for a new major version into an older installed major version without checking its migration guide and compatibility notes.

The proposed architecture is a baseline, not a mandate to use every listed technology. In particular:

- TanStack Query is installed and adopted for the frontend server-state foundation; see 20-query-state.md.
- OpenAI and Anthropic are alternative provider examples. Keep the provider behind one adapter and choose one through an explicit project decision.
- ElevenLabs TTS is P1, not a P0 dependency.
- Vercel is the suggested frontend host; Render, Railway, and Fly are alternative API hosting options. Do not configure every platform.
- The source PRD calls the animation library “Framer Motion”. The current vendor documentation brands the library as **Motion for React**. Inspect the installed package (`framer-motion` versus `motion`) before choosing imports or suggesting a migration.

## 2. Frontend

| Technology | Role in Saqr | Official documentation |
|---|---|---|
| Next.js | Mobile-first web application; App Router is the proposed structure | [Next.js documentation](https://nextjs.org/docs) · [App Router](https://nextjs.org/docs/app) |
| React | UI components, state and rendering | [React documentation](https://react.dev/learn) · [React reference](https://react.dev/reference/react) |
| TypeScript | Typed frontend code and API contracts | [TypeScript documentation](https://www.typescriptlang.org/docs/) · [TSConfig reference](https://www.typescriptlang.org/tsconfig/) |
| Tailwind CSS | Utility-first styling and responsive UI | [Tailwind CSS core concepts](https://tailwindcss.com/docs/styling-with-utility-classes) · [Next.js installation guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs) |
| Motion for React / Framer Motion | Saqr mood transitions and UI animation | [Motion for React docs](https://motion.dev/docs/react) · [Motion docs](https://motion.dev/docs) · [Framer Motion upgrade guide](https://motion.dev/docs/react-upgrade-guide) |
| TanStack Query | Implemented server-state cache, fetching and polling foundation | [TanStack Query for React](https://tanstack.com/query/latest/docs/framework/react/overview) · [TypeScript guide](https://tanstack.com/query/latest/docs/framework/react/typescript) |

**Task routing:** Read Next.js/React docs for routing, rendering, server/client components, forms, or component behaviour; Tailwind docs for styling; Motion docs for animation; TanStack Query docs for the adopted query foundation.

## 3. Backend and persistence

| Technology | Role in Saqr | Official documentation |
|---|---|---|
| Python | Backend language and processing modules | [Python documentation](https://docs.python.org/3/) · [Python typing](https://docs.python.org/3/library/typing.html) |
| FastAPI | REST API, request handling and OpenAPI generation | [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/) · [FastAPI advanced user guide](https://fastapi.tiangolo.com/advanced/) · [FastAPI deployment concepts](https://fastapi.tiangolo.com/deployment/) |
| Pydantic | Typed validation and serialization for extraction/API models | [Pydantic documentation](https://pydantic.dev/docs/validation/latest/) · [Models](https://pydantic.dev/docs/validation/latest/concepts/models/) · [JSON Schema](https://pydantic.dev/docs/validation/latest/concepts/json_schema/) |
| SQLAlchemy | ORM, database sessions, relationships and queries | [SQLAlchemy 2.1 documentation](https://docs.sqlalchemy.org/en/21/) · [ORM](https://docs.sqlalchemy.org/en/21/orm/) · [PostgreSQL dialect](https://docs.sqlalchemy.org/en/21/dialects/postgresql.html) |
| PostgreSQL | Required relational database for local development, CI and deployment | [PostgreSQL documentation](https://www.postgresql.org/docs/current/) · [MVCC](https://www.postgresql.org/docs/current/mvcc.html) · [Explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html) |
| Psycopg 3 | PostgreSQL driver for postgresql+psycopg URLs | [Psycopg 3 documentation](https://www.psycopg.org/psycopg3/docs/) · [Installation](https://www.psycopg.org/psycopg3/docs/basic/install.html) |
| Alembic | Schema migrations and reviewed autogeneration | [Alembic documentation](https://alembic.sqlalchemy.org/en/latest/) · [Autogenerate](https://alembic.sqlalchemy.org/en/latest/autogenerate.html) |

**Task routing:** Use FastAPI docs for route/dependency/background-task behaviour; Pydantic docs for validation and schema changes; SQLAlchemy docs for ORM/query/session work; PostgreSQL and Psycopg docs for database-specific behaviour. Keep business rules independent of the web framework and database adapter.

## 4. OCR, LLM providers and voice

These are integration references. The project must keep them behind backend-side adapters and must never expose provider secrets in the browser.

| Technology / option | Role in Saqr | Official documentation |
|---|---|---|
| Tesseract OCR | English/Arabic OCR and word-level geometry for field overlays | [Tesseract User Manual](https://tesseract-ocr.github.io/tessdoc/) · [Command-line usage and output formats](https://tesseract-ocr.github.io/tessdoc/Command-Line-Usage.html) · [Release notes](https://tesseract-ocr.github.io/tessdoc/ReleaseNotes.html) |
| OpenAI API | One possible vision, structured-output and tool-calling provider | [API documentation](https://developers.openai.com/api/docs) · [API reference](https://developers.openai.com/api/reference/overview) · [Responses API](https://developers.openai.com/api/docs/guides/text) · [Function calling](https://developers.openai.com/api/docs/guides/function-calling) · [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) · [Images and vision](https://developers.openai.com/api/docs/guides/images-vision) |
| Anthropic Claude API | Alternative vision, structured-output and tool-use provider | [Claude API primer](https://platform.claude.com/docs/en/claude_api_primer) · [Messages API](https://platform.claude.com/docs/en/api/messages) · [Vision](https://platform.claude.com/docs/en/build-with-claude/vision) · [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview) |
| ElevenLabs | P1 multilingual text-to-speech from the checked Saqr line | [ElevenLabs documentation](https://elevenlabs.io/docs/overview/intro) · [API reference](https://elevenlabs.io/docs/api-reference/introduction) · [Text-to-speech endpoint](https://elevenlabs.io/docs/api-reference/text-to-speech/convert) |

**Agent-specific requirements:** Provider documentation can explain how to call a model, use tools, or request structured output. It does not authorize the model to decide VAT outcomes, alter findings, perform authoritative financial arithmetic, or bypass Saqr's number-integrity guard. See [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md).

**Provider selection:** The technical design deliberately leaves OpenAI versus Anthropic open. Do not add both SDKs or select a model ID without an explicit decision. Verify the chosen provider's current model capabilities, vision support, structured-output/tool-use support, rate limits, pricing, and deprecations before implementation.

## 5. Testing, linting and CI

| Tool | Role in Saqr | Official documentation |
|---|---|---|
| pytest | Python unit and integration tests | [pytest documentation](https://docs.pytest.org/en/stable/) · [Getting started](https://docs.pytest.org/en/stable/getting-started.html) |
| Ruff | Python linting and formatting | [Ruff documentation](https://docs.astral.sh/ruff/) · [Configuration](https://docs.astral.sh/ruff/configuration/) |
| mypy | Python static type checking | [mypy documentation](https://mypy.readthedocs.io/en/stable/) · [Getting started](https://mypy.readthedocs.io/en/stable/getting_started.html) |
| TypeScript compiler (`tsc`) | Frontend type checking | [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) · [TSConfig reference](https://www.typescriptlang.org/tsconfig/) |
| ESLint | JavaScript/TypeScript linting | [ESLint documentation](https://eslint.org/docs/latest/) · [Configuration](https://eslint.org/docs/latest/use/configure/) |
| GitHub Actions | CI workflows for backend, frontend and evaluation | [GitHub Actions documentation](https://docs.github.com/en/actions) · [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) |

Run the exact scripts configured in the repository. Do not invent commands or claim a check passed without executing it.

## 6. Hosting and deployment

| Platform | Proposed role | Official documentation |
|---|---|---|
| Vercel | Suggested Next.js frontend host | [Vercel documentation](https://vercel.com/docs) · [Next.js on Vercel](https://vercel.com/docs/frameworks/nextjs) |
| Render | One option for a persistent FastAPI API service | [Deploy FastAPI](https://render.com/docs/deploy-fastapi) · [Persistent disks](https://render.com/docs/disks) · [Environment variables](https://render.com/docs/configure-environment-variables) |
| Railway | Alternative API host | [FastAPI deployment guide](https://railway.com/guides/fastapi) · [Railway build and deploy](https://docs.railway.com/build-deploy) · [Variables](https://docs.railway.com/guides/variables) |
| Fly.io | Alternative API host named in the design | [Fly.io documentation](https://fly.io/docs/) · [Python on Fly.io](https://docs.fly.io/python) |

Check current plan limits, persistent storage behaviour, regional availability, sleep/idle behaviour, secrets handling, and pricing before committing to a host. These details can change and should not be copied from an old design snapshot.

## 7. Optional Python project and dependency management reference

The project design does not mandate a specific Python package manager. If the repository chooses `uv`, use its official references rather than introducing it implicitly:

- [uv documentation](https://docs.astral.sh/uv/)
- [Project and dependency management](https://docs.astral.sh/uv/concepts/projects/)
- [Locking and syncing](https://docs.astral.sh/uv/concepts/projects/sync/)

Do not migrate from an existing Poetry/pip/requirements workflow to uv unless the team approves that toolchain change.

## 8. Quick task-to-doc lookup

| Current task | Start with |
|---|---|
| Next.js route, page, server/client component | Next.js docs; then React docs |
| Tailwind layout, responsive styling | Tailwind CSS docs |
| Saqr animation or mood transition | Motion docs; first confirm installed package name |
| Client polling/server cache | TanStack Query docs and 20-query-state.md |
| FastAPI route, dependency, background task | FastAPI docs |
| Request/response or extraction schema | Pydantic docs; then FastAPI docs |
| ORM model, relationship, transaction | SQLAlchemy PostgreSQL dialect docs; then PostgreSQL/Psycopg docs for database-specific behaviour |
| OCR output/coordinates/language data | Tesseract manual and command-line reference |
| Vision, tool calling, structured model response | Docs for the one provider actually configured |
| Arabic/English voice generation | ElevenLabs TTS docs (P1) |
| Python tests/lint/types | pytest, Ruff and mypy docs |
| TypeScript/lint | TypeScript and ESLint docs |
| CI workflow | GitHub Actions docs |
| Production deployment | Docs for the selected host only |

## 9. LLM-friendly documentation retrieval

Some vendors publish documentation indexes or Markdown representations intended to make documentation easier for tools and coding agents to retrieve:

- OpenAI API docs: [documentation index (`llms.txt`)](https://developers.openai.com/api/docs/llms.txt). Official API pages also support a Markdown representation by appending `.md` to the page URL.
- ElevenLabs docs: [documentation index (`llms.txt`)](https://elevenlabs.io/docs/llms.txt). The vendor also documents page-level Markdown at `/llms.txt` and `.md` representations.
- Render docs: [documentation index (`llms.txt`)](https://render.com/llms.txt). Render pages are available as Markdown by appending `.md` to the page path.

Use these only when the vendor publishes them. For other vendors, use their normal official documentation navigation/search. Do not assume every documentation website supports the same `llms.txt` or `.md` convention.

## 10. Provenance and maintenance

- The stack references reflect the current repository baseline and the proposed architecture documented in `01-system-architecture.md`.
- The documentation links are official primary-source entry points checked on 2 December 2026. Vendors may move pages or change product names; follow official navigation if a URL redirects.
- This file is a documentation index, not a package manifest, compatibility matrix, security review, or promise that every service has been selected.
- When the team changes a technology or adopts a provider, update this page and the relevant architecture document in the same change.
