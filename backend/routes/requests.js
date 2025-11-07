const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { db, generateUniqueTrackingId } = require('../database/db');
const { authenticateToken, requireRole, logActivity } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Configuration de multer pour les uploads de fichiers
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        // Générer un nom de fichier unique: timestamp + nom original
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        const basename = path.basename(file.originalname, ext);
        cb(null, `${basename}-${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    // Accepter tous les types de fichiers (vous pouvez ajouter des restrictions ici)
    // Exemple: seulement images et PDFs: /\.(jpg|jpeg|png|gif|pdf)$/i.test(file.mimetype)
    cb(null, true);
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB max
    },
    fileFilter: fileFilter
});

// Validation pour la création d'une demande
const createRequestValidation = [
    body('client_name').trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('client_email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('client_phone').optional().trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide'),
    body('company').optional().trim().isLength({ min: 2 }).withMessage('Nom d\'entreprise invalide'),
    body('subject').trim().isLength({ min: 5 }).withMessage('L\'objet doit contenir au moins 5 caractères'),
    body('description').trim().isLength({ min: 10 }).withMessage('La description doit contenir au moins 10 caractères'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Priorité invalide')
];

// Route pour créer une nouvelle demande (publique)
router.post('/', createRequestValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    try {
        const {
            client_name,
            client_email,
            client_phone,
            company,
            subject,
            description,
            priority = 'medium'
        } = req.body;

        // Générer un ID de tracking unique
        const tracking_id = await generateUniqueTrackingId();

        // Insérer la demande en base
        db.run(
            `INSERT INTO requests 
             (tracking_id, client_name, client_email, client_phone, company, subject, description, priority, source) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [tracking_id, client_name, client_email, client_phone, company, subject, description, priority, 'website'],
            async function(err) {
                if (err) {
                    console.error('Erreur lors de la création de la demande:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Impossible de créer la demande'
                    });
                }

                // Ajouter un commentaire automatique
                db.run(
                    'INSERT INTO request_comments (request_id, comment, is_internal) VALUES (?, ?, ?)',
                    [this.lastID, 'Demande créée automatiquement', 0],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de l\'ajout du commentaire:', err);
                        }
                    }
                );

                res.status(201).json({
                    message: 'Demande créée avec succès',
                    tracking_id,
                    request_id: this.lastID,
                    status: 'pending'
                });

                // SMTP/Email désactivé et supprimé
            }
        );

    } catch (error) {
        console.error('Erreur lors de la génération du tracking ID:', error);
        res.status(500).json({
            error: 'Erreur serveur',
            message: 'Impossible de générer l\'ID de tracking'
        });
    }
});

