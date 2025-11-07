const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { db } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Validation des données de connexion (email OU nom)
const loginValidation = [
    body('email').trim().isLength({ min: 1 }).withMessage('Identifiant requis'),
    body('password').isLength({ min: 1 }).withMessage('Mot de passe requis')
];

// Route de connexion
router.post('/login', loginValidation, (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { email, password } = req.body; // "email" peut contenir un email OU un nom

    db.get('SELECT * FROM admins WHERE (email = ? OR name = ?) AND is_active = 1', [email, email], (err, user) => {
        if (err) {
            console.error('Erreur de base de données:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la connexion'
            });
        }

        if (!user) {
            return res.status(401).json({
                error: 'Identifiants invalides',
                message: 'Email ou mot de passe incorrect'
            });
        }

        // Vérifier le mot de passe
        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err) {
                console.error('Erreur de comparaison de mot de passe:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la vérification du mot de passe'
                });
            }

            if (!isMatch) {
                return res.status(401).json({
                    error: 'Identifiants invalides',
                    message: 'Email ou mot de passe incorrect'
                });
            }

            // Générer le token JWT
            const token = jwt.sign(
                { 
                    id: user.id, 
                    email: user.email, 
                    role: user.role 
                },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
            );

            // Définir le cookie avec le token
            res.cookie('adminToken', token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                maxAge: 24 * 60 * 60 * 1000 // 24 heures
            });

            // Retourner les informations de l'utilisateur (sans le mot de passe)
            const userInfo = {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                created_at: user.created_at
            };

            // Logger la connexion
            try {
                db.run(
                    'INSERT INTO activity_logs (admin_id, action, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
                    [user.id, 'LOGIN', 'Connexion réussie', req.ip || req.connection.remoteAddress, req.get('User-Agent') || '']
                );
            } catch(e) {}

            res.json({
                message: 'Connexion réussie',
                token,
                user: userInfo
            });
        });
    });
});

// Route pour vérifier le token et obtenir les infos de l'utilisateur
router.get('/me', authenticateToken, (req, res) => {
    res.json({
        user: {
            id: req.user.id,
            email: req.user.email,
            name: req.user.name,
            role: req.user.role,
            created_at: req.user.created_at
        }
    });
});

// Route pour changer le mot de passe
router.post('/change-password', [
    authenticateToken,
    body('currentPassword').isLength({ min: 1 }).withMessage('Mot de passe actuel requis'),
    body('newPassword').isLength({ min: 6 }).withMessage('Le nouveau mot de passe doit contenir au moins 6 caractères')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Récupérer l'utilisateur actuel
    db.get('SELECT password FROM admins WHERE id = ?', [userId], (err, user) => {
        if (err) {
            console.error('Erreur de base de données:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la récupération de l\'utilisateur'
            });
        }

        if (!user) {
            return res.status(404).json({
                error: 'Utilisateur non trouvé',
                message: 'L\'utilisateur n\'existe pas'
            });
        }

        // Vérifier le mot de passe actuel
        bcrypt.compare(currentPassword, user.password, (err, isMatch) => {
            if (err) {
                console.error('Erreur de comparaison de mot de passe:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la vérification du mot de passe'
                });
            }

            if (!isMatch) {
                return res.status(400).json({
                    error: 'Mot de passe incorrect',
                    message: 'Le mot de passe actuel est incorrect'
                });
            }

            // Hacher le nouveau mot de passe
            bcrypt.hash(newPassword, 10, (err, hashedPassword) => {
                if (err) {
                    console.error('Erreur de hachage:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Erreur lors du hachage du mot de passe'
                    });
                }

                // Mettre à jour le mot de passe
                db.run(
                    'UPDATE admins SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [hashedPassword, userId],
                    function(err) {
                        if (err) {
                            console.error('Erreur de mise à jour:', err);
                            return res.status(500).json({
                                error: 'Erreur serveur',
                                message: 'Erreur lors de la mise à jour du mot de passe'
                            });
                        }

                        res.json({
                            message: 'Mot de passe mis à jour avec succès'
                        });
                    }
                );
            });
        });
    });
});

// Route pour se déconnecter (côté client principalement)
router.post('/logout', authenticateToken, (req, res) => {
    // Supprimer le cookie
    res.clearCookie('adminToken');
    try {
        db.run(
            'INSERT INTO activity_logs (admin_id, action, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, 'LOGOUT', 'Déconnexion', req.ip || req.connection.remoteAddress, req.get('User-Agent') || '']
        );
    } catch(e) {}
    res.json({
        message: 'Déconnexion réussie'
    });
});

module.exports = router;
