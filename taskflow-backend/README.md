# TaskFlow — Backend

Production-ready backend for TaskFlow, supporting 1000+ concurrent users.

## Stack
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** PostgreSQL 14+
- **Auth:** JWT (8h sessions)
- **Deployment:** Docker + Docker Compose

---

## Quick Start (Docker — recommended)

### 1. Clone and configure
```bash
cp .env.example .env
# Edit .env — set JWT_SECRET and POSTGRES_PASSWORD
```

### 2. Place the frontend
```bash
# The frontend HTML file goes in the public/ folder
cp /path/to/taskflow.html public/index.html
```

### 3. Launch
```bash
docker compose up -d
```

App will be live at **http://localhost:3000**

Default admin login: `admin` / `admin123` *(change immediately after first login)*

---

## Manual Setup (without Docker)

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### Steps
```bash
# 1. Install dependencies
npm install

# 2. Create database
psql -U postgres -c "CREATE DATABASE taskflow_db;"
psql -U postgres -c "CREATE USER taskflow_user WITH PASSWORD 'yourpassword';"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE taskflow_db TO taskflow_user;"

# 3. Run schema
psql -U taskflow_user -d taskflow_db -f sql/schema.sql

# 4. Configure environment
cp .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET

# 5. Start
npm start
```

---

## Deploying to the Internet

### Option A: Railway / Render / Fly.io (easiest)
1. Push this folder to a GitHub repo
2. Connect to Railway/Render, add environment variables, deploy
3. Add a PostgreSQL plugin (Railway/Render provide one)
4. Set `DATABASE_URL` to the provided connection string

### Option B: VPS (DigitalOcean, Linode, Hetzner)
```bash
# On your server:
apt install docker.io docker-compose-plugin -y
git clone <your-repo> /opt/taskflow
cd /opt/taskflow

# Set env vars
cp .env.example .env && nano .env

# Start
docker compose up -d

# Optional: set up Nginx + Certbot for HTTPS
apt install nginx certbot python3-certbot-nginx
certbot --nginx -d yourdomain.com
```

### Nginx config snippet (for HTTPS)
```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## API Reference

All API routes require `Authorization: Bearer <token>` except `/api/auth/login`.

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/auth/login` | Public | Login, returns JWT |
| POST | `/api/auth/logout` | Auth | Revoke token |
| GET | `/api/auth/me` | Auth | Current user info |
| GET | `/api/users` | Auth | List users |
| POST | `/api/users` | Admin | Create user |
| PUT | `/api/users/:id` | Admin/Self | Update user |
| DELETE | `/api/users/:id` | Admin | Delete user |
| GET | `/api/tasks` | Auth | Get tasks (filtered by role) |
| POST | `/api/tasks` | Auth | Create task |
| PUT | `/api/tasks/:id` | Auth | Update task |
| DELETE | `/api/tasks/:id` | Auth | Delete task |
| GET | `/api/leaves` | Auth | Get leaves |
| POST | `/api/leaves` | Manager+ | Add leave |
| PUT | `/api/leaves/:id` | Manager+ | Update leave |
| DELETE | `/api/leaves/:id` | Manager+ | Delete leave |
| GET | `/api/logs` | Auth | Activity logs |
| GET | `/api/notifications` | Auth | Own notifications |
| PUT | `/api/notifications/:id/read` | Auth | Mark read |
| PUT | `/api/notifications/read-all` | Auth | Mark all read |
| GET | `/api/schedules` | Auth | Work schedules |
| POST | `/api/schedules` | Admin | Add schedule |
| PUT | `/api/schedules/:id/activate` | Admin | Set active |
| DELETE | `/api/schedules/:id` | Admin | Delete schedule |
| GET | `/health` | Public | Health check |

---

## Scaling Beyond 1000 Users

This setup handles 1000+ users out of the box. For further scale:

- **Horizontal scaling:** Run multiple `api` containers behind a load balancer
- **Database connection pooling:** PgBouncer in front of PostgreSQL
- **Caching:** Add Redis for sessions and frequent queries
- **CDN:** Serve the frontend HTML via Cloudflare or similar
- **Monitoring:** Add Prometheus + Grafana, or use Datadog/New Relic

---

## Security Checklist
- [ ] Change `admin` default password after first login
- [ ] Set a strong `JWT_SECRET` (64+ random chars)
- [ ] Set `CORS_ORIGIN` to your specific domain
- [ ] Enable HTTPS via Nginx + Let's Encrypt
- [ ] Set `NODE_ENV=production`
- [ ] Run behind a firewall (only expose ports 80/443)
