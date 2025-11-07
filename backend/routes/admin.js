const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult, query } = require('express-validator');
const { db } = require('../database/db');
const { authenticateToken, requireRole, logActivity } = require('../middleware/auth');

const router = express.Router();

// Permissions par rôle (réduites à admin et consultant)
const ROLE_PERMISSIONS = {
    admin: [
        'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
        'change_status', 'add_comments', 'view_reports',
        'manage_admins', 'view_activity_logs', 'system_settings'
    ],
    consultant: [
        'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
        'change_status', 'add_comments', 'view_reports'
        // Pas de manage_admins / system_settings pour consultant
    ]
};

// Route pour lister tous les admins (admin uniquement)
router.get('/admins', authenticateToken, requireRole(['admin']), (req, res) => {
    const page = parseInt(req.query.page || '1', 10);
    const limit = parseInt(req.query.limit || '20', 10);
    const { search } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
        whereClause += ' AND (name LIKE ? OR email LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
    }

    const sql = `
        SELECT 
            id, email, name, role, permissions, is_active, created_at, updated_at
        FROM admins
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as total FROM admins ${whereClause}`;

    // Compter le total
    db.get(countQuery, params, (err, countRow) => {
        if (err) {
            console.error('Erreur de comptage:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors du comptage des administrateurs'
            });
        }

        const total = countRow.total;

        // Récupérer les admins
        db.all(sql, [...params, limit, offset], (err, rows) => {
            if (err) {
                console.error('Erreur de récupération:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la récupération des administrateurs'
                });
            }

            // Parser les permissions JSON
            const admins = rows.map(admin => {
                let perms = [];
                if (admin.permissions) {
                    try {
                        const parsed = JSON.parse(admin.permissions);
                        perms = Array.isArray(parsed) ? parsed : [];
                    } catch (e) {
                        perms = [];
                    }
                }
                return { ...admin, permissions: perms };
            });

            res.json({
                admins,
                pagination: {
                    page: page,
                    limit: limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            });
        });
    });
});

// Route pour créer un nouvel admin (admin uniquement)
router.post('/admins', [
    authenticateToken,
    requireRole(['admin']),
    body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('name').trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
    body('role').isIn(['admin', 'consultant']).withMessage('Rôle invalide'),
    body('permissions').optional().isArray().withMessage('Les permissions doivent être un tableau')
], logActivity('CREATE_ADMIN', 'Création d\'un nouvel administrateur'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { email, name, password, role = 'admin', permissions = [] } = req.body;

    // Forcer des permissions compatibles avec le rôle choisi
    const allowedForRole = ROLE_PERMISSIONS[role] || [];
    const finalPermissions = (Array.isArray(permissions) && permissions.length > 0)
        ? permissions.filter(p => allowedForRole.includes(p))
        : allowedForRole;

    // Vérifier si l'email existe déjà
    db.get('SELECT id FROM admins WHERE email = ?', [email], (err, existingAdmin) => {
        if (err) {
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de l\'email'
            });
        }

        if (existingAdmin) {
            return res.status(400).json({
                error: 'Email déjà utilisé',
                message: 'Un administrateur avec cet email existe déjà'
            });
        }

        // Hacher le mot de passe
        bcrypt.hash(password, 10, (err, hashedPassword) => {
            if (err) {
                console.error('Erreur de hachage:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors du hachage du mot de passe'
                });
            }

            // Créer l'admin avec permissions filtrées
            const permissionsJson = JSON.stringify(finalPermissions);
            db.run(
                'INSERT INTO admins (email, name, password, role, permissions) VALUES (?, ?, ?, ?, ?)',
                [email, name, hashedPassword, role, permissionsJson],
                function(err) {
                    if (err) {
                        console.error('Erreur de création:', err);
                        return res.status(500).json({
                            error: 'Erreur serveur',
                            message: 'Erreur lors de la création de l\'administrateur'
                        });
                    }

                    res.status(201).json({
                        message: 'Administrateur créé avec succès',
                        admin_id: this.lastID,
                        admin: {
                            id: this.lastID,
                            email,
                            name,
                            role,
                            permissions: finalPermissions,
                            is_active: true
                        }
                    });
                }
            );
        });
    });
});

