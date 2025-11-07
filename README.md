# Système de Gestion des Demandes LYKYD

Un système complet de gestion des demandes clients avec interface d'administration pour le logiciel LYKYD.

## 🚀 Fonctionnalités

### Pour les Clients
- ✅ Soumission de demandes via le site web
- ✅ Réception d'un ID de tracking unique
- ✅ Suivi de l'état des demandes en temps réel

### Pour les Administrateurs
- ✅ Panel d'administration sécurisé avec design moderne
- ✅ Gestion complète des demandes
- ✅ Système de commentaires et mises à jour
- ✅ Gestion des utilisateurs administrateurs
- ✅ Historique des activités
- ✅ Statistiques en temps réel avec graphiques
- ✅ Interface responsive et intuitive

## 🛠️ Technologies Utilisées

### Backend
- **Node.js** - Runtime JavaScript
- **Express.js** - Framework web
- **SQLite** - Base de données
- **JWT** - Authentification
- **bcryptjs** - Chiffrement des mots de passe

### Frontend
- **Vue.js 3** - Framework JavaScript
- **Tailwind CSS** - Framework CSS
- **Font Awesome** - Icônes
- **GSAP** - Animations


### Option 2: Installation manuelle

#### 1. Backend
```bash
cd backend
npm install
cp env.example .env
node scripts/init-db.js
npm start
```

#### 2. Frontend
```bash
cd frontend
# Ouvrir index.html dans un navigateur
# Ou utiliser un serveur local (Live Server, etc.)
```

## 🔧 Configuration

### Variables d'environnement (.env)
```env
PORT=3000
JWT_SECRET=votre_secret_jwt_ici
ADMIN_EMAIL=admin@lykyd.com
ADMIN_PASSWORD=votre_mot_de_passe_admin
```

### Accès par défaut
- **URL Admin**: http://localhost:3000/admin.html
- **Email admin**: admin@lykyd.com
- **Mot de passe**: admin123

## 📱 Utilisation

### Pour les Clients

1. **Soumettre une demande**:
   - Aller sur la section "Contact"
   - Remplir le formulaire complet (nom, email, téléphone, entreprise, objet, description, priorité)
   - Recevoir un ID de tracking unique (ex: A1B2C)

2. **Suivre une demande**:
   - Cliquer sur "Suivi demande" dans le menu
   - Entrer l'ID de tracking reçu
   - Consulter l'état, les mises à jour et commentaires

### Pour les Administrateurs

1. **Se connecter**:
   - Aller sur `http://localhost:3000/admin.html`
   - Utiliser les identifiants par défaut

2. **Tableau de bord**:
   - Voir les statistiques en temps réel
   - Graphiques des demandes par statut et priorité
   - Activité récente

3. **Gérer les demandes**:
   - Consulter la liste complète des demandes
   - Filtrer par statut, priorité, date
   - Modifier le statut et la priorité
   - Ajouter des commentaires

4. **Gérer les utilisateurs**:
   - Créer de nouveaux administrateurs
   - Modifier les permissions
   - Consulter l'historique des activités

## 🎨 Interface Utilisateur

### Site Client
- **Design moderne** avec gradients et animations
- **Mode sombre/clair** avec persistance
- **Responsive** pour mobile et desktop
- **Animations GSAP** pour une expérience fluide
- **Bouton de remontée** en haut de page

### Interface Admin
- **Design professionnel** avec cartes et graphiques
- **Navigation intuitive** avec onglets
- **Couleurs cohérentes** avec la charte LYKYD
- **Statistiques visuelles** avec badges colorés
- **Modales élégantes** pour les actions

## 🔐 Sécurité

- Authentification JWT avec expiration
- Chiffrement des mots de passe avec bcrypt
- Rate limiting sur les API (100 req/15min)
- Validation des données d'entrée
- Protection CORS configurée
- Logs de sécurité dans la base de données

## 📊 API Endpoints

### Authentification
- `POST /api/auth/login` - Connexion admin
- `POST /api/auth/register` - Création d'admin (premier admin uniquement)

