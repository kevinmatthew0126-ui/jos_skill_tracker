# DataOwnly — Enterprise Data Visualization Platform

A full-featured, browser-based data visualization platform built with React and FastAPI.  
Upload data, create interactive charts, build drag-and-drop dashboards, write SQL queries, and get AI-powered insights.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19 + TypeScript + Vite |
| **Charts** | Apache ECharts |
| **Backend** | FastAPI (Python 3.12+) |
| **Database** | PostgreSQL 16 |
| **Analytics** | DuckDB |
| **AI** | OpenAI / Gemini API |

## Quick Start

### Prerequisites
- Node.js 20+
- Python 3.12+
- PostgreSQL 16 (or Docker)

### Option 1: Docker (Recommended)
```bash
docker-compose up -d
```
Frontend: http://localhost:5173  
Backend API: http://localhost:8000  
API Docs: http://localhost:8000/docs

### Option 2: Manual Setup

**Backend:**
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
cp .env.example .env         # Edit with your settings
alembic upgrade head
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Features

- 📊 **40+ Chart Types** — Bar, Line, Pie, Scatter, Heatmap, Treemap, Gauge, and more
- 🖱️ **Drag-and-Drop Dashboards** — Resizable, rearrangeable chart panels
- 📁 **CSV & Excel Upload** — Automatic schema detection and data preview
- 📝 **SQL Editor** — Write queries with Monaco Editor (VS Code in browser)
- 🤖 **AI Recommendations** — AI suggests the best chart for your data
- 🌙 **Dark Mode** — Premium dark-first UI with glassmorphism
- 📤 **Export** — Download charts as PNG or dashboards as PDF
- 🔐 **Authentication** — JWT-based user accounts

## License
MIT