// Route pour mettre à jour un admin (admin uniquement)
router.put('/admins/:id', [
    authenticateToken,
    requireRole(['admin']),
    body('name').optional().trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('role').optional().isIn(['admin', 'consultant']).withMessage('Rôle invalide'),
    body('permissions').optional().isArray().withMessage('Les permissions doivent être un tableau'),
    body('is_active').optional().isBoolean().withMessage('is_active doit être un booléen')
], logActivity('UPDATE_ADMIN', 'Mise à jour d\'un administrateur'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { id } = req.params;
    const { name, role, permissions, is_active } = req.body;

    // Vérifier que l'admin existe
    db.get('SELECT * FROM admins WHERE id = ?', [id], (err, admin) => {
        if (err) {
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de l\'administrateur'
            });
        }

        if (!admin) {
            return res.status(404).json({
                error: 'Administrateur non trouvé',
                message: 'Cet administrateur n\'existe pas'
            });
        }

        // Empêcher la modification de son propre statut
        if (parseInt(id) === req.user.id) {
            return res.status(400).json({
                error: 'Action interdite',
                message: 'Vous ne pouvez pas modifier votre propre compte'
            });
        }

        const updates = [];
        const params = [];

        if (name) {
            updates.push('name = ?');
            params.push(name);
        }

        if (role) {
            updates.push('role = ?');
            params.push(role);
        }

        if (permissions) {
            updates.push('permissions = ?');
            params.push(JSON.stringify(permissions));
        }

        if (is_active !== undefined) {
            updates.push('is_active = ?');
            params.push(is_active ? 1 : 0);
        }

        if (updates.length === 0) {
            return res.status(400).json({
                error: 'Aucune mise à jour',
                message: 'Aucun champ à mettre à jour'
            });
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(id);

        const query = `UPDATE admins SET ${updates.join(', ')} WHERE id = ?`;

        db.run(query, params, function(err) {
            if (err) {
                console.error('Erreur de mise à jour:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la mise à jour de l\'administrateur'
                });
            }

            res.json({
                message: 'Administrateur mis à jour avec succès',
                changes: this.changes
            });
        });
    });
});

// Route pour réinitialiser le mot de passe d'un admin (admin uniquement)
router.post('/admins/:id/reset-password', [
    authenticateToken,
    requireRole(['admin']),
    body('new_password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères')
], logActivity('RESET_ADMIN_PASSWORD', 'Réinitialisation du mot de passe'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { id } = req.params;
    const { new_password } = req.body;

    // Vérifier que l'admin existe
    db.get('SELECT * FROM admins WHERE id = ?', [id], (err, admin) => {
        if (err) {
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de l\'administrateur'
            });
        }

        if (!admin) {
            return res.status(404).json({
                error: 'Administrateur non trouvé',
                message: 'Cet administrateur n\'existe pas'
            });
        }

        // Hacher le nouveau mot de passe
        bcrypt.hash(new_password, 10, (err, hashedPassword) => {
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
                [hashedPassword, id],
                function(err) {
                    if (err) {
                        console.error('Erreur de mise à jour:', err);
                        return res.status(500).json({
                            error: 'Erreur serveur',
                            message: 'Erreur lors de la mise à jour du mot de passe'
                        });
                    }

                    res.json({
                        message: 'Mot de passe réinitialisé avec succès'
                    });
                }
            );
        });
    });
});

// Route pour supprimer un admin (admin seulement)
router.delete('/admins/:id', [
    authenticateToken,
    requireRole(['admin']),
    logActivity('DELETE_ADMIN', 'Suppression d\'un administrateur')
], (req, res) => {
    const { id } = req.params;

    // Empêcher la suppression de son propre compte
    if (parseInt(id) === req.user.id) {
        return res.status(400).json({
            error: 'Action interdite',
            message: 'Vous ne pouvez pas supprimer votre propre compte'
        });
    }

    // Vérifier que l'admin existe
    db.get('SELECT * FROM admins WHERE id = ?', [id], (err, admin) => {
        if (err) {
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de l\'administrateur'
            });
        }

        if (!admin) {
            return res.status(404).json({
                error: 'Administrateur non trouvé',
                message: 'Cet administrateur n\'existe pas'
            });
        }

        // Supprimer l'admin
        db.run('DELETE FROM admins WHERE id = ?', [id], function(err) {
            if (err) {
                console.error('Erreur de suppression:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la suppression de l\'administrateur'
                });
            }

            res.json({
                message: 'Administrateur supprimé avec succès',
                changes: this.changes
            });
        });
    });
});

