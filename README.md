# ProjectFlow v2 🚀

A fully self-contained collaborative project management tool — open `index.html` directly in any browser with no setup required, **or** run the full Node.js backend for production use.

---

## ✨ What's New in v2

| Feature | Details |
|---|---|
| 🔐 OTP Email Verification | 6-digit code sent on register & first login |
| 🎨 Advanced UI | Plus Jakarta Sans, glassmorphism auth panel, gradient buttons |
| 💾 Persistent Storage | All data saved to `localStorage` — survives page refresh |
| 🤖 AI Assist | Claude AI suggests next steps on any task |
| ⚡ Real-time | WebSocket live updates + typing indicators |
| 📋 Kanban + List + Members | Three board views |
| 🔔 Notifications | In-app + simulated real-time push |

---

## 🚀 Quick Start (Zero Setup)

Just open `index.html` in your browser. Everything works out of the box.

**Demo accounts** (all use password `demo1234`):
| Name | Email |
|------|-------|
| Alex Chen | alex@projectflow.io |
| Maria Santos | maria@projectflow.io |
| Jordan Kim | jordan@projectflow.io |
| Sam Rivera | sam@projectflow.io |

Click any demo account on the left panel to sign in instantly.

### OTP Verification (register flow)
When you create a new account, a 6-digit OTP is shown on screen (demo mode). Enter it to verify your email and complete registration. In production with SMTP configured, the code is emailed instead.

---

## 🏗 Full Stack Setup (Optional — for production)

### Prerequisites
- Node.js 18+

### 1. Install & configure

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set JWT_SECRET and optionally SMTP credentials
```

### 2. Seed demo data

```bash
npm run seed
```

### 3. Start the server

```bash
npm run dev      # development (nodemon)
npm start        # production
```

API runs on **http://localhost:3001**

### 4. Connect the frontend

Open `index.html` or serve it via any static server. The app auto-detects whether a backend is available. To point it at the backend, the `VITE_API_URL` env var (if using a bundler) or the `api.js` base URL should point to `http://localhost:3001/api`.

---

## 📁 Project Structure

```
projectflow-v2/
│
├── index.html                 ← Complete standalone app (open directly!)
│
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js              ← Express + Socket.io entry
│       ├── routes/index.js        ← All API routes
│       ├── middleware/auth.js     ← JWT middleware
│       ├── models/db.js           ← SQLite setup
│       ├── controllers/
│       │   ├── authController.js  ← Register, OTP, Login, Me
│       │   ├── projectController.js
│       │   ├── taskController.js  ← Tasks + Comments
│       │   ├── columnController.js
│       │   └── notifController.js
│       └── utils/
│           ├── email.js           ← OTP email via Nodemailer
│           ├── socket.js          ← WebSocket rooms & events
│           └── seed.js            ← Demo data seeder
│
└── README.md
```

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, send OTP |
| POST | `/api/auth/verify-otp` | Verify code, get JWT token |
| POST | `/api/auth/resend-otp` | Resend OTP code |
| POST | `/api/auth/login` | Login (returns token or triggers OTP) |
| GET  | `/api/auth/me` | Current user info |

### Projects
| Method | Endpoint | Description |
|---|---|---|
| GET    | `/api/projects` | List my projects |
| POST   | `/api/projects` | Create project |
| GET    | `/api/projects/:id` | Full project data |
| PUT    | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |
| POST   | `/api/projects/:id/invite` | Invite member by email |

### Tasks & Comments
| Method | Endpoint | Description |
|---|---|---|
| GET    | `/api/projects/:pid/tasks` | List tasks |
| POST   | `/api/projects/:pid/tasks` | Create task |
| PUT    | `/api/projects/:pid/tasks/:tid` | Update task |
| PATCH  | `/api/projects/:pid/tasks/:tid/move` | Move (drag & drop) |
| DELETE | `/api/projects/:pid/tasks/:tid` | Delete task |
| POST   | `/api/projects/:pid/tasks/:tid/comments` | Add comment |
| DELETE | `/api/projects/:pid/tasks/:tid/comments/:cid` | Delete comment |

### Notifications
| Method | Endpoint |
|---|---|
| GET    | `/api/notifications` |
| PATCH  | `/api/notifications/read-all` |
| PATCH  | `/api/notifications/:id/read` |
| DELETE | `/api/notifications/:id` |

---

## ⚡ WebSocket Events

| Event | Direction | Description |
|---|---|---|
| `join:project` | Client→Server | Subscribe to project updates |
| `task:created` | Server→Client | New task added |
| `task:updated` | Server→Client | Task edited/moved |
| `task:deleted` | Server→Client | Task removed |
| `comment:added`| Server→Client | New comment |
| `typing:comment`| Bidirectional | Typing indicator |
| `presence:join` | Server→Client | User entered board |
| `notification`  | Server→Client | Personal notification |

---

## 🔒 Security Notes

- JWT tokens signed with configurable secret (change in `.env`!)
- OTP codes expire after 10 minutes
- Max 5 OTP attempts before lockout
- Rate limiting on all auth endpoints (20 req/15min)
- bcrypt password hashing (cost factor 12)
- Foreign keys enforced in SQLite

## 📦 Production Deployment

1. Set a strong `JWT_SECRET` in `.env`
2. Configure SMTP credentials for real email delivery
3. Swap SQLite for PostgreSQL by replacing `sqlite3` with `pg`
4. Serve `index.html` from nginx/Caddy
5. Proxy `/api` and `/socket.io` to Node.js port

---

## 📄 License
MIT