### Demandes
- `POST /api/requests` - Créer une demande client
- `GET /api/requests/track/:id` - Suivre une demande (public)
- `GET /api/requests` - Liste des demandes (admin)
- `GET /api/requests/:id` - Détails d'une demande (admin)
- `PUT /api/requests/:id` - Modifier une demande (admin)
- `DELETE /api/requests/:id` - Supprimer une demande (admin)

### Administration
- `GET /api/admin/stats` - Statistiques dashboard
- `GET /api/admin/admins` - Liste des admins
- `POST /api/admin/admins` - Créer un admin
- `PUT /api/admin/admins/:id` - Modifier un admin
- `DELETE /api/admin/admins/:id` - Supprimer un admin
- `GET /api/admin/logs` - Historique des activités

## 🎯 Statuts et Priorités

### Statuts des demandes
- **En attente** (pending) - Nouvelle demande
- **En cours** (in_progress) - En traitement
- **Terminée** (completed) - Traitement terminé
- **Annulée** (cancelled) - Demande annulée

### Priorités
- **Faible** (low) - Vert
- **Moyenne** (medium) - Jaune
- **Élevée** (high) - Orange
- **Urgente** (urgent) - Rouge

## 🚀 Déploiement

### Production
1. Configurer les variables d'environnement de production
2. Utiliser une base de données PostgreSQL ou MySQL
3. Configurer un serveur web (Nginx)
4. Utiliser PM2 pour gérer les processus Node.js
5. Configurer SSL/HTTPS
6. Mettre en place des sauvegardes automatiques

### Variables d'environnement production
```env
NODE_ENV=production
PORT=3000
JWT_SECRET=secret_production_très_long_et_sécurisé
ADMIN_EMAIL=admin@votre-domaine.com
ADMIN_PASSWORD=mot_de_passe_très_sécurisé
DATABASE_URL=postgresql://user:password@localhost:5432/lykyd_db
```

## 📈 Monitoring et Logs

- Logs des activités dans la base de données
- Statistiques de performance en temps réel
- Métriques d'utilisation par admin
- Historique des connexions
- Alertes pour les demandes urgentes

## 🎨 Personnalisation

### Couleurs et thème
Les couleurs principales peuvent être modifiées dans :
- `frontend/style.css` - Variables CSS du site client
- `backend/public/admin-style.css` - Interface admin

### Fonctionnalités
- Ajouter de nouveaux champs aux demandes
- Personnaliser les statuts et priorités
- Modifier les notifications
- Ajouter des rapports personnalisés
- Intégrer des webhooks

## 🔧 Maintenance

### Sauvegarde
```bash
# Sauvegarder la base de données
cp backend/database/requests.db backup/requests_$(date +%Y%m%d).db
```

### Mise à jour
```bash
# Mettre à jour les dépendances
cd backend && npm update
cd ../frontend && npm update
```

## 🤝 Contribution

1. Fork le projet
2. Créer une branche feature (`git checkout -b feature/nouvelle-fonctionnalite`)
3. Commit les changements (`git commit -m 'Ajouter nouvelle fonctionnalité'`)
4. Push vers la branche (`git push origin feature/nouvelle-fonctionnalite`)
5. Ouvrir une Pull Request

## 📄 Licence

Ce projet est sous licence MIT. Voir le fichier `LICENSE` pour plus de détails.

## 🆘 Support et Dépannage

### Problèmes courants

1. **Erreur de connexion à la base de données**:
   - Vérifier que le dossier `backend/database` existe
   - Exécuter `node scripts/init-db.js`

2. **Problème d'authentification**:
   - Vérifier le JWT_SECRET dans .env
   - Recréer un admin avec `node scripts/init-db.js`

3. **Erreur CORS**:
   - Vérifier que le backend tourne sur le bon port
   - Modifier l'API_BASE dans frontend/script.js si nécessaire

### Contact
- Créer une issue sur GitHub
- Contacter l'équipe de développement
- Consulter la documentation

---

**Développé avec ❤️ pour LYKYD par Web Services NG**

*Système complet de gestion des demandes avec interface moderne et sécurisée*