// Route pour obtenir les statistiques du dashboard
router.get('/stats', authenticateToken, requireRole(['admin', 'consultant', 'super_admin']), (req, res) => {
    const { period = 'all', month, start_date, end_date } = req.query;

    // Construire le filtre de période
    let whereDate = '1=1';
    const params = [];
    if (period === 'all') {
        whereDate = '1=1';
    } else if (period === 'week') {
        whereDate = `strftime('%Y-%W', created_at) = strftime('%Y-%W', 'now')`;
    } else if (period === 'month') {
        if (month && /^\d{4}-\d{2}$/.test(month)) {
            whereDate = `strftime('%Y-%m', created_at) = ?`;
            params.push(month);
        } else {
            whereDate = `strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`;
        }
    } else if (period === 'custom') {
        if (start_date && end_date) {
            whereDate = `date(created_at) BETWEEN date(?) AND date(?)`;
            params.push(start_date, end_date);
        }
    }

    const totalSql = `SELECT COUNT(*) AS total FROM requests WHERE ${whereDate}`;
    const statusSql = `SELECT status, COUNT(*) AS count FROM requests WHERE ${whereDate} GROUP BY status`;
    const prioritySql = `SELECT priority, COUNT(*) AS count FROM requests WHERE ${whereDate} GROUP BY priority`;
    const sourceSql = `SELECT source, COUNT(*) AS count FROM requests WHERE ${whereDate} GROUP BY source`;
    const dailySeriesSql = `SELECT date(created_at) AS day, COUNT(*) AS count FROM requests WHERE ${whereDate} GROUP BY date(created_at) ORDER BY day ASC`;
    // Compteurs indépendants de la période sélectionnée (cohérence analytics)
    const currentWeekSql = `SELECT COUNT(*) as count FROM requests WHERE strftime('%Y-%W', created_at) = strftime('%Y-%W', 'now')`;
    const currentMonthSql = `SELECT COUNT(*) as count FROM requests WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`;
    const activeAdminsSql = `SELECT COUNT(*) as count FROM admins WHERE is_active = 1`;
    // Variante du filtre période appliquée à la table requests alias r pour éviter l'ambiguïté sur created_at
    const whereDateForR = whereDate.replaceAll('created_at', 'r.created_at');
    const adminCreationsSql = `SELECT a.name as admin_name, COUNT(r.id) as created_count
        FROM admins a
        LEFT JOIN requests r ON a.id = r.created_by_admin_id
        WHERE a.is_active = 1 AND r.source = 'admin' AND (${whereDateForR})
        GROUP BY a.id, a.name
        ORDER BY created_count DESC`;

    const run = (sql, extraParams = []) => new Promise((resolve, reject) => {
        const hasPlaceholders = sql.includes('?');
        const bound = hasPlaceholders ? [...params, ...extraParams] : [];
        db.all(sql, bound, (err, rows) => {
            if (err) reject(err); else resolve(rows);
        });
    });

    Promise.all([
        run(totalSql),
        run(statusSql),
        run(prioritySql),
        run(sourceSql),
        run(dailySeriesSql),
        run(currentWeekSql),
        run(currentMonthSql),
        run(activeAdminsSql),
        run(adminCreationsSql)
    ]).then(([totalRows, statusRows, priorityRows, sourceRows, dailyRows, currentWeekRows, currentMonthRows, activeAdminsRows, adminCreationsRows]) => {
        res.json({
            period,
            total_requests: totalRows?.[0]?.total || 0,
            status_distribution: statusRows,
            priority_distribution: priorityRows,
            source_distribution: sourceRows,
            daily_series: dailyRows, // [{ day: 'YYYY-MM-DD', count: N }]
            current_week_requests: currentWeekRows?.[0]?.count || 0,
            current_month_requests: currentMonthRows?.[0]?.count || 0,
            active_admins: activeAdminsRows?.[0]?.count || 0,
            admin_creations: adminCreationsRows
        });
    }).catch(err => {
        console.error('Erreur lors de la récupération des statistiques:', err);
        res.status(500).json({ error: 'Erreur serveur', message: 'Erreur lors de la récupération des statistiques' });
    });
});

// Route pour obtenir les logs d'activité (admin et consultant)
router.get('/activity-logs', [
    authenticateToken,
    requireRole(['admin', 'consultant'])
], (req, res) => {
    const { page = 1, limit = 50, action, admin_id } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (action) {
        whereClause += ' AND action = ?';
        params.push(action);
    }

    if (admin_id) {
        whereClause += ' AND admin_id = ?';
        params.push(admin_id);
    }

    const query = `
        SELECT 
            al.*,
            a.name as admin_name,
            r.tracking_id
        FROM activity_logs al
        LEFT JOIN admins a ON al.admin_id = a.id
        LEFT JOIN requests r ON al.request_id = r.id
        ${whereClause}
        ORDER BY al.created_at DESC
        LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as total FROM activity_logs ${whereClause}`;

    // Compter le total
    db.get(countQuery, params, (err, countRow) => {
        if (err) {
            console.error('Erreur de comptage:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors du comptage des logs'
            });
        }

        const total = countRow.total;

        // Récupérer les logs
        db.all(query, [...params, limit, offset], (err, rows) => {
            if (err) {
                console.error('Erreur de récupération:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la récupération des logs'
                });
            }

            res.json({
                logs: rows,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit)
                }
            });
        });
    });
});

