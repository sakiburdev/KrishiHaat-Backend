# 🌱 KrishiHaat — Backend API

This repository contains the backend REST API for **KrishiHaat**, a farm-to-home harvest pre-order platform.

The backend manages authentication, user roles, crops, harvest batches, pre-orders, payments, reviews, AI assistance, and dashboard statistics.

It provides secure APIs for the Next.js frontend and handles the application's core business logic using Node.js, Express, and MongoDB.

## 🔗 Live Application & Repositories

**Frontend:** https://krishihaat-frontend-rosy.vercel.app

**Backend API:** https://krishihaat-backend-sigma.vercel.app

**Server Repository:** https://github.com/sakiburdev/KrishiHaat-Backend.git

**Client Repository:** https://github.com/sakiburdev/KrishiHaat-Frontend.git

## 🎯 Project Purpose

KrishiHaat connects verified farmer groups directly with buyers through a harvest pre-order system.

The backend is responsible for securely managing the entire platform workflow:

- Managing users and role-based permissions.
- Managing crop information and harvest batches.
- Processing buyer pre-orders.
- Handling payment verification and transaction records.
- Preventing invalid orders and overselling.
- Managing ratings and reviews.
- Providing AI-powered harvest assistance.
- Generating dashboard statistics and revenue reports.

The goal is to provide a reliable, secure, and organized backend for a farm-to-home marketplace.

## 🔐 Demo Admin Credentials

**Admin Email:** admin@gmail.com

**Admin Password:** Krishi

## ✨ Key Features

### Authentication & Authorization
- Better Auth integration.
- Email and password authentication.
- Google authentication.
- Role-based access control for Buyer, Operator, and Admin.
- Operator verification system.
- Protected API routes.

### Crop Management
- Create, read, update, and delete crops.
- Manage crop categories.
- Activate and deactivate crops.
- Store crop information and image URLs.

### Harvest Batch Management
- Create and manage harvest batches.
- Connect batches with crops and operators.
- Track total and available quantities.
- Manage harvest dates, pricing, and delivery charges.
- Update batch status.
- Handle sold-out batches.

### Order Management
- Create buyer pre-orders.
- Validate order quantities on the server.
- Calculate order totals securely.
- Track order status.
- Manage operator and buyer order information.
- Prevent invalid or excessive orders.

### Payment Management
- Stripe payment integration.
- Create and manage payment transactions.
- Verify payment results on the server.
- Handle payment success, failure, and cancellation.
- Maintain payment records.
- Calculate revenue statistics.

### Rating & Review
- Manage buyer ratings and reviews.
- Store review information.
- Support product feedback.

### AI Integration
- Google Gemini API integration.
- AI-powered harvest assistant.
- Provides recommendations based on relevant available harvest data.
- Gemini API key remains on the server.

### Dashboard Statistics
- Buyer-related order and payment information.
- Operator sales and batch statistics.
- Admin user, batch, payment, and revenue statistics.
- MongoDB aggregation for analytical data.

### Database & Reliability
- MongoDB Atlas integration.
- Mongoose models and database operations.
- Server-side validation.
- Centralized error handling.
- Environment-based configuration.
- Seed data for development and demonstration.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Runtime | Node.js |
| Backend Framework | Express 5 |
| Language | JavaScript (ES Modules) |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | Better Auth |
| Authentication Adapter | @better-auth/mongo-adapter |
| Payment Gateway | Stripe |
| AI Integration | Google Gemini |
| Token / JWT Utilities | jose |
| Environment Variables | dotenv |
| Cross-Origin Requests | cors |

## 📦 NPM Packages Used

### Dependencies

- `express`
- `mongoose`
- `mongodb`
- `better-auth`
- `@better-auth/mongo-adapter`
- `@google/genai`
- `stripe`
- `jose`
- `cors`
- `dotenv`

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/sakiburdev/KrishiHaat-Backend.git
```

### 2. Navigate to the Project Directory

```bash
cd krishihaat-server
```

### 3. Install Dependencies

```bash
npm install
```


### 4. Start the Development Server

```bash
npm run dev
```

The backend will run at:

`http://localhost:5000`

## 🚀 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server with Node.js watch mode |
| `npm start` | Start the production server |
| `npm run seed -- --yes` | Clear existing application data and insert seed data |
| `npm run update-images` | Update seeded harvest batch image URLs |

**Important:** The seed command clears existing application data before inserting the seed data. Use it carefully.

## 💳 Payment Integration

KrishiHaat uses **Stripe** to process online payments.

The backend handles:

- Payment session and transaction processing.
- Server-side payment verification.
- Payment success, failure, and cancellation.
- Payment record management.
- Revenue reporting.

The application uses a configurable BDT-to-USD conversion rate through `BDT_TO_USD_RATE`.

## 🤖 AI Integration

The backend integrates Google Gemini through the `@google/genai` package.

The AI feature is handled on the Express server. The frontend communicates with the backend AI endpoint, keeping the Gemini API key private and secure.

The assistant can use relevant harvest batch information to provide useful recommendations to buyers.

## 🗄️ Database

The application uses MongoDB Atlas with Mongoose for database operations.

The main application data includes:

- Users
- Crops
- Batches
- Orders
- Payments

Better Auth also manages its authentication-related database records.

## 🌐 Deployment

The backend API is deployed on **Vercel**.
