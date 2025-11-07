// Variables globales
let requests = [];
let currentUser = { id: 1, name: 'Admin', email: 'admin@lykyd.com', role: 'super_admin' };

// Éléments DOM
const loading = document.getElementById('loading');
const accessDenied = document.getElementById('access-denied');
const adminInterface = document.getElementById('admin-interface');

// Initialisation
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Initialisation de l\'interface admin...');
    showAdminInterface();
    await loadData();
    setupEventListeners();
});

// Configurer tous les event listeners
function setupEventListeners() {
    // Navigation buttons
    document.querySelectorAll('.nav-btn[data-section]').forEach(btn => {
        btn.addEventListener('click', function() {
            const section = this.getAttribute('data-section');
            showSection(section);
        });
    });
    
    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Refresh requests button
    const refreshRequestsBtn = document.getElementById('refresh-requests-btn');
    if (refreshRequestsBtn) {
        refreshRequestsBtn.addEventListener('click', refreshRequests);
    }
    
    // Create admin button
    const createAdminBtn = document.getElementById('create-admin-btn');
    if (createAdminBtn) {
        createAdminBtn.addEventListener('click', showCreateAdminModal);
    }
    
    // Refresh admins button
    const refreshAdminsBtn = document.getElementById('refresh-admins-btn');
    if (refreshAdminsBtn) {
        refreshAdminsBtn.addEventListener('click', refreshAdmins);
    }
    
    // Modal close buttons
    const closeCreateAdminModal = document.getElementById('close-create-admin-modal');
    if (closeCreateAdminModal) {
        closeCreateAdminModal.addEventListener('click', closeCreateAdmin);
    }
    
    const cancelCreateAdmin = document.getElementById('cancel-create-admin');
    if (cancelCreateAdmin) {
        cancelCreateAdmin.addEventListener('click', closeCreateAdmin);
    }
    
    const closeEditAdminModal = document.getElementById('close-edit-admin-modal');
    if (closeEditAdminModal) {
        closeEditAdminModal.addEventListener('click', closeEditAdminModal);
    }
    
    const cancelEditAdmin = document.getElementById('cancel-edit-admin');
    if (cancelEditAdmin) {
        cancelEditAdmin.addEventListener('click', closeEditAdminModal);
    }
}

// Afficher l'interface admin
function showAdminInterface() {
    if (loading) loading.style.display = 'none';
    if (accessDenied) accessDenied.style.display = 'none';
    if (adminInterface) adminInterface.style.display = 'block';
    
    // Mettre à jour le nom de l'utilisateur  
    const userName = document.getElementById('user-name');
    if (userName) {
        userName.textContent = currentUser.name || 'Admin';
    }
}

// Charger les données
async function loadData() {
    await loadStats();
    await loadRequests();
}