// Export CSV des logs d'activité
router.get('/activity-logs/export.csv', [
    authenticateToken,
    requireRole(['admin'])
], (req, res) => {
    const { action, admin_id, period = 'all', month, start_date, end_date } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (action) { whereClause += ' AND al.action = ?'; params.push(action); }
    if (admin_id) { whereClause += ' AND al.admin_id = ?'; params.push(admin_id); }

    // Filtrage par période sur created_at
    if (period === 'week') {
        whereClause += ` AND strftime('%Y-%W', al.created_at) = strftime('%Y-%W', 'now')`;
    } else if (period === 'month') {
        if (month && /^\d{4}-\d{2}$/.test(month)) { whereClause += ` AND strftime('%Y-%m', al.created_at) = ?`; params.push(month); }
        else { whereClause += ` AND strftime('%Y-%m', al.created_at) = strftime('%Y-%m', 'now')`; }
    } else if (period === 'custom') {
        if (start_date && end_date) { whereClause += ` AND date(al.created_at) BETWEEN date(?) AND date(?)`; params.push(start_date, end_date); }
    }

    const query = `
        SELECT al.created_at, al.action, al.details, al.ip_address, al.user_agent,
               a.name AS admin_name, r.tracking_id
        FROM activity_logs al
        LEFT JOIN admins a ON al.admin_id = a.id
        LEFT JOIN requests r ON al.request_id = r.id
        ${whereClause}
        ORDER BY al.created_at DESC
    `;

    db.all(query, params, (err, rows) => {
        if (err) {
            console.error('Erreur export logs CSV:', err);
            return res.status(500).json({ error: 'Erreur serveur', message: 'Impossible de générer le CSV' });
        }
        const headers = ['created_at','action','details','admin_name','tracking_id','ip_address','user_agent'];
        const escape = (v) => {
            if (v === null || v === undefined) return '';
            const s = String(v);
            if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
            return s;
        };
        const csv = [headers.join(',')]
            .concat(rows.map(r => headers.map(h => escape(r[h])).join(',')))
            .join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="activity_logs_${Date.now()}.csv"`);
        res.send('\uFEFF' + csv);
    });
});

// Route pour obtenir la liste des permissions disponibles
router.get('/permissions', authenticateToken, requireRole(['super_admin']), (req, res) => {
    const permissions = [
        {
            key: 'view_requests',
            name: 'Voir les demandes',
            description: 'Permet de consulter toutes les demandes'
        },
        {
            key: 'create_requests',
            name: 'Créer des demandes',
            description: 'Permet de créer de nouvelles demandes'
        },
        {
            key: 'edit_requests',
            name: 'Modifier les demandes',
            description: 'Permet de modifier les demandes existantes'
        },
        {
            key: 'delete_requests',
            name: 'Supprimer les demandes',
            description: 'Permet de supprimer des demandes'
        },
        {
            key: 'change_status',
            name: 'Changer le statut',
            description: 'Permet de modifier le statut des demandes'
        },
        {
            key: 'add_comments',
            name: 'Ajouter des commentaires',
            description: 'Permet d\'ajouter des commentaires aux demandes'
        },
        {
            key: 'view_reports',
            name: 'Voir les rapports',
            description: 'Permet d\'accéder aux statistiques et rapports'
        },
        {
            key: 'manage_admins',
            name: 'Gérer les admins',
            description: 'Permet de créer, modifier et supprimer des administrateurs'
        },
        {
            key: 'view_activity_logs',
            name: 'Voir les logs d\'activité',
            description: 'Permet de consulter les logs d\'activité du système'
        },
        {
            key: 'system_settings',
            name: 'Paramètres système',
            description: 'Permet de modifier les paramètres du système'
        }
    ];

    res.json({ permissions });
});

// Route pour obtenir les rôles prédéfinis avec leurs permissions
router.get('/roles', authenticateToken, requireRole(['super_admin']), (req, res) => {
    const roles = {
        'super_admin': {
            name: 'Super Administrateur',
            description: 'Accès complet à toutes les fonctionnalités',
            permissions: [
                'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
                'change_status', 'add_comments', 'view_reports',
                'manage_admins', 'view_activity_logs', 'system_settings'
            ]
        },
        'admin': {
            name: 'Administrateur',
            description: 'Gestion complète des demandes et rapports',
            permissions: [
                'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
                'change_status', 'add_comments', 'view_reports'
            ]
        },
        'moderator': {
            name: 'Modérateur',
            description: 'Gestion des demandes sans suppression',
            permissions: [
                'view_requests', 'create_requests', 'edit_requests',
                'change_status', 'add_comments', 'view_reports'
            ]
        },
        'viewer': {
            name: 'Consultant',
            description: 'Gestion complète des demandes et rapports',
            permissions: [
                'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
                'change_status', 'add_comments', 'view_reports'
            ]
        }
    };

    res.json({ roles });
});


module.exports = router;
