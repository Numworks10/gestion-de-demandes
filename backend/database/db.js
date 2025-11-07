const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Créer le dossier database s'il n'existe pas
const dbDir = path.dirname(require.resolve('./db.js'));
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dbDir, 'lykyd.db');

// Connexion à la base de données
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Erreur de connexion à la base de données:', err.message);
    } else {
        console.log('✅ Connexion à la base de données SQLite établie');
        // Activer les clés étrangères
        db.run('PRAGMA foreign_keys = ON');
    }
});

// Fonction pour initialiser la base de données
const initDatabase = () => {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            // Table des administrateurs
            db.run(`
                CREATE TABLE IF NOT EXISTS admins (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    name TEXT NOT NULL,
                    role TEXT DEFAULT 'admin',
                    permissions TEXT DEFAULT '[]',
                    is_active BOOLEAN DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            // Table des demandes
            db.run(`
                CREATE TABLE IF NOT EXISTS requests (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    tracking_id TEXT UNIQUE NOT NULL,
                    client_name TEXT NOT NULL,
                    client_email TEXT NOT NULL,
                    client_phone TEXT,
                    company TEXT,
                    subject TEXT NOT NULL,
                    description TEXT NOT NULL,
                    priority TEXT DEFAULT 'medium',
                    status TEXT DEFAULT 'pending',
                    source TEXT DEFAULT 'website',
                    created_by_admin_id INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (created_by_admin_id) REFERENCES admins (id)
                )
            `);

            // Table des commentaires/notes sur les demandes
            db.run(`
                CREATE TABLE IF NOT EXISTS request_comments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    request_id INTEGER NOT NULL,
                    admin_id INTEGER,
                    comment TEXT NOT NULL,
                    is_internal BOOLEAN DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (request_id) REFERENCES requests (id) ON DELETE CASCADE,
                    FOREIGN KEY (admin_id) REFERENCES admins (id)
                )
            `);

            // Table des fichiers joints
            db.run(`
                CREATE TABLE IF NOT EXISTS request_files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    request_id INTEGER NOT NULL,
                    filename TEXT NOT NULL,
                    original_name TEXT NOT NULL,
                    file_path TEXT NOT NULL,
                    file_size INTEGER,
                    mime_type TEXT,
                    uploaded_by INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (request_id) REFERENCES requests (id) ON DELETE CASCADE,
                    FOREIGN KEY (uploaded_by) REFERENCES admins (id)
                )
            `);

            // Table des demandes archivées
            db.run(`
                CREATE TABLE IF NOT EXISTS archived_requests (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    original_request_id INTEGER,
                    tracking_id TEXT NOT NULL,
                    client_name TEXT NOT NULL,
                    client_email TEXT NOT NULL,
                    client_phone TEXT,
                    company TEXT,
                    subject TEXT NOT NULL,
                    description TEXT NOT NULL,
                    priority TEXT,
                    status TEXT,
                    source TEXT,
                    created_by_admin_id INTEGER,
                    created_at DATETIME,
                    updated_at DATETIME,
                    archived_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    archived_by_admin_id INTEGER
                )
            `);

            // Table des logs d'activité
            db.run(`
                CREATE TABLE IF NOT EXISTS activity_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    request_id INTEGER,
                    admin_id INTEGER,
                    action TEXT NOT NULL,
                    details TEXT,
                    ip_address TEXT,
                    user_agent TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (request_id) REFERENCES requests (id),
                    FOREIGN KEY (admin_id) REFERENCES admins (id)
                )
            `);

            // Index pour améliorer les performances
            db.run('CREATE INDEX IF NOT EXISTS idx_requests_tracking_id ON requests(tracking_id)');
            db.run('CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status)');
            db.run('CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests(created_at)');
            db.run('CREATE INDEX IF NOT EXISTS idx_requests_client_email ON requests(client_email)');
            db.run('CREATE INDEX IF NOT EXISTS idx_archived_requests_tracking_id ON archived_requests(tracking_id)');
            db.run('CREATE INDEX IF NOT EXISTS idx_archived_requests_archived_at ON archived_requests(archived_at)');

            console.log('✅ Tables de la base de données initialisées');
            // Migration légère: ajouter les colonnes manquantes si la DB est ancienne
            migrateSchema().then(resolve).catch(reject);
        });
    });
};

// Migration: s'assurer que les tables contiennent les colonnes nécessaires
const migrateSchema = () => {
    return new Promise((resolve, reject) => {
        // Migration table admins
        db.all('PRAGMA table_info(admins)', (err, adminRows) => {
            if (err) return reject(err);
            const adminExisting = new Set(adminRows.map(r => r.name));
            const adminTasks = [];
            if (!adminExisting.has('role')) {
                adminTasks.push(new Promise((res) => db.run("ALTER TABLE admins ADD COLUMN role TEXT DEFAULT 'admin'", () => res())));
            }
            if (!adminExisting.has('permissions')) {
                adminTasks.push(new Promise((res) => db.run("ALTER TABLE admins ADD COLUMN permissions TEXT DEFAULT '[]'", () => res())));
            }
            if (!adminExisting.has('is_active')) {
                adminTasks.push(new Promise((res) => db.run("ALTER TABLE admins ADD COLUMN is_active BOOLEAN DEFAULT 1", () => res())));
            }
            if (!adminExisting.has('updated_at')) {
                adminTasks.push(new Promise((res) => db.run("ALTER TABLE admins ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP", () => res())));
            }
            // Normaliser les lignes existantes
            adminTasks.push(new Promise((res) => db.run("UPDATE admins SET role='admin' WHERE role IS NULL OR role=''", () => res())));
            // Convertir les anciens rôles super_admin en admin (nouvelle convention)
            adminTasks.push(new Promise((res) => db.run("UPDATE admins SET role='admin' WHERE role='super_admin'", () => res())));
            adminTasks.push(new Promise((res) => db.run("UPDATE admins SET is_active=1 WHERE is_active IS NULL", () => res())));
            adminTasks.push(new Promise((res) => db.run("UPDATE admins SET permissions='[]' WHERE permissions IS NULL OR permissions=''", () => res())));

            // Migration table requests
            db.all('PRAGMA table_info(requests)', (err, requestRows) => {
                if (err) return reject(err);
                const requestExisting = new Set(requestRows.map(r => r.name));
                const requestTasks = [];
                if (!requestExisting.has('source')) {
                    requestTasks.push(new Promise((res) => db.run("ALTER TABLE requests ADD COLUMN source TEXT DEFAULT 'website'", () => res())));
                }
                if (!requestExisting.has('created_by_admin_id')) {
                    requestTasks.push(new Promise((res) => db.run("ALTER TABLE requests ADD COLUMN created_by_admin_id INTEGER", () => res())));
                }
                // Mettre à jour les demandes existantes pour avoir la source 'website'
                requestTasks.push(new Promise((res) => db.run("UPDATE requests SET source='website' WHERE source IS NULL", () => res())));

                Promise.all([...adminTasks, ...requestTasks]).then(() => resolve()).catch(reject);
            });
        });
    });
};

// Fonction pour créer un admin par défaut
const createDefaultAdmin = () => {
    return new Promise((resolve, reject) => {
        const bcrypt = require('bcryptjs');
        const defaultEmail = process.env.DEFAULT_ADMIN_EMAIL || 'admin@lykyd.com';
        const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

        // Vérifier si un admin existe déjà
        db.get('SELECT id FROM admins WHERE email = ?', [defaultEmail], (err, row) => {
            if (err) {
                reject(err);
                return;
            }

            if (row) {
                console.log('✅ Admin par défaut existe déjà');
                resolve();
                return;
            }

            // Créer l'admin par défaut avec toutes les permissions
            const hashedPassword = bcrypt.hashSync(defaultPassword, 10);
            const allPermissions = JSON.stringify([
                'view_requests', 'create_requests', 'edit_requests', 'delete_requests',
                'change_status', 'add_comments', 'view_reports',
                'manage_admins', 'view_activity_logs', 'system_settings'
            ]);
            db.run(
                'INSERT INTO admins (email, password, name, role, permissions) VALUES (?, ?, ?, ?, ?)',
                [defaultEmail, hashedPassword, 'Administrateur', 'admin', allPermissions],
                function(err) {
                    if (err) {
                        reject(err);
                        return;
                    }
                    console.log('✅ Admin par défaut créé:');
                    console.log(`   Email: ${defaultEmail}`);
                    console.log(`   Mot de passe: ${defaultPassword}`);
                    console.log('⚠️  Veuillez changer ce mot de passe après la première connexion');
                    resolve();
                }
            );
        });
    });
};

// Fonction pour générer un ID de tracking unique
const generateTrackingId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 5; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
};

// Fonction pour vérifier l'unicité du tracking ID
const isTrackingIdUnique = (trackingId) => {
    return new Promise((resolve, reject) => {
        db.get('SELECT id FROM requests WHERE tracking_id = ?', [trackingId], (err, row) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(!row);
        });
    });
};

// Fonction pour générer un tracking ID unique
const generateUniqueTrackingId = async () => {
    let trackingId;
    let isUnique = false;
    
    while (!isUnique) {
        trackingId = generateTrackingId();
        isUnique = await isTrackingIdUnique(trackingId);
    }
    
    return trackingId;
};

module.exports = {
    db,
    initDatabase,
    createDefaultAdmin,
    generateUniqueTrackingId,
    generateTrackingId
};
