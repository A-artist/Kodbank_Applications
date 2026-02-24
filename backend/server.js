require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const mysql = require('mysql2/promise');

const app = express();

// Middleware
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Database Connection Pool
let pool = null;
let dbReady = false;

async function initDatabase() {
    try {
        pool = mysql.createPool({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'kodbank',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        // Test the connection
        const connection = await pool.getConnection();
        connection.release();
        console.log('Database connected successfully');

        // Create tables if they don't exist
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS KodUser (
                uid VARCHAR(36) PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) NOT NULL,
                password VARCHAR(255) NOT NULL,
                balance DECIMAL(15, 2) DEFAULT 100000,
                phone VARCHAR(20),
                role ENUM('Customer') DEFAULT 'Customer',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.execute(`
            CREATE TABLE IF NOT EXISTS UserToken (
                tid VARCHAR(36) PRIMARY KEY,
                token TEXT NOT NULL,
                uid VARCHAR(36),
                expiry DATETIME NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (uid) REFERENCES KodUser(uid) ON DELETE CASCADE
            )
        `);

        console.log('Database tables created successfully');
    } catch (error) {
        console.error('Database initialization error:', error.message);
        console.log('Running in DEMO MODE without database');
        pool = null;
    }
    dbReady = true;
}

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'kodbank_super_secret_key_2024';
const TOKEN_EXPIRY = '24h';

// Helper function to verify JWT
function verifyToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
}

// Clean up expired tokens periodically
async function cleanupExpiredTokens() {
    try {
        if (pool) {
            await pool.execute('DELETE FROM UserToken WHERE expiry < NOW()');
        }
    } catch (error) {
        console.error('Token cleanup error:', error.message);
    }
}

// Run cleanup every hour
setInterval(cleanupExpiredTokens, 60 * 60 * 1000);

// ==================== ROUTES ====================

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Kodbank API is running', demoMode: !pool });
});

// Register endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { uid, username, password, email, phone, role } = req.body;

        // Validation
        if (!uid || !username || !password || !email || !phone) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Validate role - only Customer allowed
        if (role && role !== 'Customer') {
            return res.status(400).json({ error: 'Only Customer role is allowed' });
        }

        // Check if username already exists (only if database is available)
        if (pool) {
            try {
                const [existingUser] = await pool.execute(
                    'SELECT uid FROM KodUser WHERE username = ?',
                    [username]
                );

                if (existingUser.length > 0) {
                    return res.status(409).json({ error: 'Username already exists' });
                }
            } catch (err) {
                console.error('Error checking user:', err.message);
            }
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert user
        if (pool) {
            await pool.execute(
                'INSERT INTO KodUser (uid, username, email, password, balance, phone, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [uid, username, email, hashedPassword, 100000, phone, 'Customer']
            );
        }

        res.status(201).json({
            message: pool ? 'Registration successful' : 'Registration successful (demo mode)',
            redirect: '/login'
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Registration failed: ' + error.message });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        let user = null;
        let userRole = 'Customer';

        if (pool) {
            // Get user from database
            const [users] = await pool.execute(
                'SELECT uid, username, password, role FROM KodUser WHERE username = ?',
                [username]
            );

            if (users.length === 0) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            user = users[0];

            // Verify password
            const isValidPassword = await bcrypt.compare(password, user.password);
            if (!isValidPassword) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            userRole = user.role;
        } else {
            // Demo mode - accept any password
            user = { uid: uuidv4(), username };
            console.log('Demo mode login:', username);
        }

        // Generate JWT token
        const token = jwt.sign(
            { username: user.username, role: userRole },
            JWT_SECRET,
            { expiresIn: TOKEN_EXPIRY }
        );

        // Calculate expiry
        const expiry = new Date();
        expiry.setHours(expiry.getHours() + 24);

        // Store token in database
        if (pool && user.uid) {
            // Delete existing tokens for this user
            await pool.execute('DELETE FROM UserToken WHERE uid = ?', [user.uid]);

            // Insert new token
            await pool.execute(
                'INSERT INTO UserToken (tid, token, uid, expiry) VALUES (?, ?, ?, ?)',
                [uuidv4(), token, user.uid, expiry]
            );
        }

        // Set HTTP-only cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 24 * 60 * 60 * 1000 // 24 hours
        });

        res.json({
            message: 'Login successful',
            user: { username: user.username, role: userRole }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed: ' + error.message });
    }
});

// Logout endpoint
app.post('/api/logout', async (req, res) => {
    try {
        const token = req.cookies.token;

        if (token && pool) {
            await pool.execute('DELETE FROM UserToken WHERE token = ?', [token]);
        }

        res.clearCookie('token');
        res.json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Logout failed' });
    }
});

// Verify token endpoint
app.get('/api/verify', async (req, res) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({ error: 'No token provided' });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }

        // Check if token exists in database and is not expired (only if database is available)
        if (pool) {
            const [tokens] = await pool.execute(
                'SELECT expiry FROM UserToken WHERE token = ?',
                [token]
            );

            if (tokens.length === 0) {
                return res.status(401).json({ error: 'Token not found' });
            }

            if (new Date(tokens[0].expiry) < new Date()) {
                return res.status(401).json({ error: 'Token expired' });
            }
        }

        res.json({
            valid: true,
            user: { username: decoded.username, role: decoded.role }
        });
    } catch (error) {
        console.error('Verify error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// Check balance endpoint
app.get('/api/balance', async (req, res) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }

        // Check if token exists in database and is not expired (only if database is available)
        if (pool) {
            const [tokens] = await pool.execute(
                'SELECT expiry FROM UserToken WHERE token = ?',
                [token]
            );

            if (tokens.length === 0) {
                return res.status(401).json({ error: 'Token not found' });
            }

            if (new Date(tokens[0].expiry) < new Date()) {
                return res.status(401).json({ error: 'Token expired' });
            }

            // Get user balance
            const [users] = await pool.execute(
                'SELECT balance FROM KodUser WHERE username = ?',
                [decoded.username]
            );

            if (users.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            res.json({ balance: users[0].balance });
        } else {
            // Demo mode - return dummy balance
            res.json({ balance: 100000 });
        }
    } catch (error) {
        console.error('Balance error:', error);
        res.status(500).json({ error: 'Failed to fetch balance' });
    }
});

// Start server
const PORT = process.env.PORT || 5000;

initDatabase().then(() => {
    app.listen(PORT, () => {
        console.log(`Kodbank server running on port ${PORT}`);
        console.log(pool ? 'Database: Connected' : 'Database: Demo mode (no connection)');
    });
}).catch(err => {
    console.error('Failed to initialize server:', err);
    // Start server anyway in demo mode
    dbReady = true;
    app.listen(PORT, () => {
        console.log(`Kodbank server running on port ${PORT} (demo mode)`);
    });
});
