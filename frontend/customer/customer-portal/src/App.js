import React, { useState } from 'react';
import CustomerSignup from './components/CustomerSignup';
import CustomerLogin from './components/CustomerLogin';
import CustomerDashboard from './components/CustomerDashboard';
import './App.css';

function App() {
  const [currentView, setCurrentView] = useState('login');
  const [user, setUser] = useState(null);

  const handleLogin = (userData) => {
    console.log('Login successful:', userData);
    setUser(userData);
    setCurrentView('dashboard');
  };

  const handleSignup = (userData) => {
    console.log('Signup successful:', userData);
    // After signup, redirect to login
    setCurrentView('login');
  };

  const handleLogout = () => {
    console.log('Logout');
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setCurrentView('login');
  };

  const handleSwitchToLogin = () => {
    console.log('Switching to login');
    setCurrentView('login');
  };

  const handleSwitchToSignup = () => {
    console.log('Switching to signup');
    setCurrentView('signup');
  };

  return (
    <div className="App">
      {/* Login View */}
      {currentView === 'login' && (
        <CustomerLogin
          onLogin={handleLogin}
          onSwitchToSignup={handleSwitchToSignup}
        />
      )}
      
      {/* Signup View */}
      {currentView === 'signup' && (
        <CustomerSignup
          onSignup={handleSignup}
          onSwitchToLogin={handleSwitchToLogin}
        />
      )}
      
      {/* Dashboard View */}
      {currentView === 'dashboard' && user && (
        <CustomerDashboard user={user} onLogout={handleLogout} />
      )}
    </div>
  );
}

export default App;