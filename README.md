# Briefly RSS Platform — React + Node.js + MongoDB

A full-stack RSS/Atom reader with user accounts, saved/read state, feed categories, pagination, dark mode, and in-app article extraction.

## Requirements
- Node.js 18+
- MongoDB local instance or MongoDB Atlas connection string

## Setup
1. Run `npm install`.
2. Copy `.env.example` to `.env` and configure:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/briefly
JWT_SECRET=use-a-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
```

3. Run `npm run dev` and open http://localhost:5173.

## Included functionality
1. Authentication — signup, login, JWT-protected API, and logout.
2. MongoDB — users, hashed passwords, subscriptions, categories, read IDs, and saved IDs.
3. Categories — assign categories when adding feeds and filter by category.
4. Pagination — server-side page/limit pagination.
5. Dark mode — theme preference stored in browser localStorage.
6. Full article reader — Mozilla Readability extraction where publisher sites permit it.

## API overview
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET/POST /api/feeds`
- `PATCH/DELETE /api/feeds/:id`
- `GET /api/feeds/articles?page=1&limit=10`
- `PATCH /api/feeds/state`
- `GET /api/reader?url=...`

## Remove legacy admin data from an existing database
The application no longer uses admin roles or admin dashboard data. To remove the old `role` field from existing MongoDB user documents, run once in `mongosh` against the Briefly database:

```javascript
use briefly
db.users.updateMany({}, { $unset: { role: "" } })
```

This only removes the obsolete role field. It preserves user accounts, feeds, bookmarks, and read status.

## Production notes
Before public deployment, add HTTPS, secure session handling, login and feed-fetch rate limits, email verification/password reset, HTML sanitization for extracted article content, exact CORS origins, monitoring, tests, and database backups. Keep `.env` private and use strong secrets.

Some publishers block automated extraction or require JavaScript. The original publisher link remains available as a fallback.
