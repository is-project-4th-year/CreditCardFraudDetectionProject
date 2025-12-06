import React, { useState } from 'react';
import { CreditCard, User, Lock, Eye, EyeOff, AlertCircle, Shield, ArrowRight } from 'lucide-react';

const CustomerLogin = ({ onLogin, onSwitchToSignup }) => {
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
    if (apiError) {
      setApiError('');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    }
    
    if (!formData.password) {
      newErrors.password = 'Password is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setApiError('');

    try {
      const loginData = {
        username: formData.username,
        password: formData.password
      };

      console.log('Attempting login with:', loginData);

      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(loginData)
      });

      const data = await response.json();
      console.log('Response from server:', data);

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      // Store token in localStorage
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      // Call the onLogin callback with user data
      if (onLogin) {
        onLogin(data.user);
      }

    } catch (error) {
      console.error('Login error:', error);
      setApiError(error.message || 'Failed to login. Please check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderInputField = (icon, label, name, type, placeholder, error) => (
    <div key={name}>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <div className="relative">
        {React.createElement(icon, { 
          className: "absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400",
          size: 20
        })}
        <input
          type={type || 'text'}
          name={name}
          value={formData[name] || ''}
          onChange={handleChange}
          className={`w-full pl-11 pr-4 py-3 border ${error ? 'border-red-500' : 'border-gray-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition`}
          placeholder={placeholder}
        />
      </div>
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );

  const renderPasswordField = () => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
        <input
          type={showPassword ? 'text' : 'password'}
          name="password"
          value={formData.password || ''}
          onChange={handleChange}
          className={`w-full pl-11 pr-11 py-3 border ${errors.password ? 'border-red-500' : 'border-gray-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition`}
          placeholder="Enter your password"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
          {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
    </div>
  );

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      {/* Background Image with Overlay */}
      <div className="absolute inset-0 z-0">
        {/* Credit Card Background Pattern */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900"></div>
        
        {/* Animated Credit Cards Background */}
        <div className="absolute inset-0 opacity-20">
          <svg className="absolute top-10 left-10 w-64 h-40 text-white transform -rotate-12" viewBox="0 0 256 160" fill="currentColor">
            <rect width="256" height="160" rx="12" />
            <rect x="20" y="20" width="40" height="30" fill="gold" rx="4" />
            <circle cx="236" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
            <circle cx="216" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
          </svg>
          
          <svg className="absolute top-1/4 right-20 w-72 h-44 text-white transform rotate-6 opacity-50" viewBox="0 0 256 160" fill="currentColor">
            <rect width="256" height="160" rx="12" />
            <rect x="20" y="20" width="40" height="30" fill="gold" rx="4" />
            <circle cx="236" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
            <circle cx="216" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
          </svg>
          
          <svg className="absolute bottom-20 left-1/4 w-80 h-48 text-white transform -rotate-6" viewBox="0 0 256 160" fill="currentColor">
            <rect width="256" height="160" rx="12" />
            <rect x="20" y="20" width="40" height="30" fill="gold" rx="4" />
            <circle cx="236" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
            <circle cx="216" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
          </svg>
          
          <svg className="absolute bottom-1/3 right-1/4 w-64 h-40 text-white transform rotate-12 opacity-40" viewBox="0 0 256 160" fill="currentColor">
            <rect width="256" height="160" rx="12" />
            <rect x="20" y="20" width="40" height="30" fill="gold" rx="4" />
            <circle cx="236" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
            <circle cx="216" cy="140" r="15" fill="rgba(255,255,255,0.3)" />
          </svg>
        </div>
        
        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/30 via-purple-600/30 to-indigo-600/30 backdrop-blur-sm"></div>
        
        {/* Dot Pattern Overlay */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: `radial-gradient(circle, white 1px, transparent 1px)`,
          backgroundSize: '50px 50px'
        }}></div>
      </div>

      {/* Login Card */}
      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-8 text-white text-center">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
              <CreditCard size={32} className="text-blue-600" />
            </div>
            <h1 className="text-3xl font-bold mb-2">Welcome Back</h1>
            <p className="text-blue-100">Sign in to your account</p>
          </div>

          {/* API Error Message */}
          {apiError && (
            <div className="mx-8 mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="text-red-800 font-medium">Login Error</p>
                <p className="text-red-700 text-sm mt-1">{apiError}</p>
              </div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="p-8">
            <div className="space-y-4">
              {renderInputField(User, "Username", "username", "text", "Enter your username", errors.username)}
              {renderPasswordField()}
            </div>

            {/* Forgot Password Link */}
            <div className="mt-4 text-right">
              <button
                type="button"
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                onClick={() => alert('Forgot password feature coming soon!')}
              >
                Forgot Password?
              </button>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-6 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={20} />
                </>
              )}
            </button>

            {/* Security Badge */}
            <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-600">
              <Shield size={16} className="text-green-600" />
              <span>Secured Credit Card System</span>
            </div>
          </form>

          {/* Footer */}
          <div className="bg-gray-50 px-8 py-4 text-center border-t">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <button
                onClick={onSwitchToSignup}
                className="text-blue-600 hover:text-blue-700 font-semibold"
              >
                Sign Up
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerLogin;