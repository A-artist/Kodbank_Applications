# Kodbank - Secure Banking Application

A modern, secure banking web application built with React (frontend) and Node.js + Express (backend).

## Features

- **User Registration**: Secure account creation with password encryption
- **User Login**: JWT-based authentication with HTTP-only cookies
- **Dashboard**: Protected route accessible only after login
- **Check Balance**: View account balance with confetti celebration animation
- **Security**: Token verification, expiry checks, password hashing

## Tech Stack

### Frontend
- React 18
- React Router DOM
- Canvas Confetti (for animations)

### Backend
- Node.js + Express
- JWT (JSON Web Tokens)
- bcrypt (password hashing)
- MySQL (Aiven)

## Project Structure

```
Bank_application_project/
├── backend/
│   ├── .env              # Environment variables
│   ├── package.json      # Backend dependencies
│   └── server.js         # Express server with all API routes
│
└── frontend/
    ├── public/
    │   └── index.html    # HTML template
    ├── src/
    │   ├── pages/
    │   │   ├── Login.js      # Login page
    │   │   ├── Register.js   # Registration page
    │   │   └── Dashboard.js  # User dashboard
    │   ├── App.js        # Main React app
    │   ├── App.css       # Global styles
    │   └── index.js      # React entry point
    └── package.json      # Frontend dependencies
```

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MySQL Database (Aiven or local)

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure database:
   - Edit `.env` file with your Aiven MySQL credentials
   - Replace the placeholder values with your actual database details:
     ```
     DB_HOST=your-host
     DB_USER=your-username
     DB_PASSWORD=your-password
     DB_NAME=kodbank
     ```

4. Start the backend server:
   ```bash
   npm start
   ```

   The server will run on port 5000.

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the React development server:
   ```bash
   npm start
   ```

   The application will open at http://localhost:3000

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/register` | User registration |
| POST | `/api/login` | User login |
| POST | `/api/logout` | User logout |
| GET | `/api/verify` | Verify JWT token |
| GET | `/api/balance` | Get user balance (protected) |

## Database Schema

### KodUser Table
- `uid` (VARCHAR, PRIMARY KEY)
- `username` (VARCHAR, UNIQUE)
- `email` (VARCHAR)
- `password` (VARCHAR, encrypted)
- `balance` (DECIMAL, default 100000)
- `phone` (VARCHAR)
- `role` (ENUM, default 'Customer')

### UserToken Table
- `tid` (VARCHAR, PRIMARY KEY)
- `token` (TEXT)
- `uid` (VARCHAR, FOREIGN KEY)
- `expiry` (DATETIME)

## Security Features

- Passwords hashed with bcrypt
- JWT tokens with 24-hour expiry
- HTTP-only cookies for token storage
- Token validation on every protected request
- Role-based access control (Customer only)

## Demo Mode

The application can run in demo mode without a database. In this mode:
- Registration always succeeds
- Login accepts any username/password
- Balance returns the default 100000 value

To enable full functionality, configure the database in the `.env` file.

## License

MIT