// Charger les statistiques
async function loadStats() {
    try {
        const response = await fetch('/api/admin/stats', {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const stats = await response.json();
            
            // Mettre à jour les cartes de statistiques
            const totalElement = document.getElementById('total-requests');
            const inProgressElement = document.getElementById('in-progress-requests');
            const completedElement = document.getElementById('completed-requests');
            
            if (totalElement) totalElement.textContent = stats.total_requests || 0;
            
            // Trouver les demandes en cours et terminées dans la distribution des statuts
            const inProgressCount = stats.status_distribution?.find(s => s.status === 'in_progress')?.count || 0;
            const completedCount = stats.status_distribution?.find(s => s.status === 'completed')?.count || 0;
            
            if (inProgressElement) inProgressElement.textContent = inProgressCount;
            if (completedElement) completedElement.textContent = completedCount;
            
            // Mettre à jour les statistiques hebdomadaires/mensuelles
            const weeklyElement = document.getElementById('weekly-requests');
            const monthlyElement = document.getElementById('monthly-requests');
            
            if (weeklyElement) weeklyElement.textContent = stats.weekly_requests || 0;
            if (monthlyElement) monthlyElement.textContent = stats.monthly_requests || 0;
            
        } else {
            console.error('Erreur lors du chargement des statistiques:', response.statusText);
            // Valeurs par défaut en cas d'erreur
            const totalElement = document.getElementById('total-requests');
            const inProgressElement = document.getElementById('in-progress-requests');
            const completedElement = document.getElementById('completed-requests');
            
            if (totalElement) totalElement.textContent = '0';
            if (inProgressElement) inProgressElement.textContent = '0';
            if (completedElement) completedElement.textContent = '0';
        }
    } catch (error) {
        console.error('Erreur lors du chargement des stats:', error);
        // Valeurs par défaut en cas d'erreur
        const totalElement = document.getElementById('total-requests');
        const inProgressElement = document.getElementById('in-progress-requests');
        const completedElement = document.getElementById('completed-requests');
        
        if (totalElement) totalElement.textContent = '0';
        if (inProgressElement) inProgressElement.textContent = '0';
        if (completedElement) completedElement.textContent = '0';
    }
}

// Charger les demandes
async function loadRequests() {
    try {
        const response = await fetch('/api/requests/admin?limit=20', {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            requests = data.requests || [];
            displayRequests(requests);
        } else {
            console.error('Erreur lors du chargement des demandes:', response.statusText);
            requests = [];
            displayRequests([]);
        }
    } catch (error) {
        console.error('Erreur lors du chargement des demandes:', error);
        requests = [];
        displayRequests([]);
    }
}

// Afficher les demandes
function displayRequests(requestsList) {
    const requestsListElement = document.getElementById('requests-list');
    if (!requestsListElement) return;

    if (requestsList.length === 0) {
        requestsListElement.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>Aucune demande trouvée</p>
            </div>
        `;
        return;
    }

    requestsListElement.innerHTML = requestsList.map(request => `
        <div class="request-item">
            <div class="request-header">
                <span class="tracking-id">#${request.tracking_id}</span>
                <span class="status-badge status-${request.status}">${getStatusLabel(request.status)}</span>
            </div>
            <div class="request-content">
                <h4>${request.subject}</h4>
                <p><strong>Par:</strong> ${request.client_name} (${request.company || 'Non renseignée'})</p>
                <p><strong>Email:</strong> ${request.client_email}</p>
                <p><strong>Date:</strong> ${formatDate(request.created_at)}</p>
                <div style="margin-top:8px;">
                    <button class="btn-primary" onclick="viewRequest(${request.id})">Voir</button>
                </div>
            </div>
        </div>
    `).join('');
}

// Voir une demande
async function viewRequest(requestId) {
    try {
        const response = await fetch(`/api/requests/admin/${requestId}`, {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const request = await response.json();
            
            // Créer un modal simple pour afficher les détails
            const modal = document.createElement('div');
            modal.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000;
            `;
            
            modal.innerHTML = `
                <div style="background: white; padding: 20px; border-radius: 8px; max-width: 600px; width: 90%; max-height: 80%; overflow-y: auto;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3>Détails de la demande #${request.tracking_id}</h3>
                        <button onclick="this.closest('.modal').remove()" style="background: #e53e3e; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer;">Fermer</button>
                    </div>
                    <div>
                        <p><strong>Client:</strong> ${request.client_name} (${request.client_email})</p>
                        <p><strong>Société:</strong> ${request.company || 'Non renseignée'}</p>
                        <p><strong>Sujet:</strong> ${request.subject}</p>
                        <p><strong>Description:</strong> ${request.description}</p>
                        <p><strong>Statut:</strong> ${getStatusLabel(request.status)}</p>
                        <p><strong>Priorité:</strong> ${getPriorityLabel(request.priority)}</p>
                        
                        <p><strong>Créé le:</strong> ${formatDate(request.created_at)}</p>
                        ${request.comments && request.comments.length > 0 ? `
                            <h4>Commentaires:</h4>
                            ${request.comments.map(comment => `
                                <div style="background: #f8fafc; padding: 10px; border-radius: 4px; margin: 5px 0;">
                                    <p>${comment.comment}</p>
                                    <small style="color: #666;">Par: ${comment.admin_name || 'Système'} - ${formatDate(comment.created_at)}</small>
                                </div>
                            `).join('')}
                        ` : ''}
                    </div>
                </div>
            `;
            
            modal.className = 'modal';
            document.body.appendChild(modal);
            
        } else {
            console.error('Erreur lors du chargement de la demande:', response.statusText);
            alert('Erreur lors du chargement de la demande');
        }
    } catch (error) {
        console.error('Erreur lors du chargement de la demande:', error);
        alert('Erreur lors du chargement de la demande');
    }
}

// Navigation entre sections
function showSection(sectionId) {
    // Masquer toutes les sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Désactiver tous les boutons de navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Activer la section sélectionnée
    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Activer le bouton de navigation correspondant
    const targetBtn = document.querySelector(`[data-section="${sectionId}"]`);
    if (targetBtn) {
        targetBtn.classList.add('active');
    }
    
    console.log('Navigation vers:', sectionId);
    
    // Charger les données spécifiques à la section
    if (sectionId === 'requests') {
        refreshRequests();
    } else if (sectionId === 'analytics') {
        loadAnalytics();
    } else if (sectionId === 'admins') {
        refreshAdmins();
    }
}

// Actualiser les demandes
async function refreshRequests() {
    await loadRequests();
}

// Charger les analytiques
async function loadAnalytics() {
    try {
        const response = await fetch('/api/admin/stats', {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const stats = await response.json();
            
            const weeklyElement = document.getElementById('weekly-requests');
            const monthlyElement = document.getElementById('monthly-requests');
            
            if (weeklyElement) weeklyElement.textContent = stats.weekly_requests || 0;
            if (monthlyElement) monthlyElement.textContent = stats.monthly_requests || 0;
            
            const chartElement = document.getElementById('status-chart');
            if (chartElement && stats.status_distribution) {
                chartElement.innerHTML = `
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                        ${stats.status_distribution.map(status => `
                            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
                                <div style="font-size: 24px; font-weight: bold; color: #374151;">${status.count}</div>
                                <div style="color: #6b7280;">${getStatusLabel(status.status)}</div>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
        } else {
            console.error('Erreur lors du chargement des analytiques:', response.statusText);
            // Valeurs par défaut
            const weeklyElement = document.getElementById('weekly-requests');
            const monthlyElement = document.getElementById('monthly-requests');
            
            if (weeklyElement) weeklyElement.textContent = '0';
            if (monthlyElement) monthlyElement.textContent = '0';
        }
    } catch (error) {
        console.error('Erreur lors du chargement des analytiques:', error);
        // Valeurs par défaut
        const weeklyElement = document.getElementById('weekly-requests');
        const monthlyElement = document.getElementById('monthly-requests');
        
        if (weeklyElement) weeklyElement.textContent = '0';
        if (monthlyElement) monthlyElement.textContent = '0';
    }
}

// Charger les administrateurs
function refreshAdmins() {
    const listElement = document.getElementById('admins-list');
    if (listElement) {
        listElement.innerHTML = `
            <div style="padding: 20px; text-align: center;">
                <i class="fas fa-users"></i>
                <p>Gestion des administrateurs</p>,
                <p>Sous-développement</p>
            </div>
        `;
    }
}

// (Paramètres supprimés)

// Utilitaires
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR') + ' ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function getStatusLabel(status) {
    const labels = {
        'pending': 'En attente',
        'in_progress': 'En cours', 
        'completed': 'Terminée',
        'cancelled': 'Annulée'
    };
    return labels[status] || status;
}

function getPriorityLabel(priority) {
    const labels = {
        'low': 'Faible',
        'normal': 'Normale',
        'high': 'Élevée',
        'urgent': 'Urgente'
    };
    return labels[priority] || priority;
}

// Fonctions pour les modals et interactions
function showCreateAdminModal() {
    const modal = document.getElementById('create-admin-modal');
    if (modal) modal.style.display = 'flex';
}

function closeCreateAdmin() {
    const modal = document.getElementById('create-admin-modal');
    if (modal) modal.style.display = 'none';
}

function closeEditAdminModal() {
    const modal = document.getElementById('edit-admin-modal');
    if (modal) modal.style.display = 'none';
}

// Fonction de déconnexion
function logout() {
    localStorage.removeItem('adminToken');
    window.location.href = '/login';
}

console.log('Admin script chargé avec succès');
