document.addEventListener('DOMContentLoaded', () => {
    const registrationForm = document.getElementById('registrationForm');
    const loadingView = document.getElementById('loadingView');
    const volNameInput = document.getElementById('volName');
    const volPhoneInput = document.getElementById('volPhone');
    const volPasswordInput = document.getElementById('volPassword');
    const registerBtn = document.getElementById('registerBtn');

    // Check if already logged in
    const volunteerId = localStorage.getItem('volunteerId');
    const volunteerName = localStorage.getItem('volunteerName');
    if (volunteerId && volunteerName) {
        window.location.href = 'volunteerDashboard.html';
        return;
    }

    // Set up event listeners
    registerBtn?.addEventListener('click', handleRegistration);

    // Handle form submission
    async function handleRegistration() {
        const name = volNameInput.value.trim();
        const phone = volPhoneInput.value.trim();
        const password = volPasswordInput.value;

        // Basic validation
        if (!name || !phone || !password) {
            alert('Please fill in all fields');
            return;
        }

        // Show loading state
        registrationForm.style.display = 'none';
        loadingView.style.display = 'block';

        try {
            const response = await fetch('http://localhost:3000/registerVolunteer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ name, phone, password })
            });

            const data = await response.json();

            if (data.success) {
                // Save to localStorage
                localStorage.setItem('volunteerId', data.volunteerId);
                localStorage.setItem('volunteerName', data.name);
                
                // Redirect to dashboard
                window.location.href = 'volunteerDashboard.html';
            } else {
                throw new Error(data.error || 'Registration failed');
            }
        } catch (error) {
            console.error('Registration error:', error);
            alert(error.message || 'Registration failed. Please try again.');
            
            // Reset form
            registrationForm.style.display = 'block';
            loadingView.style.display = 'none';
        }
    }

    // Handle Enter key in form fields
    [volNameInput, volPhoneInput, volPasswordInput].forEach(input => {
        input?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleRegistration();
            }
        });
    });
});