// Route pour créer une demande depuis l'interface admin
router.post('/admin', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    body('client_name').trim().isLength({ min: 2 }).withMessage('Le nom doit contenir au moins 2 caractères'),
    body('client_email').isEmail().normalizeEmail().withMessage('Email invalide'),
    body('client_phone').optional().trim().isLength({ min: 8 }).withMessage('Numéro de téléphone invalide'),
    body('company').optional().trim().isLength({ min: 2 }).withMessage('Nom d\'entreprise invalide'),
    body('subject').trim().isLength({ min: 5 }).withMessage('L\'objet doit contenir au moins 5 caractères'),
    body('description').trim().isLength({ min: 10 }).withMessage('La description doit contenir au moins 10 caractères'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Priorité invalide')
], logActivity('CREATE_REQUEST_ADMIN', 'Création d\'une demande par un admin'), async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    try {
        const {
            client_name,
            client_email,
            client_phone,
            company,
            subject,
            description,
            priority = 'medium'
        } = req.body;

        // Générer un ID de tracking unique
        const tracking_id = await generateUniqueTrackingId();

        // Insérer la demande en base avec source 'admin'
        db.run(
            `INSERT INTO requests 
             (tracking_id, client_name, client_email, client_phone, company, subject, description, priority, source, created_by_admin_id) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [tracking_id, client_name, client_email, client_phone, company, subject, description, priority, 'admin', req.user.id],
            async function(err) {
                if (err) {
                    console.error('Erreur lors de la création de la demande:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Impossible de créer la demande'
                    });
                }

                // Ajouter un commentaire automatique
                db.run(
                    'INSERT INTO request_comments (request_id, admin_id, comment, is_internal) VALUES (?, ?, ?, ?)',
                    [this.lastID, req.user.id, 'Demande créée par un administrateur', 1],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de l\'ajout du commentaire:', err);
                        }
                    }
                );

                res.status(201).json({
                    message: 'Demande créée avec succès',
                    tracking_id,
                    request_id: this.lastID,
                    status: 'pending',
                    source: 'admin'
                });
            }
        );

    } catch (error) {
        console.error('Erreur lors de la génération du tracking ID:', error);
        res.status(500).json({
            error: 'Erreur serveur',
            message: 'Impossible de générer l\'ID de tracking'
        });
    }
});

// Route pour consulter le statut d'une demande (publique)
router.get('/track/:trackingId', (req, res) => {
    const { trackingId } = req.params;

    if (!trackingId || trackingId.length !== 5) {
        return res.status(400).json({
            error: 'ID de tracking invalide',
            message: 'L\'ID de tracking doit contenir exactement 5 caractères'
        });
    }

    // Récupérer la demande avec les commentaires publics
    const query = `
        SELECT 
            r.*,
            a3.name as created_by_admin_name,
            GROUP_CONCAT(
                CASE 
                    WHEN rc.is_internal = 0 THEN 
                        json_object(
                            'id', rc.id,
                            'comment', rc.comment,
                            'created_at', rc.created_at,
                            'admin_name', COALESCE(a2.name, 'Système')
                        )
                    ELSE NULL 
                END
            ) as public_comments
        FROM requests r
        LEFT JOIN admins a3 ON r.created_by_admin_id = a3.id
        LEFT JOIN request_comments rc ON r.id = rc.request_id
        LEFT JOIN admins a2 ON rc.admin_id = a2.id
        WHERE r.tracking_id = ?
        GROUP BY r.id
    `;

    db.get(query, [trackingId], (err, row) => {
        if (err) {
            console.error('Erreur de base de données:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la récupération de la demande'
            });
        }

        if (!row) {
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Aucune demande trouvée avec cet ID de tracking'
            });
        }

        // Parser les commentaires
        let comments = [];
        if (row.public_comments) {
            try {
                const commentStrings = row.public_comments.split(',');
                comments = commentStrings.map(commentStr => JSON.parse(commentStr));
            } catch (e) {
                console.error('Erreur lors du parsing des commentaires:', e);
                comments = [];
            }
        }

        // Retourner les informations publiques
        const publicInfo = {
            tracking_id: row.tracking_id,
            client_name: row.client_name,
            subject: row.subject,
            description: row.description,
            priority: row.priority,
            status: row.status,
            created_at: row.created_at,
            updated_at: row.updated_at,
            comments: comments
        };

        res.json(publicInfo);
    });
});

// Routes protégées pour les admins

// Route pour lister toutes les demandes (admin et consultant)
router.get('/admin', authenticateToken, requireRole(['admin', 'consultant']), (req, res) => {
    const { page = 1, limit = 20, status, priority, search, source, period = 'all', month, start_date, end_date } = req.query;
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const params = [];

    // Filtres standard
    if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
    }
    if (priority) {
        whereClause += ' AND priority = ?';
        params.push(priority);
    }
    if (search) {
        whereClause += ' AND (client_name LIKE ? OR client_email LIKE ? OR subject LIKE ? OR tracking_id LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (source) {
        whereClause += ' AND source = ?';
        params.push(source);
    }
    // Ajout du filtrage sur la période
    if (period === 'week') {
        whereClause += ` AND strftime('%Y-%W', created_at) = strftime('%Y-%W', 'now')`;
    } else if (period === 'month') {
        if (month && /^\d{4}-\d{2}$/.test(month)) {
            whereClause += ` AND strftime('%Y-%m', created_at) = ?`;
            params.push(month);
        } else {
            whereClause += ` AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`;
        }
    } else if (period === 'custom') {
        if (start_date && end_date) {
            whereClause += ` AND date(created_at) BETWEEN date(?) AND date(?)`;
            params.push(start_date, end_date);
        }
    }

    const query = `
        SELECT 
            r.*,
            a2.name as created_by_admin_name,
            COUNT(rc.id) as comments_count
        FROM requests r
        LEFT JOIN admins a2 ON r.created_by_admin_id = a2.id
        LEFT JOIN request_comments rc ON r.id = rc.request_id
        ${whereClause}
        GROUP BY r.id
        ORDER BY r.created_at DESC
        LIMIT ? OFFSET ?
    `;
    const countQuery = `SELECT COUNT(*) as total FROM requests ${whereClause}`;
    db.get(countQuery, params, (err, countRow) => {
        if (err) {
            console.error('Erreur de comptage:', err);
            return res.status(500).json({ error: 'Erreur serveur', message: 'Erreur lors du comptage des demandes' });
        }
        const total = countRow.total;
        db.all(query, [...params, limit, offset], (err, rows) => {
            if (err) {
                console.error('Erreur de récupération:', err);
                return res.status(500).json({ error: 'Erreur serveur', message: 'Erreur lors de la récupération des demandes' });
            }
            res.json({
                requests: rows,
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

// Export CSV des demandes (mêmes filtres que la liste)
router.get('/admin/export.csv', authenticateToken, requireRole(['admin', 'consultant']), (req, res) => {
    const { status, priority, search, source, period = 'all', month, start_date, end_date } = req.query;
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) { whereClause += ' AND status = ?'; params.push(status); }
    if (priority) { whereClause += ' AND priority = ?'; params.push(priority); }
    if (search) {
        whereClause += ' AND (client_name LIKE ? OR client_email LIKE ? OR subject LIKE ? OR tracking_id LIKE ?)';
        const s = `%${search}%`;
        params.push(s, s, s, s);
    }
    if (source) { whereClause += ' AND source = ?'; params.push(source); }
    if (period === 'week') {
        whereClause += ` AND strftime('%Y-%W', created_at) = strftime('%Y-%W', 'now')`;
    } else if (period === 'month') {
        if (month && /^\d{4}-\d{2}$/.test(month)) { whereClause += ` AND strftime('%Y-%m', created_at) = ?`; params.push(month); }
        else { whereClause += ` AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`; }
    } else if (period === 'custom') {
        if (start_date && end_date) { whereClause += ` AND date(created_at) BETWEEN date(?) AND date(?)`; params.push(start_date, end_date); }
    }

    const query = `
        SELECT tracking_id, client_name, client_email, client_phone, company,
               subject, priority, status, source, created_at, updated_at
        FROM requests
        ${whereClause}
        ORDER BY created_at DESC
    `;

    db.all(query, params, (err, rows) => {
        if (err) {
            console.error('Erreur export CSV:', err);
            return res.status(500).json({ error: 'Erreur serveur', message: 'Impossible de générer le CSV' });
        }
        const headers = ['tracking_id','client_name','client_email','client_phone','company','subject','priority','status','source','created_at','updated_at'];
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
        res.setHeader('Content-Disposition', `attachment; filename="requests_export_${Date.now()}.csv"`);
        res.send('\uFEFF' + csv); // BOM UTF-8 pour Excel
    });
});

// Timeline d'une demande: commentaires + logs d'activité liés
router.get('/admin/:id/timeline', authenticateToken, requireRole(['admin', 'consultant']), (req, res) => {
    const { id } = req.params;
    const result = { items: [] };
    const commentsSql = `
        SELECT rc.id, rc.comment, rc.is_internal, rc.created_at, a.name AS admin_name
        FROM request_comments rc
        LEFT JOIN admins a ON rc.admin_id = a.id
        WHERE rc.request_id = ?
    `;
    const logsSql = `
        SELECT al.id, al.action, al.details, al.created_at, a.name AS admin_name
        FROM activity_logs al
        LEFT JOIN admins a ON al.admin_id = a.id
        WHERE al.request_id = ?
    `;
    db.all(commentsSql, [id], (err, comments) => {
        if (err) {
            console.error('Erreur timeline (comments):', err);
            return res.status(500).json({ error: 'Erreur serveur' });
        }
        db.all(logsSql, [id], (err2, logs) => {
            if (err2) {
                console.error('Erreur timeline (logs):', err2);
                return res.status(500).json({ error: 'Erreur serveur' });
            }
            const items = [];
            (comments || []).forEach(c => items.push({ type: 'comment', id: c.id, text: c.comment, is_internal: !!c.is_internal, admin_name: c.admin_name || 'Système', created_at: c.created_at }));
            (logs || []).forEach(l => items.push({ type: 'log', id: l.id, action: l.action, details: l.details, admin_name: l.admin_name || 'Système', created_at: l.created_at }));
            items.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            result.items = items;
            res.json(result);
        });
    });
});

// Route pour récupérer une demande spécifique (admin et consultant)
router.get('/admin/:id', authenticateToken, requireRole(['admin', 'consultant']), (req, res) => {
    const { id } = req.params;

    const query = `
        SELECT 
            r.*,
            a2.name as created_by_admin_name
        FROM requests r
        LEFT JOIN admins a2 ON r.created_by_admin_id = a2.id
        WHERE r.id = ?
    `;

    db.get(query, [id], (err, request) => {
        if (err) {
            console.error('Erreur de base de données:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la récupération de la demande'
            });
        }

        if (!request) {
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Cette demande n\'existe pas'
            });
        }

        // Récupérer tous les commentaires (publics et internes)
        db.all(
            `SELECT 
                rc.*,
                a.name as admin_name
             FROM request_comments rc
             LEFT JOIN admins a ON rc.admin_id = a.id
             WHERE rc.request_id = ?
             ORDER BY rc.created_at ASC`,
            [id],
            (err, comments) => {
                if (err) {
                    console.error('Erreur lors de la récupération des commentaires:', err);
                    comments = [];
                }

                // Récupérer les fichiers joints
                db.all(
                    'SELECT * FROM request_files WHERE request_id = ? ORDER BY created_at ASC',
                    [id],
                    (err, files) => {
                        if (err) {
                            console.error('Erreur lors de la récupération des fichiers:', err);
                            files = [];
                        }

                        res.json({
                            ...request,
                            comments,
                            files
                        });
                    }
                );
            }
        );
    });
});

// Route pour mettre à jour le statut d'une demande (admin et consultant)
router.put('/:id/status', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    body('status').isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Statut invalide')
], logActivity('UPDATE_REQUEST_STATUS', 'Mise à jour du statut de la demande'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { id } = req.params;
    const { status } = req.body;

    // Vérifier que la demande existe
    db.get('SELECT * FROM requests WHERE id = ?', [id], (err, request) => {
        if (err) {
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de la demande'
            });
        }

        if (!request) {
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Cette demande n\'existe pas'
            });
        }

        // Mettre à jour le statut
        db.run(
            'UPDATE requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [status, id],
            function(err) {
                if (err) {
                    console.error('Erreur de mise à jour:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Erreur lors de la mise à jour du statut'
                    });
                }

                // Ajouter un commentaire automatique
                const statusLabels = {
                    pending: 'En attente',
                    in_progress: 'En cours',
                    completed: 'Terminée',
                    cancelled: 'Annulée'
                };

                db.run(
                    'INSERT INTO request_comments (request_id, admin_id, comment, is_internal) VALUES (?, ?, ?, ?)',
                    [id, req.user.id, `Statut changé en: ${statusLabels[status]}`, 1],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de l\'ajout du commentaire:', err);
                        }
                    }
                );

                // Si statut = completed, archiver puis supprimer de la table active
                if (status === 'completed') {
                    const insertSql = `INSERT INTO archived_requests (
                        original_request_id, tracking_id, client_name, client_email, client_phone, company,
                        subject, description, priority, status, source,
                        created_by_admin_id, created_at, updated_at, archived_by_admin_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
                    const params = [
                        request.id,
                        request.tracking_id,
                        request.client_name,
                        request.client_email,
                        request.client_phone,
                        request.company,
                        request.subject,
                        request.description,
                        request.priority,
                        'completed',
                        request.source,
                        request.created_by_admin_id,
                        request.created_at,
                        new Date().toISOString(), // updated_at au moment de l'archivage
                        req.user.id
                    ];

                    db.run(insertSql, params, (archiveErr) => {
                        if (archiveErr) {
                            console.error('Erreur lors de l\'archivage de la demande:', archiveErr);
                            return res.status(500).json({
                                error: 'Erreur serveur',
                                message: 'Erreur lors de l\'archivage de la demande'
                            });
                        }

                        // Supprimer de la table active (les commentaires/fichiers se supprimeront via ON DELETE CASCADE)
                        db.run('DELETE FROM requests WHERE id = ?', [id], function(delErr) {
                            if (delErr) {
                                console.error('Erreur lors de la suppression après archivage:', delErr);
                                return res.status(500).json({
                                    error: 'Erreur serveur',
                                    message: 'Demande archivée mais non supprimée des demandes actives'
                                });
                            }

                            return res.json({
                                message: 'Statut mis à jour et demande archivée avec succès',
                                archived: true
                            });
                        });
                    });
                    return; // éviter d\'envoyer une double réponse
                }

                res.json({
                    message: 'Statut mis à jour avec succès',
                    changes: this.changes
                });
            }
        );
    });
});

