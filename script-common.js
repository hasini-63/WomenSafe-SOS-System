// Common functions and utilities used across the application

// Show a notification message
function showNotification(message, type = 'info', duration = 5000) {
    // Create notification element if it doesn't exist
    let notification = document.getElementById('globalNotification');
    
    if (!notification) {
        notification = document.createElement('div');
        notification.id = 'globalNotification';
        document.body.appendChild(notification);
    }
    
    // Set notification content and style
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    
    // Auto-hide after duration
    setTimeout(() => {
        notification.classList.remove('show');
    }, duration);
}

// Play notification sound
function playNotificationSound() {
    const audio = document.getElementById('notificationSound');
    if (audio) {
        audio.currentTime = 0;
        audio.play().catch(e => console.log('Audio play failed:', e));
    }
}

// Format date to readable string
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    
    return date.toLocaleString();
}

// Get URL parameters
function getUrlParameter(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
}

// Initialize Google Maps
let map;
let markers = {};

function initMap(elementId, center = { lat: 0, lng: 0 }, zoom = 12) {
    const mapElement = document.getElementById(elementId);
    if (!mapElement) return null;
    
    map = new google.maps.Map(mapElement, {
        center,
        zoom,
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
    
    return map;
}

// Add or update a marker on the map
function updateMarker(id, position, title, icon = null, map = null) {
    if (!map) map = window.map;
    if (!map) return null;
    
    if (markers[id]) {
        // Update existing marker
        markers[id].setPosition(position);
        if (title) markers[id].setTitle(title);
        if (icon) markers[id].setIcon(icon);
    } else {
        // Create new marker
        markers[id] = new google.maps.Marker({
            position,
            map,
            title,
            icon
        });
    }
    
    return markers[id];
}

// Remove a marker from the map
function removeMarker(id) {
    if (markers[id]) {
        markers[id].setMap(null);
        delete markers[id];
    }
}

// Clear all markers
function clearAllMarkers() {
    Object.keys(markers).forEach(id => {
        if (markers[id]) {
            markers[id].setMap(null);
        }
    });
    markers = {};
}

// Get current geolocation
function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation is not supported by your browser'));
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            (error) => {
                console.error('Error getting location:', error);
                reject(error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    });
}

// Watch position and call callback with updates
function watchPosition(callback) {
    if (!navigator.geolocation) {
        console.error('Geolocation is not supported by your browser');
        return null;
    }
    
    return navigator.geolocation.watchPosition(
        (position) => {
            callback({
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy,
                timestamp: position.timestamp
            });
        },
        (error) => {
            console.error('Error watching position:', error);
            showNotification('Error getting your location', 'error');
        },
        {
            enableHighAccuracy: true,
            maximumAge: 3000,
            timeout: 5000
        }
    );
}

// Calculate distance between two coordinates in meters
function calculateDistance(coord1, coord2) {
    const R = 6371e3; // Earth radius in meters
    const φ1 = coord1.lat * Math.PI/180;
    const φ2 = coord2.lat * Math.PI/180;
    const Δφ = (coord2.lat - coord1.lat) * Math.PI/180;
    const Δλ = (coord2.lng - coord1.lng) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
}

// Format distance to readable string
function formatDistance(meters) {
    if (meters < 1000) {
        return `${Math.round(meters)}m`;
    } else {
        return `${(meters / 1000).toFixed(1)}km`;
    }
}

// Debounce function to limit how often a function can be called
function debounce(func, wait) {
    let timeout;
    return function(...args) {
        const context = this;
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(context, args), wait);
    };
}

// Throttle function to limit how often a function can be called
function throttle(func, limit) {
    let lastFunc;
    let lastRan;
    return function() {
        const context = this;
        const args = arguments;
        if (!lastRan) {
            func.apply(context, args);
            lastRan = Date.now();
        } else {
            clearTimeout(lastFunc);
            lastFunc = setTimeout(function() {
                if ((Date.now() - lastRan) >= limit) {
                    func.apply(context, args);
                    lastRan = Date.now();
                }
            }, limit - (Date.now() - lastRan));
        }
    };
}

// Get user's current position with a timeout
function getCurrentPositionWithTimeout(timeout = 10000) {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation is not supported by your browser'));
            return;
        }

        const timer = setTimeout(() => {
            reject(new Error('Request timed out'));
        }, timeout);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                clearTimeout(timer);
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            (error) => {
                clearTimeout(timer);
                reject(error);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: timeout - 1000
            }
        );
    });
}

// Export functions for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        showNotification,
        playNotificationSound,
        formatDate,
        getUrlParameter,
        initMap,
        updateMarker,
        removeMarker,
        clearAllMarkers,
        getCurrentLocation,
        watchPosition,
        calculateDistance,
        formatDistance,
        debounce,
        throttle,
        getCurrentPositionWithTimeout
    };
}
