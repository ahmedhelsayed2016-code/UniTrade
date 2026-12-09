# UniTrade | Campus Marketplace

UniTrade is a CS309 university project. It gives students one place to buy and sell second-hand items such as textbooks, electronics, and campus supplies.

**Live demo:** [UniTrade on Vercel](https://unitrade-gamma.vercel.app/)

## Features

- Browse, search, and filter listings in a paginated marketplace.
- Create and manage listings with photos; save favorites and add items to a cart.
- Send and respond to purchase requests, and leave reviews.
- Report listings for moderator review.
- View and manage platform records from the Admin Dashboard.

## User roles

| Role | What they can do |
| --- | --- |
| Student | Buy and sell, manage listings and purchase requests, leave reviews, and report listings. |
| Moderator | Review reported listings and take moderation actions. |
| Administrator | Manage users, listings, and other platform records from the Admin Dashboard. |

## Technologies

- **Frontend:** React, Vite, React Router, and Axios
- **Backend:** Node.js, Express, and Mongoose
- **Database, images, and email:** MongoDB Atlas, Cloudinary, and Nodemailer (SMTP)
- **Hosting:** Vercel

## Run locally

Use Node.js 24 LTS, npm, and a MongoDB connection. Use a development database rather than the live project database.

```sh
git clone https://github.com/ahmedhelsayed2016-code/UniTrade.git
cd UniTrade
npm ci --prefix backend
npm ci --prefix frontend
```

Copy [`backend/.env.example`](backend/.env.example) to `backend/.env` and fill in your own values. Then run these commands in separate terminals, both from the repository root:

```sh
npm run dev --prefix backend
```

```sh
npm run dev --prefix frontend
```

Open [http://localhost:5173](http://localhost:5173). Vite forwards API calls to the backend at port 5000. If you change that port, set `API_PROXY_TARGET` in the frontend terminal to the new backend URL.

To build the frontend, run `npm run build --prefix frontend`. To create the first administrator for **your own development database**, run `node scripts/createAdmin.js EMAIL FIRST_NAME LAST_NAME USERNAME` from `backend/` and follow the password prompt.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` or `MONGODB_URI` | MongoDB connection string, including the intended database. Set one. |
| `JWT_SECRET` | Required signing secret. Use a long, random value. |
| `PORT`, `FRONTEND_ORIGIN` | Backend port and frontend URL. Local defaults are `5000` and `http://localhost:5173`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Required for uploading and managing images. |
| `MAIL_MODE`, `NODE_ENV` | Use `outbox` with `development` for local email testing, or `smtp` for real email. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | SMTP settings for account email. The default port is `587`. |

Local email testing writes messages to `backend/.mail-outbox/`. For production SMTP, set `FRONTEND_ORIGIN` to the HTTPS site URL. Keep real values in your local `.env` or deployment settings, never in Git.

## Team

- أحمد حسين عبد العاطي السيد
- بسملة محمد محمود محمود
- خديجة محمد طه عبد الهادي
- شيماء سمير سيد أحمد
- مصطفى محمد عبد العال فتوح
- ميار محمد عبد القادر عمر
