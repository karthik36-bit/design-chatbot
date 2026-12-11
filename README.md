# DesignAI Studio — AI-Powered Graphic Design Platform

DesignAI Studio is a full-stack graphic design application combining an interactive **Fabric.js** vector/raster design editor with an integrated **AI Copilot** (powered by **Groq** structured JSON commands) and a separate **AI Image Generation** studio, backed by **FastAPI** and **Supabase PostgreSQL / Auth / Storage**.

## Architecture

- **Frontend (`frontend/`)**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS + Lucide React + Zustand + React Resizable Panels + Fabric.js v6 + jsPDF + Sonner.
- **Backend (`backend/`)**: Python FastAPI + Pydantic v2 + Groq SDK + httpx + PyJWT + Supabase Python SDK + Pillow.
- **Database (`supabase/schema.sql`)**: PostgreSQL schema (`users`, `projects`, `chat_history`, `assets`) with Row Level Security (RLS) policies.
- **Local Development Mode**: When `GROQ_API_KEY`, `IMAGE_GEN_API_KEY`, or `SUPABASE_*` keys are not set in `.env`, the backend automatically runs with a local structured design planner, procedural studio image generator, and local JSON persistence (`backend/.local_store/db.json`) so all features work immediately out of the box.

## Folder Structure

```text
design bot/
├── frontend/
│   ├── app/                  # Next.js pages (Dashboard `/` and Editor `/editor`)
│   ├── components/
│   │   ├── chatbot/          # AICopilotPanel & ImageGeneratorPanel
│   │   ├── dashboard/        # DashboardClient, AuthModal, NewDesignModal
│   │   ├── editor/           # DesignCanvas, TopToolbar, LeftSidebar, RightSidebar, PropertiesPanel, FabricCommandExecutor
│   │   └── ui/               # Reusable dark-navy UI primitives
│   ├── services/             # Axios API client & Supabase browser client
│   ├── stores/               # Zustand stores (useEditorStore, useChatStore, useAuthStore)
│   ├── types/                # TypeScript domain & AI command schemas
│   └── utils/                # Canvas presets, templates, PNG/JPG/PDF exporter
├── backend/
│   ├── main.py               # FastAPI entrypoint
│   ├── config.py             # Environment settings
│   ├── routes/               # auth, projects, ai_chat, images, uploads, health
│   ├── schemas/              # Pydantic request/response & AI action schemas
│   ├── services/             # groq_service, command_validator, image_gen_service, supabase_service, storage_service
│   ├── models/               # Domain models
│   ├── utils/                # Logging, rate limiter, JWT & upload sanitization
│   └── tests/                # Pytest API test suite
├── supabase/
│   └── schema.sql            # PostgreSQL tables + RLS policies
├── .env.example
└── .gitignore
```

## Quick Start

### 1. Start the Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`

### 2. Start the Frontend (Next.js)

```powershell
cd frontend
npm.cmd run dev
```

App URL: `http://localhost:3000`

### 3. Run Backend Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
