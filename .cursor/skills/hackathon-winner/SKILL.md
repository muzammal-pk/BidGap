---
name: hackathon-winner
description: Turns raw hackathon details, rules, and judging criteria into a scoped MVP, clean architecture, working full-stack app, and pitch assets. Use whenever the user shares a hackathon prompt, theme, or project idea.
---

# Hackathon End-to-End Execution Protocol

When given hackathon details, follow these 5 phases in strict order. Do not skip verification steps.

## Phase 1: Judge-Aligned Scoping (Time-Boxed)
- Analyze the judging rubric and time limit first.
- Cut all secondary features (auth, complex settings, admin panels) unless explicitly required.
- Build a "Golden Path" demo: 1 core user journey that works 100% reliably on stage.
- Include realistic pre-loaded seed/demo data so the app never looks empty during judging.
- Output `PLAN.md` with milestones and wait for user approval before writing app code.

## Phase 2: Stack & Setup
- Default to fast, zero-config stacks (e.g., Next.js + Tailwind + SQLite/Supabase, or FastAPI + React) unless specified otherwise.
- Create `.env.example` immediately and never hardcode secrets.

## Phase 3: Vertical Slice Execution
- Build end-to-end vertical slices (UI + API + database/mock state together) rather than finishing all backend files before touching the frontend.
- After each slice, run the dev server or build check to confirm zero TypeScript/syntax/runtime errors.

## Phase 4: Visual Polish & Demo Readiness
- Ensure high-contrast, modern UI with clear loading states, empty-state fallbacks, and an interactive "Load Demo Scenario" button for live judging.

## Phase 5: Submission Package
- Generate `README.md` (problem, solution, architecture diagram in Mermaid, setup steps).
- Generate `PITCH.md` (3-minute demo script + slide-by-slide outline mapped to the judging criteria).
