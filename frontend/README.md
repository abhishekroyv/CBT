# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

# Computer-Based Testing (CBT) & Sandboxed Coding Evaluator System

A comprehensive full-stack web application designed for running automated, computer-based testing assessments. The platform natively features real-time progress caching, an advanced automated grading engine, and a secure execution sandbox for verifying candidate Python code submissions against hidden test suites.

---

##  Key System Features

### 👤 Candidate Testing Interface
* **Persistent Session Synchronization**: Prevents layout loss on page refreshes by syncing parameters across local storage pipelines.
* **Auto-Indentation Code Workspace**: Built-in specialized textareas that support native tab completion and logical auto-indentation upon hitting `Enter`.
* **Palette Navigation System**: Real-time status indicators showing answered, flagged, skipped, or visited question nodes at a glance.

### ⚙️ Backend Sandbox & Evaluation Core
* **AST Security Profiling Filter**: Statically profiles candidate script trees to intercept and restrict environment exploits, unauthorized imports, or dangerous I/O file lookups.
* **Isolated Process Execution Harness**: Spawns ephemeral, completely detached subprocesses running in isolated modes to evaluate code routines safely against strict runtime execution time limits.
* **Unified Dual-Table Grading Engine**: Dynamically routes and records complex multi-option metrics (MCQ, MSQ, FITB) along with sandboxed coding verification scripts.

---

## 🛠️ Technology Stack & Environment Matrix

### API Configuration
In development, API requests use the same origin and Vite proxies `/api` to
`http://127.0.0.1:5000`, so the backend port does not need to be exposed to the browser.
For a different backend host or port, set `VITE_API_BASE_URL` (for example,
`VITE_API_BASE_URL=https://api.example.com/api`) before starting Vite or building the
app. Include the `/api` path and omit a trailing slash.

### Frontend Portal
* **Framework**: React (using Hooks: `useState`, `useEffect`, `useRef`)
* **Routing**: React Router DOM (v6+)
* **HTTP Client**: Axios Matrix Requests

### Backend API Layer
* **Framework**: Flask (Python Engine Blueprint Clusters)
* **Database Driver**: SQLAlchemy Core Mapping Protocols
* **Connector Core**: PyMySQL Pool Connections

### Database Namespace Environment
* **Engine Relational Database**: MySQL 8.0+ (InnoDB Storage Engine)
* **Default Character Set**: `utf8mb4_unicode_ci`

---

##  Core Blueprint Layout Directory

/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── exams_admin.py
│   │   │   ├── exams_testing.py      # Attempt initialization & evaluation logic
│   │   │   ├── job_roles.py
│   │   │   ├── questions_coding.py   # Sandboxed execution & coding metadata
│   │   │   ├── questions.py
│   │   │   ├── topics.py
│   │   │   └── utils.py
│   │   ├── app.py
│   │   ├── config.py
│   │   └── models.py                 # Core SQLAlchemy relational schemas
│   ├── venv/                         # Python isolated environment
│   └── requirements.txt
└── frontend/
    ├── node_modules/
    ├── public/
    └── src/
        ├── assets/
        └── components/
            ├── Dashboard/
            │   ├── AddCodingQuestionModal.jsx
            │   ├── ExamSuiteTab.jsx
            │   ├── QuestionBankTab.jsx
            │   └── RoleTemplatesTab.jsx
            ├── pages/
            │   ├── AcceptInvite.jsx
            │   ├── Dashboard.jsx
            │   ├── ExamSession.jsx       # Candidate execution workspace panel
            │   ├── GradingLedger.jsx
            │   ├── Login.jsx
            │   ├── PostExamReview.jsx
            │   ├── Register.jsx
            │   └── StudentDashboard.jsx
            ├── AnalyticsDashboard.jsx
            └── Sidebar.jsx