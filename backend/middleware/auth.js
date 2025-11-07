const jwt = require('jsonwebtoken');
const { db } = require('../database/db');

// Middleware pour vérifier l'authentification
const authenticateToken = (req, res, next) => {
    // Supporter Authorization: Bearer <token> OU cookie httpOnly adminToken
    const authHeader = req.headers['authorization'];
    const bearerToken = authHeader && authHeader.split(' ')[1];
    const cookieToken = req.cookies && req.cookies.adminToken;
    const token = bearerToken || cookieToken;

    if (!token) {
        return res.status(401).json({ 
            error: 'Token d\'accès requis',
            message: 'Veuillez vous connecter pour accéder à cette ressource'
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ 
                error: 'Token invalide',
                message: 'Votre session a expiré, veuillez vous reconnecter'
            });
        }

        // Vérifier que l'utilisateur existe toujours en base
        db.get('SELECT id, email, name, role, is_active FROM admins WHERE id = ?', [user.id], (err, row) => {
            if (err) {
                return res.status(500).json({ 
                    error: 'Erreur de vérification',
                    message: 'Erreur lors de la vérification de l\'utilisateur'
                });
            }

            if (!row || !row.is_active) {
                return res.status(401).json({ 
                    error: 'Utilisateur non trouvé ou désactivé',
                    message: 'Votre compte n\'est plus actif'
                });
            }

            req.user = row;
            next();
        });
    });
};

// Middleware pour vérifier les rôles
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ 
                error: 'Non authentifié',
                message: 'Vous devez être connecté'
            });
        }

        const userRole = req.user.role;
        const allowedRoles = Array.isArray(roles) ? roles : [roles];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({ 
                error: 'Accès refusé',
                message: 'Vous n\'avez pas les permissions nécessaires'
            });
        }

        next();
    };
};

// Middleware pour logger les activités
const logActivity = (action, details = '') => {
    return (req, res, next) => {
        // Intercepter la réponse pour logger après l'action
        const originalSend = res.send;
        res.send = function(data) {
            // Logger l'activité si la requête a réussi
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const logData = {
                    request_id: req.params.id || req.body.request_id || null,
                    admin_id: req.user ? req.user.id : null,
                    action: action,
                    details: details,
                    ip_address: req.ip || req.connection.remoteAddress,
                    user_agent: req.get('User-Agent') || ''
                };

                db.run(
                    'INSERT INTO activity_logs (request_id, admin_id, action, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?)',
                    [logData.request_id, logData.admin_id, logData.action, logData.details, logData.ip_address, logData.user_agent],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de l\'enregistrement de l\'activité:', err);
                        }
                    }
                );
            }

            // Appeler la méthode send originale
            originalSend.call(this, data);
        };

        next();
    };
};

module.exports = {
    authenticateToken,
    requireRole,
    logActivity
};
