const { initDatabase, createDefaultAdmin } = require('../database/db');
require('dotenv').config();

async function initializeDatabase() {
    try {
        console.log('🚀 Initialisation de la base de données LYKYD...');
        
        // Initialiser la base de données
        await initDatabase();
        
        // Créer l'admin par défaut
        await createDefaultAdmin();
        
        console.log('✅ Base de données initialisée avec succès !');
        console.log('📊 Vous pouvez maintenant démarrer le serveur');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Erreur lors de l\'initialisation:', error);
        process.exit(1);
    }
}

// Exécuter l'initialisation
initializeDatabase();
