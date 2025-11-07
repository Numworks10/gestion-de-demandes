// Attendre que le DOM soit chargé
document.addEventListener('DOMContentLoaded', function() {
    // Configuration Tailwind
    tailwind.config = {
        theme: {
            extend: {
                colors: {
                    darkblue: '#0f172a',
                    primary: '#166534',
                },
                animation: {
                    'fly': 'fly 1.5s ease-in-out infinite',
                    'float': 'float 3s ease-in-out infinite',
                    'wave': 'wave 1.5s ease-in-out infinite',
                    'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                },
                keyframes: {
                    fly: {
                        '0%, 100%': { transform: 'translateY(-50%) translateX(0) rotate(0deg)' },
                        '25%': { transform: 'translateY(-50%) translateX(8px) rotate(4deg)' },
                        '50%': { transform: 'translateY(-50%) translateX(0) rotate(0deg)' },
                        '75%': { transform: 'translateY(-50%) translateX(-4px) rotate(-4deg)' }
                    },
                    float: {
                        '0%, 100%': { transform: 'translateY(0)' },
                        '50%': { transform: 'translateY(-12px)' }
                    },
                    wave: {
                        '0%, 100%': { transform: 'rotate(0deg)' },
                        '25%': { transform: 'rotate(4deg)' },
                        '75%': { transform: 'rotate(-4deg)' }
                    }
                }
            }
        }
    };

    // Application Vue.js
    const { createApp, ref, onMounted, computed } = Vue;

createApp({
    setup() {
        const scrolled = ref(false);
        const showScrollToTop = ref(false);
        const mobileMenuOpen = ref(false);
        const activeSection = ref('home');
        
        const navLinks = ref([
            { id: 'about', text: 'À propos', href: '#about' },
            { id: 'features', text: 'Fonctionnalités', href: '#features' },
            { id: 'lykyd-users', text: 'Qui utilise LYKYD', href: '#lykyd-users' },
            { id: 'advantages', text: 'Avantages', href: '#advantages' },
            { id: 'faq', text: 'FAQ', href: '#faq' },
            { id: 'company', text: 'Web Services NG', href: '#company' },
            { id: 'clients', text: 'Nos Clients', href: '#clients' },
            { id: 'track-request', text: 'Suivi demande', href: '#track-request' }
        ]);
        
        const features = ref([
            {
                icon: 'fas fa-file-import',
                title: 'Numérisation du courrier',
                description: 'Digitalisation complète de votre flux courrier entrant et sortant.',
                color: '#16a34a'
            },
            {
                icon: 'fas fa-box-archive',
                title: 'Archivage Sécurisé',
                description: 'Stockage crypté et sécurisé de tous vos documents.',
                color: '#0ea5e9'
            },
            {
                icon: 'fas fa-layer-group',
                title: 'Gestion Centralisée',
                description: 'Pilotez toute la gestion courrier depuis une interface unique.',
                color: '#f59e0b'
            },
            {
                icon: 'fas fa-route',
                title: 'Suivi et Traçabilité',
                description: 'Historique complet et traçabilité de chaque document.',
                color: '#0f172a'
            }
        ]);

        const softwareProducts = ref([
            {
                image: '/img/Logo lykyd.png',
                title: 'LYKYD - Gestion courrier',
                description: 'Logiciel de gestion courrier'
            },
            {
                image: '/img/Logo AVO.png',
                title: 'Gestion hospitalière',
                description: 'Logiciel de gestion hospitalière'
            },
            {
                image: '/img/Logo Duaux.png',
                title: 'Gestion scolaire',
                description: 'Logiciel de gestion scolaire et universitaire'
            },
            {
                image: '/img/Logo Ultimate CRM.png',
                title: 'Prospection commerciale',
                description: 'Logiciel de prospection commerciale'
            },
            {
                image: '/img/Logo Vogayeur241.png',
                title: 'Gestion transport',
                description: 'Logiciel de gestion d\'agence de transport'
            },
            {
                image: '/img/luneo.png',
                title: 'Luneo',
                description: 'Logiciel de gestion intégrée'
            }
        ]);

        const lykydUsers = ref([
            {
                name: 'Secrétariat Général du Gouvernement',
                logo: '/img/Logo SGG.png',
                description: 'Utilise LYKYD depuis 6 ans pour la gestion centralisée du courrier gouvernemental',
                detail: 'Gestion courrier depuis 2018'
            },
            {
                name: 'Direction Générale du Patrimoine',
                logo: '/img/Logo DGPE.png',
                description: 'Utilise LYKYD depuis 2024 pour la digitalisation de ses processus',
                detail: 'Gestion courrier depuis 2024'
            }
        ]);
        
        const clients = ref([
            { 
                name: 'Direction Générale du Patrimoine (DGPE)',
                logo: '/img/Logo DGPE.png',
                detail: 'Partenaire',
            },
            { 
                name: 'Secrétariat Général du Gouvernement (SGG)',
                logo: '/img/Logo SGG.png',
                detail: 'Partenaire', 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre.png',
                detail: 'Partenaire',
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (1).png',
                detail: 'Partenaire',   
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (2).png',
                detail: 'Partenaire',             
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (3).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (4).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (5).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (6).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (7).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (8).png',
                detail: 'Partenaire',
                 
            },
            { 
                name: 'Partenaire',
                logo: '/img/Design sans titre (9).png',
                detail: 'Partenaire',
                 
            }
        ]);
        
        const toggleMenu = () => {
            mobileMenuOpen.value = !mobileMenuOpen.value;
        };
        
        const scrollTo = (id, closeMenu = false) => {
            const element = document.getElementById(id);
            if (element) {
                const offsetTop = element.offsetTop - 80;
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
                activeSection.value = id;
                if (closeMenu) mobileMenuOpen.value = false;
            }
        };
        
        const handleScroll = () => {
            scrolled.value = window.scrollY > 30;
            showScrollToTop.value = window.scrollY > 300;
            // Progress bar
            const doc = document.documentElement;
            const scrollTop = doc.scrollTop || window.pageYOffset;
            const height = doc.scrollHeight - doc.clientHeight;
            const progress = Math.min(100, Math.max(0, (scrollTop / height) * 100));
            const bar = document.getElementById('scroll-progress');
            if (bar) bar.style.width = progress + '%';
            
            const scrollPosition = window.scrollY + 100; // Offset pour la détection
            
            navLinks.value.forEach(link => {
                const element = document.getElementById(link.id);
                if (element) {
                    const elementTop = element.offsetTop;
                    const elementBottom = elementTop + element.offsetHeight;
                    
                    if (scrollPosition >= elementTop && scrollPosition < elementBottom) {
                        activeSection.value = link.id;
                    }
                }
            });
        };
        
        const setupAnimations = () => {
            // Animation ultra-rapide des éléments
            gsap.utils.toArray('.dynamic-element').forEach((element, i) => {
                gsap.from(element, {
                    opacity: 0,
                    y: 14,
                    scale: 0.94,
                    rotate: gsap.utils.random(-6, 6),
                    duration: 0.12,
                    delay: i * 0.002,
                    ease: "back.out(1.8)",
                    scrollTrigger: {
                        trigger: element,
                        start: "top 95%",
                        toggleActions: "play none none none"
                    }
                });
            });

            

            // Tilt interactif (basé souris) pour .interactive-tilt
            document.querySelectorAll('.interactive-tilt').forEach(el => {
              const handle = (ev) => {
                const rect = el.getBoundingClientRect();
                const x = ev.clientX - rect.left;
                const y = ev.clientY - rect.top;
                const rx = ((y / rect.height) - 0.5) * -10;
                const ry = ((x / rect.width) - 0.5) * 10;
                el.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px) scale(1.02)`;
              };
              const reset = () => {
                el.style.transform = '';
              };
              el.addEventListener('mousemove', handle);
              el.addEventListener('mouseleave', reset);
            });

            // Enveloppes animées dans le Hero
            const stream = document.getElementById('mail-stream');
            if (stream) {
              const makeEnvelope = () => {
                const icon = document.createElement('i');
                icon.className = 'mail-envelope fas fa-envelope';
                if (Math.random() > 0.66) icon.classList.add('large');
                else if (Math.random() < 0.33) icon.classList.add('small');
                const startX = Math.random() * window.innerWidth;
                const startY = window.innerHeight + 40 + Math.random() * 80;
                icon.style.left = `${startX}px`;
                icon.style.top = `${startY}px`;
                stream.appendChild(icon);
                const driftX = (Math.random() - 0.5) * 200;
                const duration = 3.5 + Math.random() * 2.5;

                gsap.fromTo(icon,
                  { y: 0, x: 0, opacity: 0 },
                  { y: -window.innerHeight - 120, x: driftX, opacity: 1, duration, ease: 'sine.inOut', onComplete: () => icon.remove() }
                );
              };
              // Génération rythmée
              const spawn = () => { makeEnvelope(); if (Math.random() > 0.5) setTimeout(makeEnvelope, 400); };
              const interval = setInterval(spawn, 900);
              // Nettoyage si on quitte la page
              window.addEventListener('beforeunload', () => clearInterval(interval));
            }

            // Typed effect
            const typedTarget = document.getElementById('typed-subtitle');
            if (typedTarget) {
              const phrases = [
                "Réception intelligente des emails",
                "Traitement automatisé des courriers",
                "Archivage sécurisé et recherche instantanée"
              ];
              let p = 0, i = 0, deleting = false;
              const type = () => {
                const current = phrases[p];
                if (!deleting) {
                  i++;
                  typedTarget.textContent = current.slice(0, i);
                  if (i === current.length) {
                    deleting = true;
                    setTimeout(type, 1300);
                    return;
                  }
                } else {
                  i--;
                  typedTarget.textContent = current.slice(0, i);
                  if (i === 0) {
                    deleting = false; p = (p + 1) % phrases.length;
                  }
                }
                const speed = deleting ? 30 + Math.random()*40 : 40 + Math.random()*50;
                setTimeout(type, speed);
              };
              type();
            }

            // Papier avion au clic (CTA demo)
            const demoBtn = document.querySelector('.cta-demo');
            if (demoBtn) {
              demoBtn.addEventListener('click', (ev) => {
                const plane = document.createElement('i');
                plane.className = 'paper-plane fas fa-paper-plane';
                const size = 18 + Math.random()*10;
                plane.style.fontSize = `${size}px`;
                plane.style.left = `${ev.clientX}px`;
                plane.style.top = `${ev.clientY}px`;
                document.body.appendChild(plane);
                const dx = 200 + Math.random()*200;
                const dy = -200 - Math.random()*200;
                gsap.to(plane, { x: dx, y: dy, rotation: 25, duration: 1.2, ease: 'power2.out', onComplete: () => plane.remove() });
              });
            }

            // Animation séquentielle Réception -> Traitement -> Archivage
            const steps = document.querySelectorAll('.hero-pipeline .pipeline-step');
            const connectors = document.querySelectorAll('.hero-pipeline .pipeline-connector .pipeline-dot');
            if (steps.length === 3 && connectors.length === 2) {
              let idx = 0;
              const cycle = () => {
                steps.forEach(s => s.classList.remove('pipeline-active'));
                if (steps[idx]) steps[idx].classList.add('pipeline-active');
                // Sync dot animation offset
                connectors.forEach((dot, i) => {
                  dot.style.animationDelay = (i === 0 && idx === 0) ? '0s' : (i === 1 && idx === 1) ? '0s' : '0.4s';
                });
                idx = (idx + 1) % 3;
              };
              cycle();
              setInterval(cycle, 1600);
            }
        };

        const showLoader = ref(true);
        const faq = ref([
          { q: "Combien de temps faut-il pour implémenter LYKYD ?", a: "L'implémentation de LYKYD prend généralement 2 à 4 semaines selon la taille de votre organisation et la complexité de vos processus existants. Notre équipe vous accompagne à chaque étape.", open: false },
          { q: "LYKYD peut-il gérer différents types de documents ?", a: "Oui, LYKYD gère tous types de documents : courriers, factures, contrats, rapports, formulaires, etc. Le système reconnaît automatiquement le type de document et l'oriente vers le bon service.", open: false },
          { q: "Comment garantir la sécurité des documents numérisés ?", a: "LYKYD utilise un chiffrement AES-256, des sauvegardes automatiques, des droits d'accès personnalisables et respecte les normes RGPD. Vos données sont protégées à plusieurs niveaux.", open: false },
          { q: "Peut-on personnaliser LYKYD selon nos procédures ?", a: "Absolument ! LYKYD s'adapte à vos procédures internes. Vous pouvez définir vos propres workflows, étapes de validation, délais de traitement et règles de routage.", open: false },
          { q: "Comment former nos équipes à utiliser LYKYD ?", a: "Nous proposons une formation complète de 2 jours pour vos équipes, plus un support technique continu. L'interface intuitive de LYKYD facilite l'adoption par tous les utilisateurs.", open: false },
          { q: "Quels sont les coûts d'utilisation de LYKYD ?", a: "LYKYD propose un modèle d'abonnement mensuel ou annuel selon vos besoins. Contactez-nous pour un devis personnalisé basé sur le nombre d'utilisateurs et vos fonctionnalités.", open: false }
        ]);
        
        
        function toggleFaq(i) {
          faq.value[i].open = !faq.value[i].open;
        }

        // Système de gestion des demandes (réactivé)
        const requestForm = ref({
            client_name: '',
            client_email: '',
            client_phone: '',
            company: '',
            subject: '',
            description: '',
            priority: 'medium'
        });

        const isSubmitting = ref(false);
        const submitSuccess = ref(false);
        const submitError = ref('');
        const trackingId = ref('');

        // Suivi de demande
        const isTracking = ref(false);
        const trackingResult = ref(null);
        const trackingError = ref('');

        // Base API dynamique: fonctionne en file:// (ouvert direct) et en localhost
        const API_BASE = (() => {
            try {
                if (window && window.location && window.location.protocol === 'file:') {
                    return 'http://localhost:3000/api';
                }
                return '/api';
            } catch (e) {
                return '/api';
            }
        })();

        const getStatusLabel = (status) => ({
            pending: 'En attente',
            in_progress: 'En cours',
            completed: 'Terminée',
            cancelled: 'Annulée'
        }[status] || status);

        const getStatusClass = (status) => ({
            pending: 'bg-yellow-100 text-yellow-800',
            in_progress: 'bg-blue-100 text-blue-800',
            completed: 'bg-green-100 text-green-800',
            cancelled: 'bg-red-100 text-red-800'
        }[status] || 'bg-gray-100 text-gray-800');

        const getPriorityLabel = (priority) => ({
            low: 'Faible',
            medium: 'Moyenne',
            high: 'Élevée',
            urgent: 'Urgente'
        }[priority] || priority);

        const getPriorityClass = (priority) => ({
            low: 'bg-green-100 text-green-800',
            medium: 'bg-yellow-100 text-yellow-800',
            high: 'bg-orange-100 text-orange-800',
            urgent: 'bg-red-100 text-red-800'
        }[priority] || 'bg-gray-100 text-gray-800');

        const formatDate = (dateString) => new Date(dateString).toLocaleDateString('fr-FR', {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const submitRequest = async () => {
            isSubmitting.value = true; submitError.value = ''; submitSuccess.value = false;
            try {
                const response = await fetch(`${API_BASE}/requests`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestForm.value)
                });
                const data = await response.json().catch(() => ({}));
                if (response.ok) {
                    submitSuccess.value = true; trackingId.value = data.tracking_id;
                    try { localStorage.setItem('lastTrackingId', data.tracking_id || ''); } catch(e) {}
                    requestForm.value = { client_name:'', client_email:'', client_phone:'', company:'', subject:'', description:'', priority:'medium' };
                    setTimeout(() => { scrollTo('track-request'); }, 1500);
                } else {
                    const details = Array.isArray(data.details) ? data.details.map(d => `${d.path || d.param || ''}: ${d.msg || d.message || ''}`).join('\n') : '';
                    submitError.value = data.message || data.error || details || 'Erreur lors de la soumission';
                }
            } catch (e) { submitError.value = 'Erreur de connexion. Veuillez réessayer.'; }
            finally { isSubmitting.value = false; }
        };

        const trackRequest = async () => {
            if (!trackingId.value.trim()) return;
            isTracking.value = true; trackingError.value = ''; trackingResult.value = null;
            try {
                const res = await fetch(`${API_BASE}/requests/track/${trackingId.value.trim()}`);
                const data = await res.json();
                if (res.ok) trackingResult.value = data; else trackingError.value = data.message || 'Demande non trouvée';
            } catch(e) { trackingError.value = 'Erreur de connexion. Veuillez réessayer.'; }
            finally { isTracking.value = false; }
        };

        // Préremplir l'ID si déjà stocké
        onMounted(() => {
            try {
                const last = localStorage.getItem('lastTrackingId');
                if (last && !trackingId.value) trackingId.value = last;
            } catch(e) {}
        });

       
        const showLoginImageModal = ref(false);
        const openLoginImageModal = () => { showLoginImageModal.value = true; };
        const closeLoginImageModal = () => { showLoginImageModal.value = false; };

        onMounted(() => {
            window.addEventListener('scroll', handleScroll);
            gsap.registerPlugin(ScrollTrigger);
            setupAnimations();
            // Effet magnétique léger sur le CTA
            document.querySelectorAll('[data-magnetic="true"]').forEach(el => {
              const strength = 18;
              const rectFor = () => el.getBoundingClientRect();
              const onMove = (ev) => {
                const r = rectFor();
                const x = ((ev.clientX - (r.left + r.width/2)) / (r.width/2)) * strength;
                const y = ((ev.clientY - (r.top + r.height/2)) / (r.height/2)) * strength;
                el.style.transform = `translate(${x}px, ${y}px)`;
              };
              const onLeave = () => { el.style.transform = ''; };
              el.addEventListener('mousemove', onMove);
              el.addEventListener('mouseleave', onLeave);
            });
            setTimeout(() => {
                showLoader.value = false;
                // Masque le loader natif HTML
                const loader = document.getElementById('page-loader');
                if (loader) loader.style.display = 'none';
            }, 1200);
            
        });

        // Disposition visuelle en "désordre maîtrisé" pour les logos clients
        const cardLayoutPattern = [
            { r: -3, tx: -8,  ty: -6, s: 0.96 },
            { r: 2,  tx: 6,   ty: 4,  s: 1.04 },
            { r: -1, tx: 12,  ty: -4, s: 1.00 },
            { r: 3,  tx: -10, ty: 8,  s: 1.08 },
            { r: -2, tx: 8,   ty: -2, s: 0.92 },
            { r: 1,  tx: -6,  ty: 6,  s: 1.00 },
            { r: 0,  tx: 4,   ty: -6, s: 1.02 },
            { r: -2, tx: -12, ty: 2,  s: 0.98 }
        ];

        const getClientCardStyle = (index) => {
            const p = cardLayoutPattern[index % cardLayoutPattern.length];
            return {
                transform: `rotate(${p.r}deg) translate(${p.tx}px, ${p.ty}px)`
            };
        };

        const getClientImageStyle = (index) => {
            const p = cardLayoutPattern[index % cardLayoutPattern.length];
            const base = 100; // px, élargi
            const size = Math.round(base * p.s);
            return {
                width: `${size}px`,
                height: `${size}px`
            };
        };

        // Une seule pyramide descendante, pas de répétition
        const clientsPyramid = computed(() => {
            const all = clients.value.slice();
            const total = all.length;
            if (total === 0) return [];
            const k = Math.ceil((Math.sqrt(8 * total + 1) - 1) / 2);
            const rows = [];
            let start = 0;
            for (let row = k; row >= 1 && start < total; row--) {
                const count = Math.min(row, total - start);
                rows.push(all.slice(start, start + count));
                start += count;
            }
            return rows;
        });

        const getRowStyle = (rowIndex) => {
            const offsets = [0, 12, -12, 16, -16];
            const tx = offsets[rowIndex % offsets.length];
            return { transform: `translateX(${tx}px)` };
        };

        return {
            scrolled,
            showScrollToTop,
            mobileMenuOpen,
            activeSection,
            navLinks,
            features,
            softwareProducts,
            lykydUsers,
            clients,
            toggleMenu,
            scrollTo,
            showLoader,
            faq,
            toggleFaq,
            getClientCardStyle,
            getClientImageStyle,
            clientsPyramid,
            getRowStyle,
            showLoginImageModal,
            openLoginImageModal,
            closeLoginImageModal,
            // Demandes (UI)
            requestForm, isSubmitting, submitSuccess, submitError, trackingId, submitRequest,
            // Suivi
            isTracking, trackingResult, trackingError, trackRequest,
            // Utils
            getStatusLabel, getStatusClass, getPriorityLabel, getPriorityClass, formatDate
        };
    }
}).mount('#app');
});