// Route pour mettre à jour une demande (admin et consultant)
router.put('/admin/:id', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    body('status').optional().isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Statut invalide'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Priorité invalide')
], logActivity('UPDATE_REQUEST', 'Mise à jour de la demande'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { id } = req.params;
    const { status, priority } = req.body;

    const updates = [];
    const params = [];

    if (status) {
        updates.push('status = ?');
        params.push(status);
    }

    if (priority) {
        updates.push('priority = ?');
        params.push(priority);
    }


    if (updates.length === 0) {
        return res.status(400).json({
            error: 'Aucune mise à jour',
            message: 'Aucun champ à mettre à jour'
        });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    const query = `UPDATE requests SET ${updates.join(', ')} WHERE id = ?`;

    db.run(query, params, function(err) {
        if (err) {
            console.error('Erreur de mise à jour:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la mise à jour de la demande'
            });
        }

        if (this.changes === 0) {
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Cette demande n\'existe pas'
            });
        }

        res.json({
            message: 'Demande mise à jour avec succès',
            changes: this.changes
        });
    });
});

// Route pour ajouter un commentaire (admin et consultant)
router.post('/admin/:id/comments', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    body('comment').trim().isLength({ min: 1 }).withMessage('Le commentaire ne peut pas être vide'),
    body('is_internal').optional().isBoolean().withMessage('is_internal doit être un booléen')
], logActivity('ADD_COMMENT', 'Ajout d\'un commentaire'), (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Données invalides',
            details: errors.array()
        });
    }

    const { id } = req.params;
    const { comment, is_internal = false } = req.body;

    db.run(
        'INSERT INTO request_comments (request_id, admin_id, comment, is_internal) VALUES (?, ?, ?, ?)',
        [id, req.user.id, comment, is_internal ? 1 : 0],
        function(err) {
            if (err) {
                console.error('Erreur lors de l\'ajout du commentaire:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de l\'ajout du commentaire'
                });
            }

            res.status(201).json({
                message: 'Commentaire ajouté avec succès',
                comment_id: this.lastID
            });
        }
    );
});

