const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();
const jwt = require('jsonwebtoken');
const { initDatabase, createDefaultAdmin } = require('./database/db');

const app = express();
const PORT = process.env.PORT || 3000;
// Timestamp de démarrage pour invalider les sessions après redémarrage
global.__SERVER_STARTED_AT = Date.now();

// Middleware de sécurité basique
// En dev, on assouplit certaines politiques pour éviter les blocages des CDN
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' }
}));
app.use(cors({
    origin: ['http://localhost:8080', 'http://localhost:3000', 'http://127.0.0.1:8080', 'http://127.0.0.1:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Autoriser les scripts/styles CDN nécessaires au frontend (CSP)
app.use((req, res, next) => {
    const isDev = (process.env.NODE_ENV || 'development') === 'development';
    const csp = isDev
        ? [
            "default-src 'self' data: blob: https:",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
            "style-src 'self' 'unsafe-inline' https:",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data: https:",
            "connect-src 'self' http://localhost:3000 http://127.0.0.1:3000 https:",
          ].join('; ')
        : [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://unpkg.com https://cdnjs.cloudflare.com",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
            "img-src 'self' data: blob:",
            "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
            "connect-src 'self' http://localhost:3000 http://127.0.0.1:3000",
          ].join('; ');
    res.setHeader('Content-Security-Policy', csp);
    next();
});

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Trop de requêtes depuis cette IP, veuillez réessayer plus tard.'
});
app.use('/api/', limiter);

// Middleware pour parser JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Servir les fichiers statiques
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// Servir le frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// Route homepage
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Initialisation base de données au démarrage
(async () => {
    try {
        await initDatabase();
        await createDefaultAdmin();
    } catch (e) {
        console.error('Erreur d\'initialisation de la base:', e);
    }
})();

// Routes API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/admin', require('./routes/admin'));

// Route health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        message: 'Serveur LYKYD opérationnel',
        timestamp: new Date().toISOString()
    });
});

// Route login
app.get('/login', (req, res) => {
    // Si déjà authentifié, rediriger vers /admin
    const token = req.cookies && req.cookies.adminToken;
    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            if (decoded && decoded.iat && (decoded.iat * 1000) < global.__SERVER_STARTED_AT) {
                throw new Error('Session expirée par redémarrage');
            }
            return res.redirect('/admin');
        } catch (e) {
            // token invalide -> continuer vers login
        }
    }
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Protection de la page admin (via cookie JWT)
app.get('/admin', (req, res) => {
    const token = (req.cookies && req.cookies.adminToken) || null;
    if (!token) {
        return res.redirect('/login');
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded || (decoded.iat * 1000) < global.__SERVER_STARTED_AT) {
            return res.redirect('/login');
        }
        return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
    } catch (e) {
        return res.redirect('/login');
    }
});

// Gestion des erreurs 404
app.use('/api/*', (req, res) => {
    res.status(404).json({
        error: 'Route API non trouvée',
        message: 'L\'endpoint API demandé n\'existe pas'
    });
});

// Gestion d'erreurs global
app.use((err, req, res, next) => {
    console.error('Erreur serveur:', err);
    res.status(err.status || 500).json({
        error: 'Erreur interne du serveur',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Une erreur est survenue'
    });
});

// Démarrage du serveur
app.listen(PORT, () => {
    console.log(`🚀 Serveur LYKYD démarré sur le port ${PORT}`);
    console.log(`📊 Interface admin: http://localhost:${PORT}/admin`);
    console.log(`🔗 Login: http://localhost:${PORT}/login`);
    console.log(`🔗 API Health: http://localhost:${PORT}/api/health`);
});

module.exports = app;