document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    const error = document.getElementById('error');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            // Afficher le loading
            btnText.style.display = 'none';
            spinner.style.display = 'inline-block';
            loginBtn.disabled = true;
            error.style.display = 'none';
            
            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email, password })
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    // Connexion réussie
                    console.log('Connexion réussie');
                    localStorage.setItem('adminToken', data.token);
                    window.location.href = '/admin';
                } else {
                    throw new Error(data.message || 'Erreur de connexion');
                }
            } catch (err) {
                console.error('Erreur:', err);
                error.textContent = err.message;
                error.style.display = 'block';
            } finally {
                // Réinitialiser le bouton
                btnText.style.display = 'inline';
                spinner.style.display = 'none';
                loginBtn.disabled = false;
            }
        });
    }
});