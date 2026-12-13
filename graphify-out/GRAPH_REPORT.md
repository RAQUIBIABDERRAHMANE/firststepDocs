# Graph Report - D:\firststep docs  (2026-12-12)

## Corpus Check
- Corpus is ~46,048 words - fits in a single context window. You may not need a graph.

## Summary
- 688 nodes · 1626 edges · 61 communities (29 shown, 32 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.89)
- Token cost: 38,478 input · 0 output

## Community Hubs (Navigation)
- Auth & Dashboard Pages
- Administration API Routes
- DB Seeding & Prisma Pool
- Dependencies & ESLint
- Documents & Health API
- TypeScript Build Config
- Docker Postgres & Agent Docs
- shadcn Alias Config
- Dropdown Menu Primitives
- App Shell & Command Palette
- Reports & Declarations
- Root Layout & Providers
- Core Runtime Dependencies
- Sheet Overlay Primitives
- Storage Garbage Collection
- Input Group Primitives
- Demo Workspace & Migrations
- Authorization Inventory Tests
- Navigation & i18n
- Avatar Primitives
- Popover Primitives
- React & Calendar
- Next.js Starter Page
- Alert Primitives
- Progress Primitives
- NextAuth Type Augmentation
- Next.js Upgrade Workflow
- class-variance-authority Dependency
- clsx Dependency
- cmdk Dependency
- cn Utility
- date-fns Dependency
- ESLint Configuration
- hookform Resolvers
- input-otp Dependency
- lucide-react Icons
- motion Dependency
- next Dependency
- next-auth Dependency
- Next.js Config
- pg Driver
- Prisma PG Adapter
- Prisma Client
- react-day-picker Dependency
- react-dom Dependency
- react-hook-form Dependency
- react-pdf Renderer
- shadcn Dependency
- sonner Toasts
- tailwind-merge Utility
- TanStack Table
- tw-animate-css
- zod Validation
- Next.js Route Helpers

