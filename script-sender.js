// Sender page functionality
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const sosButton = document.getElementById('sosButton');
    const initialView = document.getElementById('initialView');
    const sosActiveView = document.getElementById('sosActiveView');
    const messageInput = document.getElementById('messageInput');
    const sendMessageBtn = document.getElementById('sendMessageBtn');
    const foundPersonBtn = document.getElementById('foundPersonBtn');
    const volunteersList = document.getElementById('volunteersList');
    const noVolunteers = document.getElementById('noVolunteers');
    
    // State
    let socket;
    let senderId = `sender-${Date.now()}`;
    let watchId;
    let currentLocation = null;
    let map;
    let volunteers = new Map();
    
    // Initialize the page
    init();
    
    function init() {
        // Initialize socket connection
        socket = io('http://localhost:3000');
        
        // Set up socket event listeners
        setupSocketListeners();
        
        // Set up UI event listeners
        setupEventListeners();
    }
    
    function setupSocketListeners() {
        // Handle connection success
        socket.on('connect', () => {
            console.log('Connected to server with ID:', socket.id);
            senderId = socket.id;
        });
        
        // Handle volunteer accepted the alert
        socket.on('volunteerAccepted', (data) => {
            const { volunteer } = data;
            
            // Add volunteer to the list
            if (!volunteers.has(volunteer.id)) {
                volunteers.set(volunteer.id, volunteer);
                updateVolunteersList();
                
                // Notify user
                showNotification(`Volunteer ${volunteer.name || 'Anonymous'} is on the way!`, 'success');
                playNotificationSound();
            }
            
            // If this is the first volunteer, show the map
            if (volunteers.size === 1) {
                initMap('map');
                if (currentLocation) {
                    centerMapOnLocation(currentLocation);
                    updateMarker('sender', currentLocation, 'Your location', {
                        url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png'
                    });
                }
            }
        });
        
        // Handle volunteer location update
        socket.on('volunteerLocationUpdated', (data) => {
            const { volunteerId, location, name } = data;
            
            // Update volunteer's location
            if (volunteers.has(volunteerId)) {
                const volunteer = volunteers.get(volunteerId);
                volunteer.location = location;
                
                // Update the marker on the map
                if (map) {
                    updateMarker(
                        `volunteer-${volunteerId}`, 
                        location, 
                        name || 'Volunteer',
                        {
                            url: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png'
                        }
                    );
                }
                
                // Update the distance in the volunteers list
                updateVolunteersList();
            }
        });
        
        // Handle alert resolved
        socket.on('alertResolved', () => {
            showNotification('The alert has been resolved.', 'success');
            resetUI();
        });
        
        // Handle error
        socket.on('error', (error) => {
            console.error('Socket error:', error);
            showNotification('Connection error. Please refresh the page.', 'error');
        });
    }
    
    function setupEventListeners() {
        // SOS Button Click
        if (sosButton) {
            sosButton.addEventListener('click', handleSOSButtonClick);
        }
        
        // Send Message Button Click
        if (sendMessageBtn) {
            sendMessageBtn.addEventListener('click', sendMessage);
        }
        
        // Send message on Enter key
        if (messageInput) {
            messageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    sendMessage();
                }
            });
        }
        
        // Found Person Button Click
        if (foundPersonBtn) {
            foundPersonBtn.addEventListener('click', handleFoundPerson);
        }
    }
    
    async function handleSOSButtonClick() {
        try {
            // Request location permission
            const position = await getCurrentPositionWithTimeout();
            currentLocation = {
                lat: position.lat,
                lng: position.lng
            };
            
            // Show active view
            initialView.style.display = 'none';
            sosActiveView.style.display = 'block';
            
            // Send SOS alert to server
            socket.emit('sosAlert', {
                senderId,
                location: currentLocation,
                message: messageInput.value || 'I need help!',
                timestamp: new Date().toISOString()
            });
            
            // Start watching position
            startWatchingPosition();
            
            // Show success message
            showNotification('SOS Alert sent! Volunteers have been notified.', 'success');
            playNotificationSound();
            
        } catch (error) {
            console.error('Error getting location:', error);
            showNotification('Error getting your location. Please enable location services and try again.', 'error');
        }
    }
    
    function startWatchingPosition() {
        // Clear any existing watcher
        if (watchId) {
            navigator.geolocation.clearWatch(watchId);
        }
        
        // Watch for position changes
        watchId = watchPosition((position) => {
            currentLocation = {
                lat: position.lat,
                lng: position.lng
            };
            
            // Update sender's location on the map
            if (map) {
                updateMarker('sender', currentLocation, 'Your location', {
                    url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png'
                });
                centerMapOnLocation(currentLocation);
            }
            
            // Send location update to server
            socket.emit('updateSenderLocation', {
                senderId,
                location: currentLocation
            });
        });
    }
    
    function initMap(elementId) {
        if (!currentLocation) return;
        
        // Initialize the map
        map = new google.maps.Map(document.getElementById(elementId || 'map'), {
            center: currentLocation,
            zoom: 15,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
            styles: [
                {
                    featureType: 'poi',
                    elementType: 'labels',
                    stylers: [{ visibility: 'off' }]
                }
            ]
        });
        
        // Add marker for sender
        updateMarker('sender', currentLocation, 'Your location', {
            url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png'
        });
        
        return map;
    }
    
    function centerMapOnLocation(location) {
        if (map && location) {
            map.panTo(location);
        }
    }
    
    function updateVolunteersList() {
        if (volunteers.size === 0) {
            noVolunteers.style.display = 'block';
            volunteersList.innerHTML = '';
            return;
        }
        
        noVolunteers.style.display = 'none';
        volunteersList.innerHTML = '';
        
        // Sort volunteers by distance (closest first)
        const sortedVolunteers = Array.from(volunteers.values()).sort((a, b) => {
            if (!a.location || !b.location || !currentLocation) return 0;
            
            const distA = calculateDistance(
                currentLocation,
                a.location
            );
            
            const distB = calculateDistance(
                currentLocation,
                b.location
            );
            
            return distA - distB;
        });
        
        // Create volunteer list items
        sortedVolunteers.forEach(volunteer => {
            const distance = volunteer.location && currentLocation 
                ? formatDistance(calculateDistance(currentLocation, volunteer.location))
                : 'Unknown distance';
            
            const volunteerEl = document.createElement('div');
            volunteerEl.className = 'volunteer-item';
            volunteerEl.innerHTML = `
                <div class="volunteer-avatar">
                    ${volunteer.name ? volunteer.name.charAt(0).toUpperCase() : 'V'}
                </div>
                <div class="volunteer-info">
                    <div class="volunteer-name">${volunteer.name || 'Anonymous Volunteer'}</div>
                    <div class="volunteer-status">${distance} away • On the way</div>
                </div>
            `;
            
            volunteersList.appendChild(volunteerEl);
        });
    }
    
    function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;
        
        // Send message to server
        socket.emit('messageFromSender', {
            senderId,
            message,
            timestamp: new Date().toISOString()
        });
        
        // Clear input
        messageInput.value = '';
        
        // Show message in UI (you can enhance this with a chat UI)
        showNotification('Message sent to volunteers', 'success');
    }
    
    async function handleFoundPerson() {
        if (confirm('Are you sure you want to mark this as resolved? This will notify all volunteers.')) {
            try {
                // Send found person event to server
                socket.emit('foundPerson', { senderId });
                
                // Stop watching position
                if (watchId) {
                    navigator.geolocation.clearWatch(watchId);
                    watchId = null;
                }
                
                // Show success message
                showNotification('Thank you for using WomenSafe. Help is on the way!', 'success');
                
                // Reset UI after a delay
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 3000);
                
            } catch (error) {
                console.error('Error handling found person:', error);
                showNotification('Error updating status. Please try again.', 'error');
            }
        }
    }
    
    function resetUI() {
        // Clear any existing watcher
        if (watchId) {
            navigator.geolocation.clearWatch(watchId);
            watchId = null;
        }
        
        // Reset state
        volunteers.clear();
        currentLocation = null;
        
        // Reset UI
        initialView.style.display = 'block';
        sosActiveView.style.display = 'none';
        messageInput.value = '';
        volunteersList.innerHTML = '';
        noVolunteers.style.display = 'block';
        
        // Clear map if it exists
        if (map) {
            clearAllMarkers();
            map = null;
        }
    }
    
    // Handle page visibility changes
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && watchId) {
            // Page became visible, refresh location
            getCurrentPositionWithTimeout()
                .then(position => {
                    currentLocation = {
                        lat: position.lat,
                        lng: position.lng
                    };
                    
                    // Update server with current location
                    socket.emit('updateSenderLocation', {
                        senderId,
                        location: currentLocation
                    });
                })
                .catch(console.error);
        }
    });
    
    // Handle beforeunload
    window.addEventListener('beforeunload', () => {
        if (watchId) {
            navigator.geolocation.clearWatch(watchId);
        }
        
        // Notify server that user is leaving
        if (socket && socket.connected) {
            socket.emit('senderDisconnected', { senderId });
        }
    });
});
