const { db } = require('../database/db');

console.log('🧹 Nettoyage complet de la base de données LYKYD...');

db.serialize(() => {
    // Désactiver temporairement les contraintes de clés étrangères
    db.run('PRAGMA foreign_keys = OFF');
    
    // Supprimer toutes les données dans l'ordre inverse des dépendances
    db.run('DELETE FROM request_files', (err) => {
        if (err) console.error('Erreur suppression fichiers:', err);
        else console.log('✅ Fichiers supprimés');
    });
    
    db.run('DELETE FROM request_comments', (err) => {
        if (err) console.error('Erreur suppression commentaires:', err);
        else console.log('✅ Commentaires supprimés');
    });
    
    db.run('DELETE FROM requests', (err) => {
        if (err) console.error('Erreur suppression demandes:', err);
        else console.log('✅ Demandes supprimées');
    });
    
    db.run('DELETE FROM activity_logs', (err) => {
        if (err) console.error('Erreur suppression logs:', err);
        else console.log('✅ Logs d\'activité supprimés');
    });
    
    // Garder les admins mais réinitialiser leurs données
    db.run('UPDATE admins SET updated_at = CURRENT_TIMESTAMP', (err) => {
        if (err) console.error('Erreur mise à jour admins:', err);
        else console.log('✅ Admins conservés');
    });
    
    // Réactiver les contraintes de clés étrangères
    db.run('PRAGMA foreign_keys = ON');
    
    // Fermer la connexion
    db.close((err) => {
        if (err) {
            console.error('Erreur lors de la fermeture:', err);
        } else {
            console.log('\n🎉 Base de données réinitialisée avec succès !');
            console.log('📊 Toutes les données de démo ont été supprimées');
            console.log('👥 Les administrateurs ont été conservés');
            console.log('✅ Prêt pour de nouvelles données');
        }
        process.exit(0);
    });
});