// Route pour supprimer une demande (admin et consultant)
router.delete('/admin/:id', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    logActivity('DELETE_REQUEST', 'Suppression de la demande')
], (req, res) => {
    const { id } = req.params;

    db.run('DELETE FROM requests WHERE id = ?', [id], function(err) {
        if (err) {
            console.error('Erreur lors de la suppression:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la suppression de la demande'
            });
        }

        if (this.changes === 0) {
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Cette demande n\'existe pas'
            });
        }

        res.json({
            message: 'Demande supprimée avec succès',
            changes: this.changes
        });
    });
});

// Route pour uploader un fichier joint à une demande (admin et consultant)
router.post('/admin/:id/files', [
    authenticateToken,
    requireRole(['admin', 'consultant']),
    upload.single('file')
], logActivity('UPLOAD_FILE', 'Upload d\'un fichier'), (req, res) => {
    const { id } = req.params;

    if (!req.file) {
        return res.status(400).json({
            error: 'Aucun fichier',
            message: 'Aucun fichier n\'a été envoyé'
        });
    }

    // Vérifier que la demande existe
    db.get('SELECT id FROM requests WHERE id = ?', [id], (err, request) => {
        if (err) {
            // Supprimer le fichier uploadé en cas d'erreur
            fs.unlinkSync(req.file.path);
            console.error('Erreur de vérification:', err);
            return res.status(500).json({
                error: 'Erreur serveur',
                message: 'Erreur lors de la vérification de la demande'
            });
        }

        if (!request) {
            // Supprimer le fichier uploadé si la demande n'existe pas
            fs.unlinkSync(req.file.path);
            return res.status(404).json({
                error: 'Demande non trouvée',
                message: 'Cette demande n\'existe pas'
            });
        }

        // Insérer le fichier en base de données
        db.run(
            `INSERT INTO request_files 
             (request_id, filename, original_name, file_path, file_size, mime_type, uploaded_by) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                req.file.filename,
                req.file.originalname,
                req.file.path,
                req.file.size,
                req.file.mimetype,
                req.user.id
            ],
            function(err) {
                if (err) {
                    // Supprimer le fichier uploadé en cas d'erreur
                    fs.unlinkSync(req.file.path);
                    console.error('Erreur lors de l\'enregistrement du fichier:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Erreur lors de l\'enregistrement du fichier'
                    });
                }

                res.status(201).json({
                    message: 'Fichier uploadé avec succès',
                    file: {
                        id: this.lastID,
                        filename: req.file.filename,
                        original_name: req.file.originalname,
                        file_size: req.file.size,
                        mime_type: req.file.mimetype,
                        url: `/uploads/${req.file.filename}`
                    }
                });
            }
        );
    });
});

// Route pour supprimer un fichier joint (admin et consultant)
router.delete('/admin/:requestId/files/:fileId', [
    authenticateToken,
    requireRole(['admin', 'consultant'])
], logActivity('DELETE_FILE', 'Suppression d\'un fichier'), (req, res) => {
    const { requestId, fileId } = req.params;

    // Récupérer les informations du fichier
    db.get(
        'SELECT * FROM request_files WHERE id = ? AND request_id = ?',
        [fileId, requestId],
        (err, file) => {
            if (err) {
                console.error('Erreur lors de la récupération du fichier:', err);
                return res.status(500).json({
                    error: 'Erreur serveur',
                    message: 'Erreur lors de la récupération du fichier'
                });
            }

            if (!file) {
                return res.status(404).json({
                    error: 'Fichier non trouvé',
                    message: 'Ce fichier n\'existe pas ou n\'appartient pas à cette demande'
                });
            }

            // Supprimer le fichier du système de fichiers
            const filePath = file.file_path;
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

            // Supprimer l'enregistrement de la base de données
            db.run('DELETE FROM request_files WHERE id = ?', [fileId], function(err) {
                if (err) {
                    console.error('Erreur lors de la suppression du fichier:', err);
                    return res.status(500).json({
                        error: 'Erreur serveur',
                        message: 'Erreur lors de la suppression du fichier'
                    });
                }

                res.json({
                    message: 'Fichier supprimé avec succès',
                    changes: this.changes
                });
            });
        }
    );
});

// Mise à jour de statut en masse
// (Endpoint de mise à jour en masse supprimé)

module.exports = router;
