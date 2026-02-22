# Step 1.2.2: Technical Specification

## 1. Project Structure

This section defines the complete folder structure for both backend and frontend applications, following industry best practices for maintainability and scalability.

---

## Backend Project Structure

```
backend/
├── src/
│   ├── app.js            # Express app initialization
│   ├── server.js         # Server entry (starts DB init + app)
│   ├── config/           # Environment and DB configuration
│   ├── controllers/      # Request handling logic
│   ├── db/               # DB init, migrations runner, seed runner
│   ├── middleware/       # Auth and RBAC middleware
│   ├── routes/           # API route definitions
│   └── utils/            # Helper utilities (audit logger, JWT helpers)
├── migrations/           # Database migration files (SQL)
├── seeds/                # Seed data (SQL)
├── package.json          # Dependencies and scripts
└── Dockerfile            # Backend container build
```

### Backend Folder Explanation

* **controllers/**: Handles incoming requests and sends responses.
* **routes/**: Maps endpoints to controllers.
* **models/**: Defines database schemas and relationships.
* **middleware/**: Contains authentication, authorization, and tenant isolation logic.
* **services/**: Implements core business rules.
* **utils/**: Reusable helper functions.
* **config/**: Database connection and environment setup.
* **migrations/**: Version-controlled database schema changes.
* **tests/**: Automated test cases.

---

## Frontend Project Structure

```
frontend/
├── src/
│   ├── api/              # API clients and helpers
│   ├── components/       # Reusable UI components
│   ├── pages/            # Page-level components
│   ├── routes/           # Route definitions
│   ├── utils/            # Helper utilities
│   ├── App.jsx           # Root component
│   ├── App.css           # App styles
│   ├── main.jsx          # Application entry point
│   └── index.css         # Global styles
├── public/               # Static assets
├── package.json          # Dependencies and scripts
├── vite.config.js        # Vite config (API proxy)
└── Dockerfile            # Frontend container build
```

### Frontend Folder Explanation

* **components/**: Reusable UI elements.
* **pages/**: Represents application pages.
* **services/**: Handles API calls.
* **context/**: Manages authentication and shared state.
* **hooks/**: Encapsulates reusable logic.
* **styles/**: Global CSS or styling files.

---

## 2. Development Setup Guide

### Prerequisites

* Node.js v18 or later
* npm or yarn
* PostgreSQL v13+
* Git

---

### Environment Variables

Create a `.env` file in the backend directory with the following variables:

```
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=saas_db
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=your_jwt_secret_key_min_32_chars
JWT_EXPIRES_IN=24h
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

---

### Installation Steps

1. Clone the repository
2. Navigate to backend directory
3. Install dependencies:

   ```
   npm install
   ```
4. Navigate to frontend directory
5. Install frontend dependencies:

   ```
   npm install
   ```

---

### Running the Application Locally

#### Backend

```
npm run dev
```

This automatically runs migrations and seed data on startup.

#### Frontend

```
npm run dev
```

The frontend will connect to the backend via configured API base URL.

---

### Running Tests

#### Backend Tests

```
npm test
```

Tests include unit tests and API integration tests.

---

**Status:** Completed