## God Nodes (most connected - your core abstractions)
1. `requireApiAuth()` - 60 edges
2. `guard()` - 46 edges
3. `unauthorized()` - 43 edges
4. `getActiveCompany()` - 42 edges
5. `logActivity()` - 40 edges
6. `requireAuth()` - 21 edges
7. `Button()` - 19 edges
8. `formatDate()` - 19 edges
9. `WRITE_ROLES` - 17 edges
10. `compilerOptions` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Next.js Breaking-Changes Convention` --conceptually_related_to--> `Next.js 16.5.1`  [INFERRED]
  AGENTS.md → docs/baseline.md
- `PostgreSQL Service (company_hub_db)` --shares_data_with--> `company_hub_db Database`  [INFERRED]
  docker-compose.yml → docs/baseline.md
- `PostgreSQL Service (company_hub_db)` --conceptually_related_to--> `PostgreSQL 16`  [INFERRED]
  docker-compose.yml → docs/baseline.md
- `PostgreSQL 16` --conceptually_related_to--> `postgres:16-alpine Image`  [INFERRED]
  docs/baseline.md → docker-compose.yml
- `generateTotpQrDataUrl()` --references--> `qrcode`  [EXTRACTED]
  src/lib/auth/password.ts → package.json

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **PostgreSQL 16 Local Infrastructure Stack** — docker_compose_postgres_service, docker_compose_postgres_16_alpine, docker_compose_company_hub_pgdata, docker_compose_pg_isready_healthcheck, docker_compose_port_5433_mapping, docs_baseline_company_hub_db, docs_baseline_postgresql_16 [EXTRACTED 1.00]
- **Demo Workspace Isolation and Production Safety** — docs_baseline_company_is_demo, docs_baseline_add_company_is_demo_migration, docs_baseline_flag_legacy_demo_workspace_migration, docs_baseline_register_api, docs_baseline_prisma_seed, docs_baseline_seed_demo_env, docs_baseline_demo_workspace_confusion [EXTRACTED 1.00]
- **Next.js Agent Instruction Auto-Generation** — agents_nextjs_agent_rules_block, agents_nextjs_breaking_changes, agents_generate_agent_files_script, agents_node_modules_next_docs, agents_nextjs_agent_upgrade_block, agents_experimental_agent_upgrade [EXTRACTED 1.00]

## Communities (61 total, 32 thin omitted)

### Community 0 - "Auth & Dashboard Pages"
Cohesion: 0.05
Nodes (83): ActivityLogItem, AdministrationClient(), AdminRequestItem, Props, STATUS_LABELS, ActivityItem, AttachmentItem, CompanyData (+75 more)

### Community 1 - "Administration API Routes"
Cohesion: 0.07
Nodes (77): DELETE(), PATCH(), updateSchema, adminRequestSchema, GET(), POST(), attachSchema, DELETE() (+69 more)

### Community 2 - "DB Seeding & Prisma Pool"
Cohesion: 0.07
Nodes (36): qrcode, adapter, main(), pool, prisma, resolveDemoPassword(), stop(), qrcode (+28 more)

### Community 3 - "Dependencies & ESLint"
Cohesion: 0.04
Nodes (44): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, prisma, tailwindcss, @tailwindcss/turbopack (+36 more)

### Community 4 - "Documents & Health API"
Cohesion: 0.10
Nodes (34): POST(), GET(), POST(), GET(), DocumentsPage(), upsertTags(), AttachmentEntityTypeValue, isActiveDocumentOwned() (+26 more)

### Community 5 - "TypeScript Build Config"
Cohesion: 0.07
Nodes (28): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+20 more)

### Community 6 - "Docker Postgres & Agent Docs"
Cohesion: 0.10
Nodes (24): generate-agent-files.js, nextjs-agent-rules Block, Next.js Breaking-Changes Convention, node_modules/next/dist/docs Guides, company_hub_pgdata Volume, pg_isready Healthcheck, Host Port 5433 Mapping, postgres:16-alpine Image (+16 more)

### Community 7 - "shadcn Alias Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 8 - "Dropdown Menu Primitives"
Cohesion: 0.12
Nodes (7): DropdownMenu(), DropdownMenuContent(), DropdownMenuGroup(), DropdownMenuItem(), DropdownMenuLabel(), DropdownMenuSeparator(), DropdownMenuTrigger()

### Community 9 - "App Shell & Command Palette"
Cohesion: 0.21
Nodes (9): AppShellProps, NotificationItem, SearchResults, CommandDialog(), CommandEmpty(), CommandGroup(), CommandInput(), CommandItem() (+1 more)

### Community 10 - "Reports & Declarations"
Cohesion: 0.22
Nodes (11): GET(), VALID_TYPES, DashboardPage(), DeclarationsClient(), PaymentsClient(), CompanyReportPdf(), ReportPayload, ReportType (+3 more)

### Community 11 - "Root Layout & Providers"
Cohesion: 0.20
Nodes (5): geistMono, inter, metadata, Providers(), TooltipProvider()

### Community 12 - "Core Runtime Dependencies"
Cohesion: 0.18
Nodes (11): @animate-ui/react, @base-ui/react, bcryptjs, otplib, dependencies, @animate-ui/react, @base-ui/react, bcryptjs (+3 more)

### Community 13 - "Sheet Overlay Primitives"
Cohesion: 0.18
Nodes (6): Sheet(), SheetContent(), SheetDescription(), SheetHeader(), SheetTitle(), SheetTrigger()

### Community 14 - "Storage Garbage Collection"
Cohesion: 0.28
Nodes (8): apply, DiskFile, formatBytes(), main(), pool, prisma, root, walk()

### Community 15 - "Input Group Primitives"
Cohesion: 0.28
Nodes (5): InputGroup(), InputGroupAddon(), inputGroupAddonVariants, InputGroupButton(), inputGroupButtonVariants

### Community 16 - "Demo Workspace & Migrations"
Cohesion: 0.29
Nodes (8): add_company_is_demo Migration, Company.isDemo Flag, Demo Workspace Lockout Risk, First Step Company (Real Workspace), flag_legacy_demo_workspace Migration, prisma/seed.ts, /api/auth/register Route, SEED_DEMO Environment Gate

### Community 18 - "Authorization Inventory Tests"
Cohesion: 0.25
Nodes (4): API_ROOT, APP_ROOT, POLICIES, Policy

### Community 19 - "Navigation & i18n"
Cohesion: 0.33
Nodes (6): AppShell(), NAV_ITEMS, AppLanguage, dictionaries, getDictionary(), getDirection()

### Community 21 - "Popover Primitives"
Cohesion: 0.29
Nodes (3): Popover(), PopoverContent(), PopoverTrigger()

### Community 22 - "React & Calendar"
Cohesion: 0.40
Nodes (5): react, react, buttonVariants, Calendar(), CalendarDayButton()

### Community 23 - "Next.js Starter Page"
Cohesion: 0.33
Nodes (6): app/page.tsx, create-next-app, Geist Font Family, next/font, Next.js Application, Vercel Platform

## Knowledge Gaps
- **215 isolated node(s):** `$schema`, `style`, `rsc`, `tsx`, `config` (+210 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Core Runtime Dependencies` to `DB Seeding & Prisma Pool`, `Dependencies & ESLint`, `React & Calendar`, `class-variance-authority Dependency`, `clsx Dependency`, `cmdk Dependency`, `cn Utility`, `date-fns Dependency`, `hookform Resolvers`, `input-otp Dependency`, `lucide-react Icons`, `motion Dependency`, `next Dependency`, `next-auth Dependency`, `pg Driver`, `Prisma PG Adapter`, `Prisma Client`, `react-day-picker Dependency`, `react-dom Dependency`, `react-hook-form Dependency`, `react-pdf Renderer`, `shadcn Dependency`, `sonner Toasts`, `tailwind-merge Utility`, `TanStack Table`, `tw-animate-css`, `zod Validation`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **Why does `qrcode` connect `DB Seeding & Prisma Pool` to `Core Runtime Dependencies`?**
  _High betweenness centrality (0.102) - this node is a cross-community bridge._
- **What connects `$schema`, `style`, `rsc` to the rest of the system?**
  _215 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth & Dashboard Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.054144305307096005 - nodes in this community are weakly interconnected._
- **Should `Administration API Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.07014157014157014 - nodes in this community are weakly interconnected._
- **Should `DB Seeding & Prisma Pool` be split into smaller, more focused modules?**
  _Cohesion score 0.06914893617021277 - nodes in this community are weakly interconnected._
- **Should `Dependencies & ESLint` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._