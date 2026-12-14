---
type: "query"
date: "2026-12-14T17:59:35.112625+00:00"
question: "look this project what is it and what we should improve in the mobile app first then in the website"
contributor: "graphify"
outcome: "useful"
source_nodes: ["DashboardPage()", "DocumentsClient()", "RemindersClient()", "PaymentsPage()", "DeclarationsPage()", "ReportsClient()", "search/route.ts"]
---

# Q: look this project what is it and what we should improve in the mobile app first then in the website

## Answer

Graph vocabulary: Dashboard, Document, Reminder, Payment, Declaration, Report, Search. First Step / Company Hub is a private company operations workspace. The graph traces the Next.js dashboard, documents, reminders, payments, declarations and reports through shared company context and Prisma. Current source adds Flutter, mobile APIs and billing, which the existing graph does not index. Mobile priorities: resilient scanning with a Home shortcut, saved drafts and retry without duplicate uploads, then offline reminder queue recovery and exact reminder links from alerts. Website priorities: server-side document search and filters across all pages, then an action-oriented dashboard with shared receivables calculations across web and mobile. This was a source review.

## Outcome

- Signal: useful

## Source Nodes

- DashboardPage()
- DocumentsClient()
- RemindersClient()
- PaymentsPage()
- DeclarationsPage()
- ReportsClient()
- search/route.ts