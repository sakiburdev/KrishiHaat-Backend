# KrishiHaat - Server

![Node.js](https://img.shields.io/badge/Node.js-Express%205-339933) ![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47a248) ![Stripe](https://img.shields.io/badge/Payments-Stripe-635bff) ![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285f4)

REST API for **KrishiHaat**, a farm-to-home harvest pre-order platform for Bangladesh. Verified farmer groups sell an upcoming harvest directly to buyers before it is picked. Buyers pre-order kilograms and pay online, and the farmer delivers after the harvest.

## Live links

| What | Link |
|---|---|
| API | Pending first Vercel deployment (update this table after deploying) |
| Live website | Pending first Vercel deployment (update this table after deploying) |
| Server repository | https://github.com/sakiburdev/KrishiHaat-Backend |
| Client repository | https://github.com/sakiburdev/KrishiHaat-Frontend |

## Test accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@krishihaat.com | Admin@123 |
| Operator (verified) | operator1@krishihaat.com | Operator@123 |
| Operator (verified) | operator2@krishihaat.com | Operator@123 |
| Operator (not verified) | operator3@krishihaat.com | Operator@123 |
| User (buyer) | user@krishihaat.com | User@123 |
| User (buyer) | buyer2@krishihaat.com | User@123 |
| User (buyer, has an unreviewed delivered order) | buyer3@krishihaat.com | User@123 |

Stripe test card: `4242 4242 4242 4242`, any future date, any CVC.

## Architecture

The server follows a feature-based modular pattern. Every feature lives in `src/modules/<name>/` with its own routes, controller, service and Mongoose model.

```
request -> routes -> middleware (verifyToken, role check) -> controller -> service -> model -> MongoDB
```

| Module | Purpose |
|---|---|
| user | Own profile (read and update) |
| crop | Crop master data (admin CRUD, public list of active crops) |
| batch | Harvest batches: list with search, filter, sort and pagination, create, edit, status changes, delete, buyer list |
| order | Pre-orders, the buyer's own orders and statistics, reviews |
| payment | Stripe checkout results, payment history |
| ai | Google Gemini features (no model: it uses no collection) |
| stats | Operator and admin statistics with aggregation (no model) |
| admin | Users, operator verification, all batches, all payments (no model) |

Shared code lives in `src/config`, `src/lib` and `src/middleware`. Every response uses one format: `{ success, message, data }`, or `{ success: false, message, code, errors }` for errors.

## Data model (exactly five collections)

| Collection | Holds |
|---|---|
| users | BetterAuth's `user` collection with extra fields: role, phone, district, address, farmName, isVerified |
| crops | Crop master list: name (unique), category, image, season, description, isActive |
| batches | One upcoming harvest: crop, district, harvest date, total and available kg, price, minimum order, delivery charge, status, operator info |
| orders | A buyer's pre-order: copied batch details, quantity, prices, total, status, payment status, transaction id |
| payments | Every transaction record: VALID, FAILED or CANCELLED |

BetterAuth also creates its own `session`, `account`, `verification` and `jwks` collections. They are not counted in the five.

## Challenges implemented

1. **Server-side search, filter and sort:** `GET /api/batches?search=&category=&district=&sort=` builds the MongoDB query in the batch service. User text is escaped before it is used in a regular expression.
2. **Token verification and role middlewares:** `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` (401 for a missing or invalid token, 403 for a wrong role). Creating or changing a batch also needs a verified operator. Data is always filtered by the email inside the token.
3. **Server-side pagination:** `page` and `limit` (default 9). The response contains the batches, total, page and totalPages. A stable sort keeps pages consistent.
4. **No overselling:** after a payment is verified, the kilograms are reduced with a single atomic conditional update (`findOneAndUpdate` with `availableKg >= quantity` and `$inc`). If the kilograms are gone, the order becomes cancelled with refund pending, the VALID payment record is kept and the buyer sees a clear message.

## API overview

| Method and path | Access |
|---|---|
| GET /api/batches , GET /api/batches/:id , GET /api/batches/:id/reviews , GET /api/crops | Public |
| POST /api/orders , GET /api/orders/my , GET /api/orders/stats , GET /api/orders/:id , POST /api/orders/:id/review | User |
| GET /api/payments/my , POST /api/ai/chat | User |
| GET /api/payments/success , /fail , /cancel | Browser return URLs; verified with Stripe before any state change |
| POST /api/payments/webhook | Stripe-signed webhook (raw body, signature verified) |
| POST /api/batches , PATCH /api/batches/:id , DELETE /api/batches/:id , PATCH /api/batches/:id/status | Verified operator |
| GET /api/batches/my , GET /api/batches/:id/orders , GET /api/operator/stats , POST /api/ai/batch-description | Operator |
| GET /api/users/me , PATCH /api/users/me | Any logged-in user |
| POST, PATCH, DELETE /api/crops , GET /api/admin/crops , GET /api/admin/users , PATCH /api/admin/users/:id/verify , GET /api/admin/batches , GET /api/admin/payments , GET /api/admin/stats | Admin |
| /api/auth/* | BetterAuth |

## Payment flow (Stripe)

1. The buyer sends the order form to `POST /api/orders`.
2. The server checks every rule, **calculates the total itself**, saves the order as pending and unpaid with a unique transaction id and creates a Stripe Checkout session in USD using `BDT_TO_USD_RATE`.
3. The buyer pays on the Stripe page.
4. Stripe sends a signed `checkout.session.completed` webhook (and `checkout.session.async_payment_succeeded` for delayed payment methods) to `POST /api/payments/webhook`. The raw body is verified with `STRIPE_WEBHOOK_SECRET`. This confirms a successful payment even if the buyer never returns to the success URL.
5. When the buyer returns to `/api/payments/success` (or cancel/fail), the server also asks Stripe for the session and verifies status, transaction id, order reference, currency and amount. Cancel/fail never close a session that Stripe reports as paid; open sessions are expired first.
6. Confirmation claims the order once, saves a unique VALID payment record, and reduces the batch kilograms with a single atomic conditional update inside one MongoDB transaction. If the kilograms are gone, the order becomes cancelled with refund pending and the VALID payment is kept for manual refund.
7. Cancelled, failed or expired checkouts close only still-pending unpaid orders and record a CANCELLED or FAILED transaction. A buyer loading their orders checks Stripe for stale pending checkouts before marking them failed.

Duplicate or out-of-order webhook events and retried success redirects are idempotent: an already-paid order is not charged or deducted twice, and a late event cannot close a paid order. There is no automatic Stripe refund call; refund-pending orders are handled manually.

## AI module (Google Gemini)

- `POST /api/ai/chat` (buyers): the Harvest Assistant. The system instruction makes it a friendly KrishiHaat helper that stays on topic. Every request includes the open batches and crops from the database, so it only recommends real batches. It answers in the language of the question, keeps a short history and shows a friendly message when the free quota is reached. A small per-user rate limit protects the free tier.
- `POST /api/ai/batch-description` (operators): writes a short batch description from a crop, district and a few keywords.

The Gemini key exists only in the server environment. The client never talks to Gemini.

## Business rules enforced on the server

- Only a verified operator can create a batch, and only from an active crop
- Orders are accepted only for open batches whose harvest date has not passed
- Quantity must be a whole number, at least the minimum order and at most the available kilograms
- A batch can be edited only while open, and total kg can never go below the kilograms already sold
- A batch with paid orders cannot be deleted. A crop used by a batch cannot be deleted
- Batch status changes follow open to dispatched to delivered, or open to cancelled. Orders follow the batch, and a cancelled batch turns its paid orders into refund pending
- Registration can only create a user or an operator. The admin is created by the seed script
- Updating a crop name/category refreshes the copied values on its batches; updating an operator's name/farm refreshes the copied values on their batches. Orders keep their historical snapshot of batch/operator/buyer details

## Notes for reviewers

- **Stripe instead of SSLCommerz** (agreed with the mentor, see the payment flow above). SSLCommerz's `valId` is stored as `paymentIntentId`, and payments also keep the USD amount and exchange rate.
- **JWT:** BetterAuth's JWT plugin signs tokens with a key pair stored in the database. The server verifies them through the public JWKS, so no shared JWT secret exists.
- **`ai`, `stats` and `admin` modules have no Mongoose model** because the project must use exactly five collections. They use the other modules' models.
- Revenue figures count the amounts of VALID payments. Money waiting for a refund is shown separately on the transactions page.

## Tech stack and npm packages

| Package | Used for |
|---|---|
| express (v5), cors, dotenv | Server, CORS, configuration |
| mongoose, mongodb | Database models and the BetterAuth adapter connection |
| better-auth, @better-auth/mongo-adapter | Authentication, Google login, JWT plugin |
| jose | JWT verification with the public key set |
| stripe | Payments |
| @google/genai | Google Gemini |

## Run locally

```
npm install
npm run seed -- --yes
npm start
```

Copy `.env.example` to `.env` and fill in your values first. The seed command **erases the database** and creates demo data (10 crops, 15+ batches, orders and payments, and the demo accounts above). Never run seed against production.

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (default 5000) | Local server port. |
| `NODE_ENV` | No (default `development`) | Set `production` on Vercel; production requires HTTPS public URLs and `STRIPE_WEBHOOK_SECRET`. |
| `BETTER_AUTH_URL` | Yes | Public base URL used by BetterAuth for JWT issuer/audience and OAuth callbacks. Local: `http://localhost:5000`. Production: the frontend HTTPS URL (auth is proxied through Next.js `/api/auth/*` rewrites). |
| `CLIENT_URL` | Yes | Public frontend URL allowed by CORS/trusted origins and used for payment redirects. |
| `SERVER_URL` | Yes | Public backend URL used for `/api/auth/jwks` verification and Stripe success/cancel return URLs. Production: backend HTTPS URL. Local: `http://localhost:5000`. |
| `MONGODB_URI` | Yes | MongoDB connection string. The database name is fixed to `KrishiHaat`. |
| `BETTER_AUTH_SECRET` | Yes | Long random secret for BetterAuth. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional (both or neither) | Enables Google login. Add `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI (on production this is `<frontend>/api/auth/callback/google`). |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key (`sk_test_...` for local/demo, `sk_live_...` for live). Never expose to the client. |
| `STRIPE_WEBHOOK_SECRET` | Yes in production | Signing secret (`whsec_...`) for the Stripe webhook endpoint `https://<backend>/api/payments/webhook`. |
| `BDT_TO_USD_RATE` | No (default 120) | BDT per 1 USD used for server-side Stripe amount conversion. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional | Server-only Google Gemini key/model for the AI assistant and batch description writer. |

For local webhook testing, forward Stripe test events to the local server:

```bash
stripe listen --forward-to localhost:5000/api/payments/webhook
```

Use the printed `whsec_...` as `STRIPE_WEBHOOK_SECRET` and send test events with the Stripe CLI, or trigger them from the Stripe Dashboard after deploying.

## Deploy to Vercel (CLI)

This repository is the backend Vercel project. `index.js` exports the existing Express app from `src/app.js` without calling `app.listen()`, and `vercel.json` routes every path to `index.js` with `@vercel/node`. Local `npm start` still uses `src/server.js`.

Deployment order:

1. Deploy the backend preview to get its HTTPS URL (below).
2. Deploy the frontend and note its production HTTPS URL.
3. In Vercel backend Project Settings, add all variables in the table above: `CLIENT_URL` and `BETTER_AUTH_URL` = frontend URL, `SERVER_URL` = backend URL, `STRIPE_WEBHOOK_SECRET` = webhook endpoint secret, plus MongoDB/BetterAuth/Stripe/Gemini keys as needed.
4. In the Stripe Dashboard, add the webhook endpoint `https://<backend>/api/payments/webhook` and subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`; use its signing secret for `STRIPE_WEBHOOK_SECRET`.
5. Redeploy backend production with `vercel --prod`, then deploy frontend with its `NEXT_PUBLIC_API_URL` set to the backend production URL.

From this repository directory in the VS Code terminal:

```bash
vercel login
vercel link
vercel env add MONGODB_URI production
vercel env add BETTER_AUTH_SECRET production
vercel env add STRIPE_SECRET_KEY production
vercel env add STRIPE_WEBHOOK_SECRET production
vercel env add CLIENT_URL production
vercel env add BETTER_AUTH_URL production
vercel env add SERVER_URL production
vercel env add BDT_TO_USD_RATE production
vercel          # preview deployment
vercel --prod   # production deployment
```

There is no server build script: Vercel installs dependencies and bundles `index.js` with `@vercel/node`. Test `GET https://<backend>/` (health) and `POST https://<backend>/api/payments/webhook` after deployment. Update the **Live links** table after the first successful deployment.
