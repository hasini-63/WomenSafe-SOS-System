document.addEventListener('DOMContentLoaded', () => {
    // Check if volunteer is logged in
    const volunteerId = localStorage.getItem('volunteerId');
    const volunteerName = localStorage.getItem('volunteerName');
    
    if (!volunteerId || !volunteerName) {
        window.location.href = 'volunteer.html';
        return;
    }

    // DOM Elements
    const welcomeMessage = document.getElementById('welcomeMessage');
    const acceptedCountElement = document.getElementById('acceptedCount');
    const alertsList = document.getElementById('alertsList');
    const loadingView = document.getElementById('loadingView');
    const dashboardView = document.getElementById('dashboardView');
    
    // Socket.IO connection
    const socket = io('http://localhost:3000');
    
    // Initialize the dashboard
    initDashboard();

    async function initDashboard() {
        // Show loading state
        loadingView.style.display = 'block';
        dashboardView.style.display = 'none';
        
        try {
            // Load volunteer stats and active alerts in parallel
            await Promise.all([
                loadVolunteerStats(),
                loadActiveAlerts()
            ]);
            
            // Show dashboard
            loadingView.style.display = 'none';
            dashboardView.style.display = 'block';
            
            // Set up socket listeners
            setupSocketListeners();
            
        } catch (error) {
            console.error('Error initializing dashboard:', error);
            alert('Failed to load dashboard. Please try again.');
            loadingView.style.display = 'none';
        }
    }
    
    function setupSocketListeners() {
        // Handle new alert
        socket.on('newAlert', (alert) => {
            // Reload active alerts
            loadActiveAlerts();
            // Show notification
            showNotification('New SOS alert received!', 'info');
        });
        
        // Handle alert ended
        socket.on('alertEnded', (data) => {
            // Reload active alerts
            loadActiveAlerts();
        });
    }
    
    // Load volunteer stats
    async function loadVolunteerStats() {
        try {
            const response = await fetch(`http://localhost:3000/volunteerStats/${volunteerId}`);
            const data = await response.json();
            
            if (data.success) {
                acceptedCountElement.textContent = data.acceptedCount || 0;
            }
        } catch (error) {
            console.error('Error loading volunteer stats:', error);
            throw error;
        }
    }
    
    // Load active alerts
    async function loadActiveAlerts() {
        try {
            const response = await fetch('http://localhost:3000/activeAlerts');
            const data = await response.json();
            
            if (data.success) {
                renderAlerts(data.alerts || []);
            }
        } catch (error) {
            console.error('Error loading active alerts:', error);
            throw error;
        }
    }
    
    // Render alerts list
    function renderAlerts(alerts) {
        alertsList.innerHTML = '';
        
        if (alerts.length === 0) {
            alertsList.innerHTML = '<p class="no-alerts">No active alerts at the moment.</p>';
            return;
        }
        
        alerts.forEach(alert => {
            const alertElement = document.createElement('div');
            alertElement.className = 'alert-card';
            alertElement.innerHTML = `
                <h3>${alert.message || 'Emergency Alert'}</h3>
                <p><i class="fas fa-clock"></i> ${formatTimeAgo(alert.timestamp)}</p>
                <div class="alert-actions">
                    <button class="btn btn-accept" data-alert-id="${alert.id}">
                        <i class="fas fa-check-circle"></i> Accept
                    </button>
                    <button class="btn btn-reject" data-alert-id="${alert.id}">
                        <i class="fas fa-times-circle"></i> Reject
                    </button>
                </div>
            `;
            alertsList.appendChild(alertElement);
        });
        
        // Add event listeners
        document.querySelectorAll('.btn-accept').forEach(btn => {
            btn.addEventListener('click', handleAcceptAlert);
        });
        
        document.querySelectorAll('.btn-reject').forEach(btn => {
            btn.addEventListener('click', handleRejectAlert);
        });
    }
    
    // Handle accept alert
    function handleAcceptAlert(e) {
        const alertId = e.target.closest('button').dataset.alertId;
        
        // Show loading state
        const button = e.target.closest('button');
        const originalText = button.innerHTML;
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Accepting...';
        
        // Notify server
        socket.emit('volunteerAccepted', {
            volunteerId: parseInt(volunteerId),
            volunteerName,
            alertId
        }, (response) => {
            if (response && response.success) {
                // Redirect to live tracking
                window.location.href = `volunteerLive.html?alertId=${alertId}`;
            } else {
                // Show error and re-enable button
                button.disabled = false;
                button.innerHTML = originalText;
                showNotification('Failed to accept alert. Please try again.', 'error');
            }
        });
    }
    
    // Handle reject alert
    function handleRejectAlert(e) {
        const alertId = e.target.closest('button').dataset.alertId;
        
        // Update UI immediately for better UX
        const alertCard = e.target.closest('.alert-card');
        if (alertCard) {
            alertCard.style.opacity = '0.5';
            alertCard.style.pointerEvents = 'none';
        }
        
        // Notify server (if needed)
        socket.emit('volunteerRejected', {
            volunteerId: parseInt(volunteerId),
            alertId
        });
        
        // Show feedback
        showNotification('Alert rejected', 'info');
    }
    
    // Helper function to format time ago
    function formatTimeAgo(timestamp) {
        if (!timestamp) return 'Just now';
        
        const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
        let interval = Math.floor(seconds / 31536000);
        
        if (interval >= 1) return interval + ' years ago';
        interval = Math.floor(seconds / 2592000);
        if (interval >= 1) return interval + ' months ago';
        interval = Math.floor(seconds / 86400);
        if (interval >= 1) return interval + ' days ago';
        interval = Math.floor(seconds / 3600);
        if (interval >= 1) return interval + ' hours ago';
        interval = Math.floor(seconds / 60);
        if (interval >= 1) return interval + ' minutes ago';
        return 'Just now';
    }
    
    // Helper function to show notifications
    function showNotification(message, type = 'info') {
        // You can implement a more sophisticated notification system here
        console.log(`[${type.toUpperCase()}] ${message}`);
        alert(`[${type.toUpperCase()}] ${message}`);
    }
    
    // Initialize the dashboard when the page loads
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDashboard);
    } else {
        initDashboard();
    }
});