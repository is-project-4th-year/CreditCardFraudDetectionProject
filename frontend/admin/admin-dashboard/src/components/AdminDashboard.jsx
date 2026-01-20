import React, { useState, useEffect } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertCircle, TrendingUp, DollarSign, Users, CreditCard, Shield, Activity, Settings, LogOut, Menu, X, Search, Filter, Download, CheckCircle, XCircle, Lock, Unlock, ChevronLeft, ChevronRight, Store, Ban, Flag } from 'lucide-react';

const AdminDashboard = ({ onLogout }) => {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [userSearch, setUserSearch] = useState('');
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  // Pagination states
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionTotal, setTransactionTotal] = useState(0);
  const [transactionTotalPages, setTransactionTotalPages] = useState(1);
  
  const [alertPage, setAlertPage] = useState(1);
  const [alertTotal, setAlertTotal] = useState(0);
  const [alertTotalPages, setAlertTotalPages] = useState(1);
  
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);
  
  const [limitRequestPage, setLimitRequestPage] = useState(1);
  const [limitRequestTotal, setLimitRequestTotal] = useState(0);
  const [limitRequestTotalPages, setLimitRequestTotalPages] = useState(1);
  
  const [merchantPage, setMerchantPage] = useState(1);
  const [merchantTotal, setMerchantTotal] = useState(0);
  const [merchantTotalPages, setMerchantTotalPages] = useState(1);
  const [merchants, setMerchants] = useState([]);
  const [merchantSearch, setMerchantSearch] = useState('');
  const [merchantSortBy, setMerchantSortBy] = useState('fraud_percentage');
  const [merchantSortOrder, setMerchantSortOrder] = useState('desc');
  const [merchantShowBlocked, setMerchantShowBlocked] = useState('all');
  
  const [reports, setReports] = useState([]);
  const [reportPage, setReportPage] = useState(1);
  const [reportTotal, setReportTotal] = useState(0);
  const [reportTotalPages, setReportTotalPages] = useState(1);
  const [reportStatus, setReportStatus] = useState('pending');
  
  // Filter states
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRisk, setFilterRisk] = useState('all');
  const [filterAlertLevel, setFilterAlertLevel] = useState('all');
  const [filterLimitStatus, setFilterLimitStatus] = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  
  // State for all data
  const [stats, setStats] = useState({
    totalTransactions: 0,
    fraudDetected: 0,
    fraudRate: 0,
    amountProtected: 0,
    activeUsers: 0,
    pendingReviews: 0
  });
  const [fraudTrendData, setFraudTrendData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [fraudAlerts, setFraudAlerts] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [limitRequests, setLimitRequests] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userCards, setUserCards] = useState([]);
  const [showUserCardsModal, setShowUserCardsModal] = useState(false);
  
  // User selection for cards page
  const [selectedUserId, setSelectedUserId] = useState('');

  const token = localStorage.getItem('token');
  const PER_PAGE = 30;

  // Pagination Component
  const Pagination = ({ currentPage, totalPages, onPageChange, totalItems }) => {
    const pages = [];
    const maxPagesToShow = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
    let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
    
    if (endPage - startPage < maxPagesToShow - 1) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return (
      <div className="flex items-center justify-between border-t pt-4 mt-4">
        <div className="text-sm text-gray-600">
          Showing page {currentPage} of {totalPages} ({totalItems} total items)
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-3 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          
          {startPage > 1 && (
            <>
              <button onClick={() => onPageChange(1)} className="px-3 py-2 border rounded-lg hover:bg-gray-50">
                1
              </button>
              {startPage > 2 && <span className="px-3 py-2">...</span>}
            </>
          )}
          
          {pages.map(page => (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              className={`px-3 py-2 border rounded-lg ${
                currentPage === page 
                  ? 'bg-blue-600 text-white' 
                  : 'hover:bg-gray-50'
              }`}
            >
              {page}
            </button>
          ))}
          
          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <span className="px-3 py-2">...</span>}
              <button onClick={() => onPageChange(totalPages)} className="px-3 py-2 border rounded-lg hover:bg-gray-50">
                {totalPages}
              </button>
            </>
          )}
          
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-3 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    );
  };

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      };

      const [statsRes, trendsRes, categoriesRes, transactionsRes, alertsRes] = await Promise.all([
        fetch('http://localhost:5000/api/dashboard/stats', { headers }),
        fetch('http://localhost:5000/api/dashboard/fraud-trends', { headers }),
        fetch('http://localhost:5000/api/dashboard/categories', { headers }),
        fetch('http://localhost:5000/api/transactions/recent', { headers }),
        fetch('http://localhost:5000/api/alerts/active', { headers })
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (trendsRes.ok) setFraudTrendData(await trendsRes.json());
      if (categoriesRes.ok) setCategoryData(await categoriesRes.json());
      if (transactionsRes.ok) setRecentTransactions(await transactionsRes.json());
      if (alertsRes.ok) setFraudAlerts(await alertsRes.json());
      
    } catch (err) {
      setError('Failed to load dashboard data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch paginated transactions
  const fetchTransactionsPaginated = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page,
        per_page: PER_PAGE,
        status: filterStatus,
        risk: filterRisk
      });
      
      const response = await fetch(`http://localhost:5000/api/admin/transactions/paginated?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setRecentTransactions(data.transactions);
        setTransactionTotal(data.total);
        setTransactionTotalPages(data.total_pages);
        setTransactionPage(data.page);
      }
    } catch (err) {
      setError('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  };

  // Fetch paginated alerts
  const fetchAlertsPaginated = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page,
        per_page: PER_PAGE,
        level: filterAlertLevel
      });
      
      const response = await fetch(`http://localhost:5000/api/admin/alerts/paginated?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setFraudAlerts(data.alerts);
        setAlertTotal(data.total);
        setAlertTotalPages(data.total_pages);
        setAlertPage(data.page);
      }
    } catch (err) {
      setError('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  // Fetch paginated users
// Fetch paginated users
const fetchUsersPaginated = async (page = 1, search = userSearch) => {
  setLoading(true);
  try {
    const params = new URLSearchParams({
      page: page,
      per_page: PER_PAGE,
      search: search
    });
    
    const response = await fetch(`http://localhost:5000/api/admin/users/paginated?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      setAllUsers(data.users);
      setUserTotal(data.total);
      setUserTotalPages(data.total_pages);
      setUserPage(data.page);
    }
  } catch (err) {
    setError('Failed to load users');
  } finally {
    setLoading(false);
  }
};

  // Fetch paginated limit requests
  const fetchLimitRequestsPaginated = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page,
        per_page: PER_PAGE,
        status: filterLimitStatus
      });
      
      const response = await fetch(`http://localhost:5000/api/admin/limit-requests/paginated?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setLimitRequests(data.requests);
        setLimitRequestTotal(data.total);
        setLimitRequestTotalPages(data.total_pages);
        setLimitRequestPage(data.page);
      }
    } catch (err) {
      setError('Failed to load limit requests');
    } finally {
      setLoading(false);
    }
  };

  // Fetch user cards
  const fetchUserCards = async (userId) => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:5000/api/admin/users/${userId}/cards`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (response.ok) {
        const data = await response.json();
        setUserCards(data.cards);
        setSelectedUser(data.user);
      }
    } catch (err) {
      setError('Failed to load user cards');
    } finally {
      setLoading(false);
    }
  };

  // Freeze/unfreeze card (admin)
  const adminFreezeCard = async (cardId, currentStatus) => {
    try {
      const response = await fetch(`http://localhost:5000/api/admin/cards/${cardId}/freeze`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ is_frozen: !currentStatus })
      });
      if (response.ok) {
        alert(currentStatus ? 'Card unfrozen successfully!' : 'Card frozen successfully!');
        if (selectedUserId) {
          fetchUserCards(parseInt(selectedUserId));
        }
      }
    } catch (err) {
      alert('Failed to update card status');
    }
  };

  // Approve limit request
  const handleApproveLimitRequest = async (requestId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/admin/limit-requests/${requestId}/approve`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ notes: 'Approved by admin' })
      });
      if (response.ok) {
        alert('Limit request approved successfully!');
        fetchLimitRequestsPaginated(limitRequestPage);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to approve request');
      }
    } catch (err) {
      console.error('Error approving request:', err);
      alert('Failed to approve request');
    }
  };

  // Reject limit request
  const handleRejectLimitRequest = async (requestId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/admin/limit-requests/${requestId}/reject`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ notes: 'Rejected by admin' })
      });
      if (response.ok) {
        alert('Limit request rejected successfully!');
        fetchLimitRequestsPaginated(limitRequestPage);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to reject request');
      }
    } catch (err) {
      console.error('Error rejecting request:', err);
      alert('Failed to reject request');
    }
  };

  // Resolve alert
  const resolveAlert = async (alertId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/admin/alerts/${alertId}/resolve`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        alert('Alert resolved successfully!');
        fetchAlertsPaginated(alertPage);
      }
    } catch (err) {
      alert('Failed to resolve alert');
    }
  };

  // Export transactions
  const handleExportTransactions = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/admin/transactions/export', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (response.ok) {
        const data = await response.json();
        
        // Create blob and download
        const blob = new Blob([data.csv_data], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = data.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        alert(`Exported ${data.count} transactions successfully!`);
      }
    } catch (err) {
      alert('Failed to export transactions');
    }
  };

  // Fetch merchants
  const fetchMerchantsPaginated = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page,
        per_page: PER_PAGE,
        search: merchantSearch,
        sort_by: merchantSortBy,
        sort_order: merchantSortOrder,
        show_blocked: merchantShowBlocked
      });
      
      const response = await fetch(`http://localhost:5000/api/admin/merchants/statistics?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setMerchants(data.merchants);
        setMerchantTotal(data.total);
        setMerchantTotalPages(data.total_pages);
        setMerchantPage(data.page);
      }
    } catch (err) {
      setError('Failed to load merchants');
    } finally {
      setLoading(false);
    }
  };

  // Block merchant
  const handleBlockMerchant = async (merchantId, merchantName) => {
    const reason = prompt(`Enter reason for blocking "${merchantName}":`);
    if (!reason) return;
    
    try {
      const response = await fetch(`http://localhost:5000/api/admin/merchants/${merchantId}/block`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason })
      });
      
      if (response.ok) {
        alert(`Merchant "${merchantName}" has been blocked successfully!`);
        fetchMerchantsPaginated(merchantPage);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to block merchant');
      }
    } catch (err) {
      console.error('Error blocking merchant:', err);
      alert('Failed to block merchant');
    }
  };

  // Unblock merchant
  const handleUnblockMerchant = async (merchantId, merchantName) => {
    if (!window.confirm(`Are you sure you want to unblock "${merchantName}"?`)) return;
    
    try {
      const response = await fetch(`http://localhost:5000/api/admin/merchants/${merchantId}/unblock`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        alert(`Merchant "${merchantName}" has been unblocked successfully!`);
        fetchMerchantsPaginated(merchantPage);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to unblock merchant');
      }
    } catch (err) {
      console.error('Error unblocking merchant:', err);
      alert('Failed to unblock merchant');
    }
  };

  const fetchReportsPaginated = async (page = 1) => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/admin/reports?page=${page}&per_page=20&status=${reportStatus}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setReports(data.reports);
        setReportTotal(data.total);
        setReportPage(data.page);
        setReportTotalPages(data.total_pages);
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    }
  };

  const handleResolveReport = async (reportId) => {
    const notes = prompt('Enter admin notes for resolving this report (optional):');
    if (notes === null) return; // User cancelled

    try {
      const response = await fetch(
        `http://localhost:5000/api/admin/reports/${reportId}/resolve`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ notes })
        }
      );

      if (response.ok) {
        alert('Report resolved successfully');
        fetchReportsPaginated(reportPage);
      } else {
        alert('Failed to resolve report');
      }
    } catch (err) {
      console.error('Error resolving report:', err);
      alert('Failed to resolve report');
    }
  };

  // Load data based on current page
  useEffect(() => {
    switch (currentPage) {
      case 'dashboard':
        fetchDashboardData();
        break;
      case 'transactions':
        fetchTransactionsPaginated(1);
        break;
      case 'alerts':
        fetchAlertsPaginated(1);
        fetchReportsPaginated(1);
        break;
      case 'users':
        fetchUsersPaginated(1);
        break;
      case 'cards':
        fetchUsersPaginated(1); // Load users for dropdown
        setSelectedUserId('');
        setUserCards([]);
        setSelectedUser(null);
        break;
      case 'merchants':
        fetchMerchantsPaginated(1);
        break;
      case 'limit-requests':
        fetchLimitRequestsPaginated(1);
        break;
      default:
        break;
    }
  }, [currentPage]);

  // Refetch when filters change
  useEffect(() => {
    if (currentPage === 'transactions') {
      setTransactionPage(1);
      fetchTransactionsPaginated(1);
    }
  }, [filterStatus, filterRisk]);

  useEffect(() => {
    if (currentPage === 'alerts') {
      setAlertPage(1);
      fetchAlertsPaginated(1);
    }
  }, [filterAlertLevel]);

  useEffect(() => {
    if (currentPage === 'limit-requests') {
      setLimitRequestPage(1);
      fetchLimitRequestsPaginated(1);
    }
  }, [filterLimitStatus]);

  useEffect(() => {
    if (currentPage === 'merchants') {
      setMerchantPage(1);
      fetchMerchantsPaginated(1);
    }
  }, [merchantSearch, merchantSortBy, merchantSortOrder, merchantShowBlocked]);

  useEffect(() => {
    if (currentPage === 'alerts') {
      setReportPage(1);
      fetchReportsPaginated(1);
    }
  }, [reportStatus]);

  // Auto-refresh dashboard
  useEffect(() => {
    if (currentPage === 'dashboard') {
      const interval = setInterval(() => {
        fetchDashboardData();
      }, 30000);
      
      return () => clearInterval(interval);
    }
  }, [currentPage]);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setCurrentUser(JSON.parse(storedUser));
    }
  }, []);

  // Navigation items
  const navItems = [
    { id: 'dashboard', icon: Activity, label: 'Dashboard' },
    { id: 'transactions', icon: CreditCard, label: 'Transactions' },
    { id: 'alerts', icon: AlertCircle, label: 'Security Alerts' },
    { id: 'users', icon: Users, label: 'Users' },
    { id: 'cards', icon: CreditCard, label: 'User Cards' },
    { id: 'merchants', icon: Store, label: 'Merchants' },
    { id: 'limit-requests', icon: Shield, label: 'Limit Requests' },
    { id: 'settings', icon: Settings, label: 'Settings' }
  ];

  const StatCard = ({ icon: Icon, title, value, change, color }) => (
    <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 text-sm font-medium">{title}</p>
          <p className="text-3xl font-bold mt-2" style={{ color }}>{value}</p>
          {change && (
            <p className={`text-sm mt-2 ${change.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
              {change} from last week
            </p>
          )}
        </div>
        <div className="bg-opacity-10 p-4 rounded-full" style={{ backgroundColor: color }}>
          <Icon size={28} style={{ color }} />
        </div>
      </div>
    </div>
  );

  const LoadingSpinner = () => (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  );

  const ErrorMessage = ({ message }) => (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
      <div className="flex items-center">
        <AlertCircle className="text-red-600 mr-2" size={20} />
        <p className="text-red-800">{message}</p>
      </div>
    </div>
  );

  const DashboardView = () => (
    <div className="space-y-6">
      {error && <ErrorMessage message={error} />}
      
      {loading ? <LoadingSpinner /> : (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard
              icon={TrendingUp}
              title="Total Transactions"
              value={stats.totalTransactions?.toLocaleString() || '0'}
              color="#3b82f6"
            />
            <StatCard
              icon={Shield}
              title="Fraud Detected"
              value={stats.fraudDetected || '0'}
              color="#ef4444"
            />
            <StatCard
              icon={DollarSign}
              title="Amount Protected"
              value={`$${(stats.amountProtected / 1000).toFixed(1)}K` || '$0'}
              color="#10b981"
            />
            <StatCard
              icon={Users}
              title="Active Users"
              value={stats.activeUsers || '0'}
              color="#8b5cf6"
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">Transaction Trends</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={fraudTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="legitimate" fill="#10b981" name="Legitimate" />
                  <Bar dataKey="fraud" fill="#ef4444" name="Fraud" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">Transaction Categories</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Recent Transactions</h3>
                <button onClick={() => setCurrentPage('transactions')} className="text-blue-600 text-sm hover:underline">View All</button>
              </div>
              <div className="space-y-3">
                {recentTransactions.slice(0, 5).map((txn) => (
                  <div key={txn.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{txn.customer}</p>
                      <p className="text-xs text-gray-500">{txn.merchant} • {txn.time}</p>
                    </div>
                    <div className="text-right mr-3">
                      <p className="font-semibold">${txn.amount}</p>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        txn.status === 'approved' ? 'bg-green-100 text-green-800' :
                        txn.status === 'declined' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {txn.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Active Fraud Alerts</h3>
                <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                  {fraudAlerts.length} Active
                </span>
              </div>
              <div className="space-y-3">
                {fraudAlerts.slice(0, 5).map((alert) => (
                  <div key={alert.id} className={`p-4 rounded-lg border-l-4 ${
                    alert.level === 'critical' ? 'border-red-500 bg-red-50' :
                    alert.level === 'high' ? 'border-orange-500 bg-orange-50' :
                    'border-yellow-500 bg-yellow-50'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-sm">{alert.reason}</p>
                        <p className="text-xs text-gray-600 mt-1">{alert.transaction}</p>
                        <p className="text-xs text-gray-500 mt-1">{alert.time}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full font-semibold ${
                        alert.level === 'critical' ? 'bg-red-200 text-red-900' :
                        alert.level === 'high' ? 'bg-orange-200 text-orange-900' :
                        'bg-yellow-200 text-yellow-900'
                      }`}>
                        {alert.level?.toUpperCase()}
                      </span>
                    </div>
                    <button onClick={() => setCurrentPage('alerts')} className="mt-3 text-sm text-blue-600 hover:underline">Review Alert →</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  const TransactionsView = () => {
    return (
      <div className="space-y-6">
        {error && <ErrorMessage message={error} />}
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">All Transactions</h2>
            <div className="flex gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Search transactions..."
                  className="pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="relative">
                <button 
                  onClick={() => setShowFilterMenu(!showFilterMenu)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                >
                  <Filter size={16} />
                  Filter
                  {(filterStatus !== 'all' || filterRisk !== 'all') && (
                    <span className="bg-white text-blue-600 text-xs px-2 py-0.5 rounded-full">
                      Active
                    </span>
                  )}
                </button>
                
                {showFilterMenu && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border z-10 p-4">
                    <div className="mb-3">
                      <label className="block text-sm font-medium mb-1">Status</label>
                      <select 
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="all">All Status</option>
                        <option value="approved">Approved</option>
                        <option value="declined">Declined</option>
                        <option value="under_review">Under Review</option>
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="block text-sm font-medium mb-1">Risk Level</label>
                      <select 
                        value={filterRisk}
                        onChange={(e) => setFilterRisk(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="all">All Risks</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          setFilterStatus('all');
                          setFilterRisk('all');
                        }}
                        className="flex-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
                      >
                        Clear
                      </button>
                      <button 
                        onClick={() => setShowFilterMenu(false)}
                        className="flex-1 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <button 
                onClick={handleExportTransactions}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
              >
                <Download size={16} />
                Export
              </button>
            </div>
          </div>

          <div className="mb-4 text-sm text-gray-600">
            Showing {recentTransactions.length} of {transactionTotal} transactions
          </div>

          {loading ? <LoadingSpinner /> : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transaction ID</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Merchant</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Risk</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {recentTransactions.map((txn) => (
                      <tr key={txn.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{txn.id}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">{txn.customer}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">{txn.merchant}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">${txn.amount}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            txn.risk === 'low' ? 'bg-green-100 text-green-800' :
                            txn.risk === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {txn.risk}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            txn.status === 'approved' ? 'bg-green-100 text-green-800' :
                            txn.status === 'declined' ? 'bg-red-100 text-red-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {txn.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(txn.time).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <Pagination
                currentPage={transactionPage}
                totalPages={transactionTotalPages}
                totalItems={transactionTotal}
                onPageChange={(page) => {
                  setTransactionPage(page);
                  fetchTransactionsPaginated(page);
                }}
              />
            </>
          )}
        </div>
      </div>
    );
  };

  const AlertsView = () => {
    const [alertTab, setAlertTab] = useState('fraud'); // 'fraud' or 'reports'
    
    return (
      <div className="space-y-6">
        {error && <ErrorMessage message={error} />}
        
        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-md">
          <div className="border-b">
            <div className="flex">
              <button
                onClick={() => setAlertTab('fraud')}
                className={`px-6 py-3 font-semibold border-b-2 transition ${
                  alertTab === 'fraud'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={20} />
                  Fraud Alerts
                  {fraudAlerts.length > 0 && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded-full text-xs font-semibold">
                      {fraudAlerts.length}
                    </span>
                  )}
                </div>
              </button>
              <button
                onClick={() => setAlertTab('reports')}
                className={`px-6 py-3 font-semibold border-b-2 transition ${
                  alertTab === 'reports'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Flag size={20} />
                  User Reports
                  {reports.filter(r => !r.is_resolved).length > 0 && (
                    <span className="bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full text-xs font-semibold">
                      {reports.filter(r => !r.is_resolved).length}
                    </span>
                  )}
                </div>
              </button>
            </div>
          </div>
          
          <div className="p-6">
            {alertTab === 'fraud' ? (
              // Fraud Alerts Tab
              <>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold">Fraud Alerts</h2>
                  <select
                    value={filterAlertLevel}
                    onChange={(e) => setFilterAlertLevel(e.target.value)}
                    className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Levels</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                
                <div className="mb-4 text-sm text-gray-600">
                  Showing {fraudAlerts.length} of {alertTotal} alerts
                </div>
                
                {loading ? <LoadingSpinner /> : fraudAlerts.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No alerts found</p>
                ) : (
                  <>
                    <div className="space-y-4">
                      {fraudAlerts.map((alert) => (
                        <div key={alert.id} className={`p-6 rounded-lg border-l-4 ${
                          alert.alert_level === 'critical' ? 'border-red-500 bg-red-50' :
                          alert.alert_level === 'high' ? 'border-orange-500 bg-orange-50' :
                          alert.alert_level === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                          'border-blue-500 bg-blue-50'
                        }`}>
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <h3 className="font-bold text-lg">{alert.transaction_id}</h3>
                                <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                                  alert.alert_level === 'critical' ? 'bg-red-200 text-red-900' :
                                  alert.alert_level === 'high' ? 'bg-orange-200 text-orange-900' :
                                  alert.alert_level === 'medium' ? 'bg-yellow-200 text-yellow-900' :
                                  'bg-blue-200 text-blue-900'
                                }`}>
                                  {alert.alert_level?.toUpperCase()}
                                </span>
                              </div>
                              
                              <div className="mb-3">
                                <p className="text-sm font-semibold text-gray-700 mb-2">Risk Factors:</p>
                                <ul className="list-disc list-inside space-y-1 text-gray-700">
                                  {alert.reason.split(';').map((reason, index) => (
                                    <li key={index} className="text-sm">{reason.trim()}</li>
                                  ))}
                                </ul>
                              </div>
                              
                              <div className="bg-white rounded-lg p-4 mb-3 border">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <p className="text-xs text-gray-500 mb-1">Card Number</p>
                                    <p className="font-semibold">{alert.card_number}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500 mb-1">Card Type</p>
                                    <p className="font-semibold">{alert.card_type}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500 mb-1">Cardholder Name</p>
                                    <p className="font-semibold">{alert.cardholder_name}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-gray-500 mb-1">Amount</p>
                                    <p className="font-semibold text-red-600">${alert.amount}</p>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="text-sm text-gray-600 space-y-1">
                                <p>Customer: {alert.customer}</p>
                                <p>Merchant: {alert.merchant}</p>
                                <p>Time: {new Date(alert.alert_time).toLocaleString()}</p>
                              </div>
                            </div>
                            {!alert.is_resolved && (
                              <button
                                onClick={() => resolveAlert(alert.id)}
                                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                              >
                                <CheckCircle size={16} />
                                Resolve
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    <Pagination
                      currentPage={alertPage}
                      totalPages={alertTotalPages}
                      totalItems={alertTotal}
                      onPageChange={(page) => {
                        setAlertPage(page);
                        fetchAlertsPaginated(page);
                      }}
                    />
                  </>
                )}
              </>
            ) : (
              // User Reports Tab
              <>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold">User Reports</h2>
                  <select
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    className="px-4 py-2 border rounded-lg"
                  >
                    <option value="all">All Reports</option>
                    <option value="pending">Pending</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                <div className="bg-white rounded-lg border overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left p-4 font-semibold">Transaction</th>
                        <th className="text-left p-4 font-semibold">Reporter</th>
                        <th className="text-left p-4 font-semibold">Reason</th>
                        <th className="text-left p-4 font-semibold">Reported At</th>
                        <th className="text-left p-4 font-semibold">Status</th>
                        <th className="text-left p-4 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="text-center py-12 text-gray-500">
                            No reports found
                          </td>
                        </tr>
                      ) : (
                        reports.map((report) => (
                          <tr key={report.id} className="border-b hover:bg-gray-50">
                            <td className="p-4">
                              <div className="text-sm">
                                <div className="font-semibold">{report.transaction.transaction_id}</div>
                                <div className="text-gray-600">
                                  ${report.transaction.amount.toFixed(2)} at {report.transaction.merchant_name}
                                </div>
                                <div className="text-gray-500 text-xs">
                                  Risk: {(report.transaction.fraud_probability * 100).toFixed(1)}%
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="text-sm">
                                <div className="font-semibold">{report.reporter.name}</div>
                                <div className="text-gray-600">{report.reporter.email}</div>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="text-sm text-gray-700 max-w-xs">
                                {report.reason || <span className="text-gray-400 italic">No reason provided</span>}
                              </div>
                            </td>
                            <td className="p-4 text-sm text-gray-600">
                              {new Date(report.reported_at).toLocaleString()}
                            </td>
                            <td className="p-4">
                              {report.is_resolved ? (
                                <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                                  Resolved
                                </span>
                              ) : (
                                <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold">
                                  Pending
                                </span>
                              )}
                            </td>
                            <td className="p-4">
                              {!report.is_resolved && (
                                <button
                                  onClick={() => handleResolveReport(report.id)}
                                  className="px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1"
                                >
                                  <CheckCircle size={14} />
                                  Resolve
                                </button>
                              )}
                              {report.is_resolved && report.admin_notes && (
                                <div className="text-xs text-gray-600">
                                  Notes: {report.admin_notes}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  
                  {reports.length > 0 && (
                    <Pagination
                      currentPage={reportPage}
                      totalPages={reportTotalPages}
                      onPageChange={setReportPage}
                      totalItems={reportTotal}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const UsersView = () => {
  const searchTimeoutRef = React.useRef(null);

  const handleToggleUserStatus = async (userId, currentStatus) => {
    const action = currentStatus ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} this user?`)) return;
    
    try {
      const response = await fetch(`http://localhost:5000/api/admin/users/${userId}/toggle-status`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        alert(`User ${action}d successfully!`);
        fetchUsersPaginated(userPage, userSearch);
      } else {
        const errorData = await response.json();
        alert(errorData.error || `Failed to ${action} user`);
      }
    } catch (err) {
      alert(`Failed to ${action} user`);
    }
  };

  // Debounced search handler
  const handleUserSearchChange = (e) => {
    const value = e.target.value;
    setUserSearch(value);
    
    // Clear any existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Set new timeout for search
    searchTimeoutRef.current = setTimeout(() => {
      setUserPage(1);
      fetchUsersPaginated(1, value);
    }, 500); // Wait 500ms after user stops typing
  };

  return (
    <div className="space-y-6">
      {error && <ErrorMessage message={error} />}
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">User Management</h2>
          
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search users..."
              className="pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={userSearch}
              onChange={handleUserSearchChange}
            />
          </div>
        </div>

        <div className="mb-4 text-sm text-gray-600">
          Showing {allUsers.length} of {userTotal} users
        </div>

        {loading ? <LoadingSpinner /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Username</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cards</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Joined</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {allUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm">{user.id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{user.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{user.username}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">{user.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">{user.card_count || 0}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          user.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {user.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.joined}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleToggleUserStatus(user.id, user.status === 'active')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                            user.status === 'active'
                              ? 'bg-red-500 hover:bg-red-600 text-white'
                              : 'bg-green-500 hover:bg-green-600 text-white'
                          }`}
                        >
                          {user.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <Pagination
              currentPage={userPage}
              totalPages={userTotalPages}
              totalItems={userTotal}
              onPageChange={(page) => {
                setUserPage(page);
                fetchUsersPaginated(page, userSearch);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};

  const CardsView = () => (
  <div className="space-y-6">
    {error && <ErrorMessage message={error} />}
    
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold mb-6">User Credit Cards</h2>
      
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select User to View Cards
        </label>
        <select
          value={selectedUserId}
          onChange={(e) => {
            setSelectedUserId(e.target.value);
            if (e.target.value) {
              fetchUserCards(parseInt(e.target.value));
            } else {
              setUserCards([]);
              setSelectedUser(null);
            }
          }}
          className="w-full max-w-md px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">-- Select a user --</option>
          {allUsers.map(user => (
            <option key={user.id} value={user.id}>
              {user.name} ({user.email}) - {user.card_count || 0} card(s)
            </option>
          ))}
        </select>
      </div>
      
      {selectedUser && (
        <div className="mb-4 p-4 bg-blue-50 rounded-lg">
          <h3 className="font-semibold text-lg">{selectedUser.name}</h3>
          <p className="text-sm text-gray-600">{selectedUser.email}</p>
        </div>
      )}
      
      {loading ? <LoadingSpinner /> : userCards.length === 0 && selectedUserId ? (
        <p className="text-center text-gray-500 py-8">No cards found for this user</p>
      ) : userCards.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {userCards.map((card) => (
            <div key={card.id} className="border rounded-lg p-4 hover:shadow-lg transition">
              <div className="flex justify-between items-start mb-3">
                <div className="flex gap-2 flex-wrap">
                  {card.is_primary && (
                    <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full font-semibold">
                      Primary
                    </span>
                  )}
                  {card.is_frozen && (
                    <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full font-semibold">
                      Frozen
                    </span>
                  )}
                </div>
                <CreditCard size={20} className="text-gray-400" />
              </div>
              
              <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg p-4 text-white mb-3">
                <p className="text-xs opacity-80 mb-2">{card.card_brand || card.card_type}</p>
                <p className="text-lg tracking-wider font-mono mb-2">{card.card_number}</p>
                {/* ADD CARDHOLDER NAME */}
                <p className="text-sm font-semibold mb-3">{card.cardholder_name}</p>
                <div className="flex justify-between text-xs">
                  <div>
                    <p className="opacity-80">Expires</p>
                    <p className="font-semibold">
                      {String(card.expiry_month).padStart(2, '0')}/{card.expiry_year}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="opacity-80">Limit</p>
                    <p className="font-semibold">${card.daily_limit}</p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2 text-sm mb-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Daily Spent</span>
                  <span className="font-semibold text-red-600">${card.daily_spent?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Remaining</span>
                  <span className="font-semibold text-green-600">${card.daily_remaining?.toFixed(2) || '0.00'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Transactions</span>
                  <span className="font-semibold">{card.total_transactions || 0}</span>
                </div>
              </div>
              
              <button
                onClick={() => adminFreezeCard(card.id, card.is_frozen)}
                className={`w-full py-2 rounded-lg font-semibold flex items-center justify-center gap-2 ${
                  card.is_frozen 
                    ? 'bg-green-500 hover:bg-green-600 text-white' 
                    : 'bg-red-500 hover:bg-red-600 text-white'
                }`}
              >
                {card.is_frozen ? <Unlock size={16} /> : <Lock size={16} />}
                {card.is_frozen ? 'Unfreeze Card' : 'Freeze Card'}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-center text-gray-500 py-8">
          Please select a user to view their cards
        </p>
      )}
    </div>
  </div>
);

  const LimitRequestsView = () => (
    <div className="space-y-6">
      {error && <ErrorMessage message={error} />}
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Limit Change Requests</h2>
          
          <select
            value={filterLimitStatus}
            onChange={(e) => setFilterLimitStatus(e.target.value)}
            className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Requests</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        
        <div className="mb-4 text-sm text-gray-600">
          Showing {limitRequests.length} of {limitRequestTotal} requests
        </div>
        
        {loading ? <LoadingSpinner /> : limitRequests.length === 0 ? (
          <p className="text-center text-gray-500 py-8">No limit change requests</p>
        ) : (
          <>
            <div className="space-y-4">
              {limitRequests.map((request) => (
                <div key={request.id} className={`p-6 border rounded-lg ${
                  request.status === 'pending' ? 'bg-yellow-50 border-yellow-200' :
                  request.status === 'approved' ? 'bg-green-50 border-green-200' :
                  'bg-red-50 border-red-200'
                }`}>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-bold">Request #{request.id}</h3>
                        <span className={`text-xs px-2 py-1 rounded-full font-semibold ${
                          request.status === 'pending' ? 'bg-yellow-200 text-yellow-900' :
                          request.status === 'approved' ? 'bg-green-200 text-green-900' :
                          'bg-red-200 text-red-900'
                        }`}>
                          {request.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="font-semibold text-lg mb-1">{request.user_name}</p>
                      <p className="text-sm text-gray-600">Card: {request.card_number}</p>
                      {request.reason && (
                        <p className="text-sm text-gray-600 mt-2 italic">Reason: {request.reason}</p>
                      )}
                      <div className="mt-3 grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-gray-500">Current Limit</p>
                          <p className="font-bold text-lg">${request.current_limit}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Requested Limit</p>
                          <p className="font-bold text-lg text-blue-600">${request.requested_limit}</p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">Requested: {new Date(request.requested_at).toLocaleString()}</p>
                      {request.reviewed_at && (
                        <p className="text-xs text-gray-500">Reviewed: {new Date(request.reviewed_at).toLocaleString()}</p>
                      )}
                    </div>
                    {request.status === 'pending' && (
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleApproveLimitRequest(request.id)}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                        >
                          <CheckCircle size={16} />
                          Approve
                        </button>
                        <button 
                          onClick={() => handleRejectLimitRequest(request.id)}
                          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2"
                        >
                          <XCircle size={16} />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            <Pagination
              currentPage={limitRequestPage}
              totalPages={limitRequestTotalPages}
              totalItems={limitRequestTotal}
              onPageChange={(page) => {
                setLimitRequestPage(page);
                fetchLimitRequestsPaginated(page);
              }}
            />
          </>
        )}
      </div>
    </div>
  );

  const MerchantsView = () => {
    const getRiskBadge = (fraudPercentage) => {
      if (fraudPercentage >= 50) return { color: 'bg-red-100 text-red-800', label: 'Critical' };
      if (fraudPercentage >= 30) return { color: 'bg-orange-100 text-orange-800', label: 'High' };
      if (fraudPercentage >= 15) return { color: 'bg-yellow-100 text-yellow-800', label: 'Medium' };
      if (fraudPercentage >= 5) return { color: 'bg-blue-100 text-blue-800', label: 'Low' };
      return { color: 'bg-green-100 text-green-800', label: 'Minimal' };
    };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">Total Merchants</p>
              <p className="text-3xl font-bold mt-2 text-blue-600">{merchantTotal}</p>
            </div>
            <Store className="text-blue-600" size={40} />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">Blocked Merchants</p>
              <p className="text-3xl font-bold mt-2 text-red-600">
                {merchants.filter(m => m.is_blocked).length}
              </p>
            </div>
            <Ban className="text-red-600" size={40} />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">High Risk (&gt;30%)</p>
              <p className="text-3xl font-bold mt-2 text-orange-600">
                {merchants.filter(m => m.fraud_percentage > 30).length}
              </p>
            </div>
            <AlertCircle className="text-orange-600" size={40} />
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm font-medium">Avg Fraud Rate</p>
              <p className="text-3xl font-bold mt-2 text-gray-700">
                {merchants.length > 0 
                  ? (merchants.reduce((sum, m) => sum + m.fraud_percentage, 0) / merchants.length).toFixed(1)
                  : 0}%
              </p>
            </div>
            <TrendingUp className="text-gray-700" size={40} />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search Merchant</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                value={merchantSearch}
                onChange={(e) => setMerchantSearch(e.target.value)}
                placeholder="Search by name..."
                className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Sort By</label>
            <select
              value={merchantSortBy}
              onChange={(e) => setMerchantSortBy(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="fraud_percentage">Fraud Percentage</option>
              <option value="total_transactions">Total Transactions</option>
              <option value="merchant_name">Merchant Name</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Order</label>
            <select
              value={merchantSortOrder}
              onChange={(e) => setMerchantSortOrder(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Show</label>
            <select
              value={merchantShowBlocked}
              onChange={(e) => setMerchantShowBlocked(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Merchants</option>
              <option value="active">Active Only</option>
              <option value="blocked">Blocked Only</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Merchant Name
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Total Transactions
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Fraudulent
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Fraud Rate
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Risk Level
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Total Amount
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      <span className="ml-3 text-gray-600">Loading merchants...</span>
                    </div>
                  </td>
                </tr>
              ) : merchants.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                    No merchants found
                  </td>
                </tr>
              ) : (
                merchants.map((merchant) => {
                  const riskBadge = getRiskBadge(merchant.fraud_percentage);
                  return (
                    <tr key={merchant.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <Store className="text-gray-400 mr-2" size={16} />
                          <span className="font-medium text-gray-900">{merchant.merchant_name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {merchant.total_transactions.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-red-600 font-semibold">
                        {merchant.fraudulent_transactions.toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-32 bg-gray-200 rounded-full h-2 mr-2">
                            <div
                              className={`h-2 rounded-full ${
                                merchant.fraud_percentage >= 50 ? 'bg-red-600' :
                                merchant.fraud_percentage >= 30 ? 'bg-orange-500' :
                                merchant.fraud_percentage >= 15 ? 'bg-yellow-500' :
                                merchant.fraud_percentage >= 5 ? 'bg-blue-500' :
                                'bg-green-500'
                              }`}
                              style={{ width: `${Math.min(merchant.fraud_percentage, 100)}%` }}
                            ></div>
                          </div>
                          <span className="font-semibold">{merchant.fraud_percentage.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${riskBadge.color}`}>
                          {riskBadge.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        ${merchant.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-6 py-4">
                        {merchant.is_blocked ? (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                            <Ban size={12} />
                            Blocked
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800 flex items-center gap-1 w-fit">
                            <CheckCircle size={12} />
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {merchant.is_blocked ? (
                          <button
                            onClick={() => handleUnblockMerchant(merchant.id, merchant.merchant_name)}
                            className="px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1"
                          >
                            <Unlock size={14} />
                            Unblock
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBlockMerchant(merchant.id, merchant.merchant_name)}
                            className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center gap-1"
                          >
                            <Lock size={14} />
                            Block
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={merchantPage}
          totalPages={merchantTotalPages}
          onPageChange={setMerchantPage}
          totalItems={merchantTotal}
        />
      </div>
    </div>
  );
};

  const SettingsView = () => {
    const [localSettings, setLocalSettings] = useState({
      fraud_threshold: 0.7,
      auto_block_threshold: 0.9
    });
    const [hasLoadedSettings, setHasLoadedSettings] = useState(false);

  useEffect(() => {
    // Only load settings once when entering the settings page
    if (currentPage === 'settings' && !hasLoadedSettings) {
      loadSettings();
    }
  }, [currentPage, hasLoadedSettings]);

  const loadSettings = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/admin/settings', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setLocalSettings({
          fraud_threshold: data.fraud_threshold || 0.7,
          auto_block_threshold: data.auto_block_threshold || 0.9
        });
        setHasLoadedSettings(true);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  const handleSaveSettings = async () => {
    setSettingsError('');
    
    if (localSettings.fraud_threshold >= localSettings.auto_block_threshold) {
      setSettingsError('Fraud threshold must be less than auto-block threshold');
      return;
    }
    
    if (localSettings.fraud_threshold < 0 || localSettings.fraud_threshold > 1) {
      setSettingsError('Fraud threshold must be between 0 and 1');
      return;
    }
    
    if (localSettings.auto_block_threshold < 0 || localSettings.auto_block_threshold > 1) {
      setSettingsError('Auto-block threshold must be between 0 and 1');
      return;
    }
    
    setLoadingSettings(true);
    
    try {
      const response = await fetch('http://localhost:5000/api/admin/settings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(localSettings)
      });
      
      if (response.ok) {
        alert('Settings saved successfully!');
        setHasLoadedSettings(false); // Allow reload on next visit
        loadSettings();
      } else {
        const errorData = await response.json();
        setSettingsError(errorData.error || 'Failed to save settings');
      }
    } catch (err) {
      setSettingsError('Failed to save settings');
    } finally {
      setLoadingSettings(false);
    }
  };

  const handleThresholdChange = (field, value) => {
    const numValue = parseFloat(value);
    if (!isNaN(numValue)) {
      setLocalSettings(prev => ({
        ...prev,
        [field]: numValue
      }));
    }
  };

  return (
    <div className="space-y-6">
      {/* ADD THIS STYLE TAG FOR SLIDER */}
      <style>{`
        input[type="range"] {
          -webkit-appearance: none;
          appearance: none;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        input[type="range"]::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        input[type="range"]::-webkit-slider-runnable-track {
          height: 8px;
          border-radius: 4px;
        }
        input[type="range"]::-moz-range-track {
          height: 8px;
          border-radius: 4px;
        }
      `}</style>
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-6">System Settings</h2>
        
        {settingsError && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">{settingsError}</p>
          </div>
        )}
        
        <div className="space-y-6">
          <div>
            <h3 className="font-semibold mb-4 text-lg">Fraud Detection Thresholds</h3>
            <p className="text-sm text-gray-600 mb-6">
              Adjust the thresholds for fraud detection and automatic blocking. Changes affect all future transactions immediately.
            </p>
            
            <div className="space-y-6">
              <div className="border rounded-lg p-6 bg-gray-50">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <label className="block font-medium text-gray-900 mb-2">
                      Fraud Detection Threshold
                    </label>
                    <p className="text-sm text-gray-600 mb-4">
                      Transactions with fraud probability above this threshold will be flagged for review.
                    </p>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.fraud_threshold}
                        onChange={(e) => handleThresholdChange('fraud_threshold', e.target.value)}
                        className="flex-1 h-2 bg-blue-200 rounded-lg cursor-pointer"
                      />
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.fraud_threshold}
                        onChange={(e) => handleThresholdChange('fraud_threshold', e.target.value)}
                        className="w-24 px-3 py-2 border rounded-lg text-center font-semibold"
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-gray-500">
                      <span>0% (No flagging)</span>
                      <span className="font-semibold">{(localSettings.fraud_threshold * 100).toFixed(0)}%</span>
                      <span>100% (Flag all)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border rounded-lg p-6 bg-gray-50">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <label className="block font-medium text-gray-900 mb-2">
                      Auto-Block Threshold
                    </label>
                    <p className="text-sm text-gray-600 mb-4">
                      Transactions with fraud probability above this threshold will be automatically declined.
                    </p>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.auto_block_threshold}
                        onChange={(e) => handleThresholdChange('auto_block_threshold', e.target.value)}
                        className="flex-1 h-2 bg-red-200 rounded-lg cursor-pointer"
                      />
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.05"
                        value={localSettings.auto_block_threshold}
                        onChange={(e) => handleThresholdChange('auto_block_threshold', e.target.value)}
                        className="w-24 px-3 py-2 border rounded-lg text-center font-semibold"
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-gray-500">
                      <span>0% (No blocking)</span>
                      <span className="font-semibold">{(localSettings.auto_block_threshold * 100).toFixed(0)}%</span>
                      <span>100% (Block all)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t pt-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-blue-800">
                <strong>Current Configuration:</strong><br/>
                • Transactions between {(localSettings.fraud_threshold * 100).toFixed(0)}% and {(localSettings.auto_block_threshold * 100).toFixed(0)}% will be marked for review<br/>
                • Transactions above {(localSettings.auto_block_threshold * 100).toFixed(0)}% will be automatically declined<br/>
                • Transactions below {(localSettings.fraud_threshold * 100).toFixed(0)}% will be approved
              </p>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={loadingSettings}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loadingSettings ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle size={18} />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <DashboardView />;
      case 'transactions': return <TransactionsView />;
      case 'alerts': return <AlertsView />;
      case 'users': return <UsersView />;
      case 'cards': return <CardsView />;
      case 'merchants': return <MerchantsView />;
      case 'limit-requests': return <LimitRequestsView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (onLogout) onLogout();
    else window.location.href = '/login';
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-gradient-to-b from-blue-600 to-blue-800 text-white transition-all duration-300 flex flex-col`}>
        <div className="p-6 flex items-center justify-between border-b border-blue-500">
          {sidebarOpen && <h1 className="text-xl font-bold">Admin Panel</h1>}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-blue-700 rounded">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const pendingCount = item.id === 'limit-requests' ? limitRequests.filter(r => r.status === 'pending').length : 0;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentPage(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  currentPage === item.id
                    ? 'bg-blue-700 shadow-lg'
                    : 'hover:bg-blue-700'
                }`}
              >
                <Icon size={20} />
                {sidebarOpen && <span className="font-medium">{item.label}</span>}
                {pendingCount > 0 && sidebarOpen && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-blue-500">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-400 rounded-full flex items-center justify-center font-bold">
              {currentUser?.first_name?.[0]?.toUpperCase() || 'A'}
            </div>
            {sidebarOpen && currentUser && (
              <div>
                <p className="font-semibold">
                  {currentUser.first_name || 'Admin'} {currentUser.last_name || ''}
                </p>
                <p className="text-xs text-blue-200">{currentUser.email || 'N/A'}</p>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <LogOut size={20} />
            {sidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">
                {navItems.find(item => item.id === currentPage)?.label || 'Dashboard'}
              </h2>
              <p className="text-gray-600 text-sm mt-1">
                {new Date().toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
            </div>
            <div className="flex items-center gap-4">
              {currentPage === 'limit-requests' && limitRequests.filter(r => r.status === 'pending').length > 0 && (
                <div className="bg-red-100 text-red-800 px-4 py-2 rounded-lg font-semibold text-sm">
                  {limitRequests.filter(r => r.status === 'pending').length} Pending Request{limitRequests.filter(r => r.status === 'pending').length !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {renderPage()}
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;