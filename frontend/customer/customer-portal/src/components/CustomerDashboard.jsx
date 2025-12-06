import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { CreditCard, ShoppingBag, AlertTriangle, DollarSign, TrendingUp, Plus, Eye, Lock, Bell, User, LogOut, Menu, X, Shield, Download, Filter, Loader, Edit2, Save, XCircle, ChevronLeft, ChevronRight, CheckCircle, Printer, Flag } from 'lucide-react';
import AddCardModal from './AddCardModal';

const CustomerDashboard = ({ user, onLogout }) => {
  const [currentPage, setCurrentPage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [cards, setCards] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [categorySpending, setCategorySpending] = useState([]);
  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);
  const [editingLimit, setEditingLimit] = useState(false);
  const [newLimit, setNewLimit] = useState('');
  
  // Pagination states
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionTotal, setTransactionTotal] = useState(0);
  const [transactionTotalPages, setTransactionTotalPages] = useState(1);
  const PER_PAGE = 20;
  
  const [newCardData, setNewCardData] = useState({
    cardNumber: '', cardholderName: '', expiryMonth: '', expiryYear: '', cardType: 'Visa', cardBrand: '', cvv: ''
  });
  const [addCardLoading, setAddCardLoading] = useState(false);
  const [addCardError, setAddCardError] = useState('');
  
  // Make Transaction Page State
  const [txnStep, setTxnStep] = useState(1);
  const [loadingTxn, setLoadingTxn] = useState(false);
  const [txnResult, setTxnResult] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(30);
  const [transactionData, setTransactionData] = useState({
    cardId: '', amount: '', merchant: '', category: 'shopping_net', merchantCity: '', merchantState: ''
  });

  // Filter states
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  // All transactions (unfiltered)
  const [allTransactions, setAllTransactions] = useState([]);

  const userName = user?.first_name || user?.name || 'Guest';
  const userEmail = user?.email || 'guest@example.com';
  const userInitial = userName.charAt(0).toUpperCase();
  const token = localStorage.getItem('token');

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

  // Auto-dismiss timer for transaction result
  useEffect(() => {
    // Removed auto-close timer - user must manually close the result window
  }, [txnResult, loadingTxn]);

  useEffect(() => {
    fetchUserCards();
    fetchUserTransactionsPaginated(1);
  }, []);

  // Auto-refresh cards every 5 seconds ONLY on overview and cards pages (NOT on make-transaction)
  useEffect(() => {
    if (currentPage === 'overview' || currentPage === 'cards') {
      const interval = setInterval(() => {
        fetchUserCards();
      }, 5000);
      
      return () => clearInterval(interval);
    }
  }, [currentPage]);

  const fetchUserCards = async () => {
    try {
      setRefreshing(true);
      const response = await fetch('http://localhost:5000/api/customer/cards', {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        setCards(data.cards || []);
        console.log('[DEBUG] Cards refreshed:', data.cards?.length || 0);
      }
    } catch (error) {
      console.error('Error fetching cards:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchUserTransactionsPaginated = async (page = 1) => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:5000/api/customer/transactions?limit=500`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        const txns = data.transactions || [];
        
        // Store all transactions for alerts and category calculations
        setAllTransactions(txns);
        
        // Apply filters
        let filteredTxns = [...txns];
        if (filterStatus !== 'all') {
          filteredTxns = filteredTxns.filter(t => t.status === filterStatus);
        }
        if (filterCategory !== 'all') {
          filteredTxns = filteredTxns.filter(t => t.category === filterCategory);
        }
        
        // Calculate pagination
        const total = filteredTxns.length;
        const totalPages = Math.ceil(total / PER_PAGE);
        const startIndex = (page - 1) * PER_PAGE;
        const endIndex = startIndex + PER_PAGE;
        const paginatedTxns = filteredTxns.slice(startIndex, endIndex);
        
        setTransactions(paginatedTxns);
        setTransactionTotal(total);
        setTransactionTotalPages(totalPages);
        setTransactionPage(page);
        
        calculateAlerts(txns);
        calculateCategorySpending(txns);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  // Refetch when filters change
  useEffect(() => {
    if (currentPage === 'transactions') {
      setTransactionPage(1);
      fetchUserTransactionsPaginated(1);
    }
  }, [filterStatus, filterCategory]);

  const calculateDailySpending = (cardId) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayTransactions = allTransactions.filter(t => {
      const txDate = new Date(t.timestamp);
      txDate.setHours(0, 0, 0, 0);
      return t.card_id === cardId && t.status === 'approved' && txDate.getTime() === today.getTime();
    });
    
    const totalSpent = todayTransactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    
    console.log(`[DEBUG] Card ${cardId} daily spending:`, {
      date: today.toDateString(),
      transactionCount: todayTransactions.length,
      totalSpent: totalSpent,
      transactions: todayTransactions.map(t => ({ id: t.id, amount: t.amount, merchant: t.merchant_name }))
    });
    
    return totalSpent;
  };

  const toggleFreezeCard = async (cardId, currentStatus) => {
    try {
      const response = await fetch(`http://localhost:5000/api/customer/cards/${cardId}/freeze`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_frozen: !currentStatus })
      });
      if (response.ok) {
        await fetchUserCards();
        window.alert(currentStatus ? 'Card unfrozen successfully!' : 'Card frozen successfully!');
      } else {
        window.alert('Failed to update card status');
      }
    } catch (error) {
      console.error('Error toggling freeze:', error);
      window.alert('Failed to update card status');
    }
  };

  const updateDailyLimit = async (cardId) => {
    try {
      const response = await fetch(`http://localhost:5000/api/customer/cards/${cardId}/limit`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ daily_limit: parseFloat(newLimit), reason: 'User requested limit change' })
      });
      if (response.ok) {
        await fetchUserCards();
        setEditingLimit(false);
        setNewLimit('');
        window.alert('Limit change request submitted! Awaiting admin approval.');
      } else {
        const errorData = await response.json();
        window.alert(errorData.error || 'Failed to submit limit change request');
      }
    } catch (error) {
      console.error('Error updating limit:', error);
      window.alert('Failed to submit limit change request');
    }
  };

  const printReceipt = () => {
    const printWindow = window.open('', '_blank');
    const receiptContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Transaction Receipt</title>
        <style>
          body {
            font-family: 'Courier New', monospace;
            max-width: 400px;
            margin: 20px auto;
            padding: 20px;
            background: white;
          }
          .receipt {
            border: 2px solid #000;
            padding: 20px;
          }
          .header {
            text-align: center;
            border-bottom: 2px dashed #000;
            padding-bottom: 15px;
            margin-bottom: 15px;
          }
          .company {
            font-size: 20px;
            font-weight: bold;
            margin-bottom: 5px;
          }
          .row {
            display: flex;
            justify-content: space-between;
            margin: 8px 0;
            font-size: 14px;
          }
          .row.large {
            font-size: 18px;
            font-weight: bold;
            margin: 15px 0;
          }
          .label {
            font-weight: bold;
          }
          .divider {
            border-bottom: 1px dashed #000;
            margin: 15px 0;
          }
          .status {
            text-align: center;
            padding: 10px;
            margin: 15px 0;
            font-weight: bold;
            font-size: 16px;
          }
          .status.approved {
            background: #d4edda;
            color: #155724;
            border: 2px solid #155724;
          }
          .status.declined {
            background: #f8d7da;
            color: #721c24;
            border: 2px solid #721c24;
          }
          .status.under_review {
            background: #fff3cd;
            color: #856404;
            border: 2px solid #856404;
          }
          .risk-section {
            background: #f8f9fa;
            padding: 10px;
            margin: 10px 0;
            border: 1px solid #dee2e6;
          }
          .footer {
            text-align: center;
            margin-top: 20px;
            padding-top: 15px;
            border-top: 2px dashed #000;
            font-size: 12px;
          }
          .risk-factors {
            margin-top: 10px;
            font-size: 12px;
          }
          .risk-factors ul {
            margin: 5px 0;
            padding-left: 20px;
          }
          @media print {
            body {
              margin: 0;
              padding: 0;
            }
            .no-print {
              display: none;
            }
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            <div class="company">FRAUD DETECTION SYSTEM</div>
            <div>Transaction Receipt</div>
          </div>
          
          <div class="row">
            <span class="label">Transaction ID:</span>
            <span>${txnResult.transactionId}</span>
          </div>
          
          <div class="row">
            <span class="label">Date:</span>
            <span>${new Date().toLocaleString()}</span>
          </div>
          
          <div class="divider"></div>
          
          <div class="row">
            <span class="label">Merchant:</span>
            <span>${txnResult.merchant}</span>
          </div>
          
          <div class="row">
            <span class="label">Category:</span>
            <span>${txnResult.category}</span>
          </div>
          
          <div class="row large">
            <span class="label">Amount:</span>
            <span>$${parseFloat(txnResult.amount).toFixed(2)}</span>
          </div>
          
          <div class="divider"></div>
          
          <div class="status ${txnResult.status}">
            ${txnResult.status === 'approved' ? '✓ TRANSACTION APPROVED' : 
              txnResult.status === 'declined' ? '✗ TRANSACTION DECLINED' : 
              '⚠ TRANSACTION UNDER REVIEW'}
          </div>
          
          <div class="risk-section">
            <div class="row">
              <span class="label">Fraud Risk Level:</span>
              <span>${(txnResult.probability * 100).toFixed(1)}%</span>
            </div>
            <div class="row">
              <span class="label">Risk Category:</span>
              <span>${txnResult.probability > 0.7 ? 'HIGH RISK' : 
                     txnResult.probability > 0.4 ? 'MEDIUM RISK' : 
                     'LOW RISK'}</span>
            </div>
            ${txnResult.risk_factors && txnResult.risk_factors.length > 0 ? `
              <div class="risk-factors">
                <div class="label">Risk Factors:</div>
                <ul>
                  ${txnResult.risk_factors.map(factor => `<li>${factor}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
          
          ${txnResult.daily_limit_remaining !== undefined ? `
            <div class="row">
              <span class="label">Daily Limit Remaining:</span>
              <span>$${txnResult.daily_limit_remaining.toFixed(2)}</span>
            </div>
          ` : ''}
          
          <div class="footer">
            <div>Thank you for using our service</div>
          </div>
        </div>
        
        <div class="no-print" style="text-align: center; margin-top: 20px;">
          <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; cursor: pointer; background: #007bff; color: white; border: none; border-radius: 5px;">
            Print Receipt
          </button>
          <button onclick="window.close()" style="padding: 10px 20px; font-size: 16px; cursor: pointer; margin-left: 10px; background: #6c757d; color: white; border: none; border-radius: 5px;">
            Close
          </button>
        </div>
      </body>
      </html>
    `;
    
    printWindow.document.write(receiptContent);
    printWindow.document.close();
  };

  const reportTransaction = async (transactionId, transactionDetails) => {
    const reason = window.prompt(
      `Report Transaction\n\nTransaction: ${transactionDetails.merchant} - $${transactionDetails.amount}\n\nPlease provide a reason for reporting this transaction:`,
      ''
    );
    
    if (reason === null) return; // User cancelled
    
    if (!reason.trim()) {
      window.alert('Please provide a reason for reporting this transaction.');
      return;
    }
    
    try {
      const response = await fetch(`http://localhost:5000/api/customer/transactions/${transactionId}/report`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: reason.trim() })
      });
      
      if (response.ok) {
        window.alert('Transaction reported successfully. An admin will review it shortly.');
        // Refresh transactions to show updated status
        await fetchUserTransactionsPaginated(transactionPage);
      } else {
        const data = await response.json();
        window.alert(data.error || 'Failed to report transaction');
      }
    } catch (error) {
      console.error('Error reporting transaction:', error);
      window.alert('Failed to report transaction');
    }
  };

  const calculateAlerts = (txns) => {
    const newAlerts = [];
    const highRiskTxns = txns.filter(t => t.is_fraud_predicted && t.fraud_probability > 0.7);
    highRiskTxns.forEach(txn => {
      newAlerts.push({
        id: txn.id, 
        type: txn.fraud_probability > 0.9 ? 'critical' : 'warning',
        message: `High fraud risk detected: $${txn.amount} at ${txn.merchant_name}`,
        probability: txn.fraud_probability, 
        date: new Date(txn.timestamp).toLocaleDateString(),
        transaction_id: txn.transaction_id,
        transaction_db_id: txn.id,
        status: 'active',
        timestamp: txn.timestamp
      });
    });
    
    const declinedTxns = txns.filter(t => t.status === 'declined');
    declinedTxns.forEach(txn => {
      if (!newAlerts.find(a => a.transaction_id === txn.transaction_id)) {
        newAlerts.push({
          id: `declined-${txn.id}`, 
          type: 'warning',
          message: `Transaction declined: $${txn.amount} at ${txn.merchant_name}`,
          date: new Date(txn.timestamp).toLocaleDateString(), 
          transaction_id: txn.transaction_id,
          transaction_db_id: txn.id,
          status: 'active',
          timestamp: txn.timestamp
        });
      }
    });
    
    const sortedTxns = [...txns].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    for (let i = 0; i < sortedTxns.length - 1; i++) {
      const current = sortedTxns[i];
      const next = sortedTxns[i + 1];
      const timeDiff = (new Date(current.timestamp) - new Date(next.timestamp)) / 1000;
      if (timeDiff < 300) {
        newAlerts.push({
          id: `velocity-${current.id}`, 
          type: 'warning',
          message: `Multiple transactions detected within ${Math.round(timeDiff / 60)} minutes`,
          date: new Date(current.timestamp).toLocaleDateString(), 
          transaction_id: current.transaction_id,
          transaction_db_id: current.id,
          status: 'active',
          timestamp: current.timestamp
        });
        break;
      }
    }
    setAlerts(newAlerts.slice(0, 10));
  };

  const dismissAlert = (alertId) => {
    setAlerts(prevAlerts => prevAlerts.filter(alert => alert.id !== alertId));
  };

  const acknowledgeAlert = async (alertId) => {
    const alertItem = alerts.find(a => a.id === alertId);
    if (!alertItem) {
      console.error('Alert not found:', alertId);
      return;
    }
    
    console.log('[DEBUG] Acknowledging alert:', alertItem);
    
    // Update transaction status to approved if it was flagged as fraud
    if (alertItem.transaction_db_id) {
      try {
        const response = await fetch(`http://localhost:5000/api/customer/transactions/${alertItem.transaction_db_id}/acknowledge`, {
          method: 'POST',
          headers: { 
            'Authorization': `Bearer ${token}`, 
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify({ 
            acknowledge: true,
            reason: 'Customer recognized transaction as legitimate'
          })
        });
        
        const data = await response.json();
        console.log('[DEBUG] Acknowledge response:', data);
        
        if (response.ok) {
          // Mark alert as acknowledged locally
          setAlerts(prevAlerts => prevAlerts.map(a => 
            a.id === alertId ? { ...a, status: 'acknowledged' } : a
          ));
          
          // Refresh ALL data to show changes
          await fetchUserTransactionsPaginated(transactionPage);
          await fetchUserCards();
          
          window.alert('Transaction marked as legitimate. Thank you for confirming!');
        } else {
          console.error('Failed to acknowledge:', data);
          window.alert(data.error || 'Unable to update transaction status. Please try again.');
        }
      } catch (error) {
        console.error('Error acknowledging transaction:', error);
        window.alert('Failed to acknowledge transaction. Please try again.');
      }
    } else {
      // For non-transaction alerts, just mark as acknowledged
      setAlerts(prevAlerts => prevAlerts.map(a => 
        a.id === alertId ? { ...a, status: 'acknowledged' } : a
      ));
      window.alert('Alert acknowledged.');
    }
  };

  const calculateCategorySpending = (txns) => {
    const thisMonth = new Date().getMonth();
    const thisYear = new Date().getFullYear();
    const thisMonthTxns = txns.filter(t => {
      const txDate = new Date(t.timestamp);
      return txDate.getMonth() === thisMonth && txDate.getFullYear() === thisYear && t.status === 'approved';
    });
    const categoryTotals = {};
    thisMonthTxns.forEach(txn => {
      const category = txn.category || 'other';
      if (!categoryTotals[category]) categoryTotals[category] = 0;
      categoryTotals[category] += txn.amount;
    });
    const total = Object.values(categoryTotals).reduce((sum, amt) => sum + amt, 0);
    const categoryArray = Object.entries(categoryTotals).map(([name, amount]) => ({
      name: formatCategoryName(name), amount: amount,
      percentage: total > 0 ? Math.round((amount / total) * 100) : 0, color: getCategoryColor(name)
    }));
    categoryArray.sort((a, b) => b.amount - a.amount);
    setCategorySpending(categoryArray);
  };

  const formatCategoryName = (category) => {
    const nameMap = {
      'shopping_net': 'Shopping', 'grocery_pos': 'Groceries', 'gas_transport': 'Gas & Transport',
      'food_dining': 'Food & Dining', 'entertainment': 'Entertainment', 'misc_net': 'Miscellaneous', 'other': 'Other'
    };
    return nameMap[category] || category.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getCategoryColor = (category) => {
    const colorMap = {
      'shopping_net': '#3b82f6', 'grocery_pos': '#10b981', 'gas_transport': '#f59e0b',
      'food_dining': '#8b5cf6', 'entertainment': '#ef4444', 'misc_net': '#6366f1', 'other': '#6b7280'
    };
    return colorMap[category] || '#6b7280';
  };

  const handleAddCard = async (e) => {
    e.preventDefault();
    setAddCardLoading(true);
    setAddCardError('');
    try {
      if (!newCardData.cardNumber || !newCardData.cardholderName || !newCardData.expiryMonth || !newCardData.expiryYear) {
        setAddCardError('Please fill in all required fields');
        setAddCardLoading(false);
        return;
      }
      const lastFour = newCardData.cardNumber.slice(-4);
      const maskedCardNumber = `**** **** **** ${lastFour}`;
      const cardData = {
        card_number: maskedCardNumber, 
        card_number_hash: `hash_${Date.now()}`,
        cardholder_name: newCardData.cardholderName.toUpperCase(),
        expiry_month: parseInt(newCardData.expiryMonth), 
        expiry_year: parseInt(newCardData.expiryYear),
        card_type: newCardData.cardType, 
        card_brand: newCardData.cardBrand || newCardData.cardType,
        is_primary: cards.length === 0, 
        daily_limit: 5000.00, 
        monthly_limit: 50000.00
      };
      const response = await fetch('http://localhost:5000/api/customer/cards/add', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(cardData)
      });
      if (response.ok) {
        await fetchUserCards();
        setShowAddCardModal(false);
        setNewCardData({ cardNumber: '', cardholderName: '', expiryMonth: '', expiryYear: '', cardType: 'Visa', cardBrand: '', cvv: '' });
        window.alert('Card added successfully!');
      } else {
        const errorData = await response.json();
        setAddCardError(errorData.error || 'Failed to add card');
      }
    } catch (error) {
      console.error('Error adding card:', error);
      setAddCardError('Failed to add card. Please try again.');
    } finally {
      setAddCardLoading(false);
    }
  };

  const calculateSpending = () => {
    const thisMonth = new Date().getMonth();
    const thisYear = new Date().getFullYear();
    const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
    const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;
    
    const thisMonthTransactions = allTransactions.filter(t => {
      const txDate = new Date(t.timestamp);
      return txDate.getMonth() === thisMonth && txDate.getFullYear() === thisYear && t.status === 'approved';
    });
    const lastMonthTransactions = allTransactions.filter(t => {
      const txDate = new Date(t.timestamp);
      return txDate.getMonth() === lastMonth && txDate.getFullYear() === lastMonthYear && t.status === 'approved';
    });
    const thisMonthTotal = thisMonthTransactions.reduce((sum, t) => sum + t.amount, 0);
    const lastMonthTotal = lastMonthTransactions.reduce((sum, t) => sum + t.amount, 0);
    return { thisMonth: thisMonthTotal, lastMonth: lastMonthTotal, categories: categorySpending };
  };

  const spending = calculateSpending();

  const navItems = [
    { id: 'overview', icon: TrendingUp, label: 'Overview' },
    { id: 'make-transaction', icon: ShoppingBag, label: 'Make Transaction' },
    { id: 'transactions', icon: ShoppingBag, label: 'Transactions' },
    { id: 'cards', icon: CreditCard, label: 'My Cards' },
    { id: 'alerts', icon: AlertTriangle, label: 'Security Alerts' },
    { id: 'profile', icon: User, label: 'Profile' }
  ];

  const StatCard = ({ icon: Icon, title, value, subtitle, trend, color }) => (
    <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-all">
      <div className="flex items-center justify-between mb-4">
        <div className="p-3 rounded-lg" style={{ backgroundColor: color + '20' }}><Icon size={24} style={{ color }} /></div>
        {trend !== undefined && (<span className={`text-sm font-semibold ${trend > 0 ? 'text-red-600' : 'text-green-600'}`}>{trend > 0 ? '↑' : '↓'} {Math.abs(trend).toFixed(1)}%</span>)}
      </div>
      <h3 className="text-gray-600 text-sm font-medium">{title}</h3>
      <p className="text-2xl font-bold mt-1" style={{ color }}>{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );

  const OverviewPage = () => {
    if (loading) return (<div className="flex items-center justify-center h-64"><Loader size={48} className="animate-spin text-blue-600" /></div>);
    const trendPercentage = spending.lastMonth > 0 ? ((spending.thisMonth - spending.lastMonth) / spending.lastMonth) * 100 : 0;
    const activeAlerts = alerts.filter(a => a.status === 'active');
    
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatCard icon={DollarSign} title="This Month Spending" value={`$${spending.thisMonth.toFixed(2)}`} trend={trendPercentage} subtitle={`vs last month ($${spending.lastMonth.toFixed(2)})`} color="#10b981" />
          <StatCard icon={CreditCard} title="Active Cards" value={cards.length} subtitle={`${cards.length} card${cards.length !== 1 ? 's' : ''} connected`} color="#8b5cf6" />
          <StatCard icon={AlertTriangle} title="Security Alerts" value={activeAlerts.length} subtitle={activeAlerts.length > 0 ? "Requires attention" : "All clear"} color={activeAlerts.length > 0 ? "#f59e0b" : "#10b981"} />
        </div>
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold">My Cards</h2>
              {refreshing && (
                <div className="flex items-center gap-2 text-sm text-blue-600">
                  <Loader size={16} className="animate-spin" />
                  <span>Updating...</span>
                </div>
              )}
            </div>
            <button onClick={() => setShowAddCardModal(true)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"><Plus size={18} />Add Card</button>
          </div>
          {cards.length === 0 ? (
            <div className="text-center py-12"><CreditCard size={64} className="mx-auto text-gray-300 mb-4" /><p className="text-gray-600">No cards found. Add a card to get started.</p></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {cards.map((card) => {
                const currentYear = new Date().getFullYear();
                const currentMonth = new Date().getMonth() + 1;
                const isExpired = card.expiry_year < currentYear || (card.expiry_year === currentYear && card.expiry_month < currentMonth);
                
                return (
                  <div key={card.id} className={`relative bg-gradient-to-br rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-all cursor-pointer ${isExpired ? 'from-gray-500 to-gray-700 opacity-60' : 'from-blue-600 to-purple-600'}`}>
                    {card.is_primary && <span className="absolute top-4 right-4 bg-yellow-400 text-yellow-900 text-xs px-2 py-1 rounded-full font-semibold">Primary</span>}
                    {card.is_frozen && <span className="absolute top-4 left-4 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-semibold">Frozen</span>}
                    {isExpired && <span className="absolute top-4 left-4 bg-gray-800 text-white text-xs px-2 py-1 rounded-full font-semibold">Expired</span>}
                    <div className="mb-4">
                      <p className="text-sm opacity-80">Daily Limit</p>
                      <p className="text-2xl font-bold mt-1">${(card.daily_limit || 0).toFixed(2)}</p>
                    </div>
                    <div className="space-y-3">
                      <p className="text-xl tracking-wider">{card.card_number || 'N/A'}</p>
                      <div className="flex justify-between items-center">
                        <div><p className="text-xs opacity-80">Valid Thru</p><p className="font-semibold">{String(card.expiry_month || 0).padStart(2, '0')}/{card.expiry_year || 0}</p></div>
                        <div className="text-2xl font-bold">{card.card_type || 'Card'}</div>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-white border-opacity-20 flex gap-2">
                      <button 
                        type="button"
                        onClick={() => toggleFreezeCard(card.id, card.is_frozen)} 
                        className={`flex-1 py-2 rounded-lg text-sm font-semibold ${card.is_frozen ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'}`}
                      >
                        {card.is_frozen ? 'Unfreeze' : 'Freeze'}
                      </button>
                      <button 
                        type="button"
                        onClick={() => { setSelectedCard(card); setEditingLimit(true); setNewLimit(card.daily_limit); }} 
                        className="flex-1 py-2 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-lg text-sm font-semibold"
                      >
                        Edit Limit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-xl font-bold mb-6">Spending by Category</h2>
            {categorySpending.length === 0 ? (
              <div className="text-center py-8 text-gray-500"><p>No spending data for this month</p><p className="text-sm mt-2">Make some transactions to see your spending breakdown</p></div>
            ) : (
              <div className="space-y-4">
                {categorySpending.slice(0, 5).map((cat) => (
                  <div key={cat.name}>
                    <div className="flex justify-between text-sm mb-2"><span className="font-medium">{cat.name}</span><span className="text-gray-600">${cat.amount.toFixed(2)} ({cat.percentage}%)</span></div>
                    <div className="w-full bg-gray-200 rounded-full h-2"><div className="h-2 rounded-full transition-all" style={{ width: `${cat.percentage}%`,backgroundColor: cat.color }}></div></div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-white rounded-xl shadow-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Recent Activity</h2>
              <button onClick={() => setCurrentPage('transactions')} className="text-blue-600 text-sm hover:underline">View All</button>
            </div>
            <div className="space-y-3">
              {allTransactions.slice(0, 5).length === 0 ? (
                <p className="text-center text-gray-500 py-8">No transactions yet</p>
              ) : (
                allTransactions.slice(0, 5).map((txn) => (
                  <div key={txn.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">🛒</div>
                      <div><p className="font-medium text-sm">{txn.merchant_name || 'Unknown'}</p><p className="text-xs text-gray-500">{formatCategoryName(txn.category || 'other')} • {new Date(txn.timestamp).toLocaleDateString()}</p></div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">${(txn.amount || 0).toFixed(2)}</p>
                      <span className={`text-xs px-2 py-1 rounded-full ${txn.status === 'approved' ? 'bg-green-100 text-green-800' : txn.status === 'declined' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>{txn.status || 'pending'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Make Transaction Page State - Remove the handlers from here
  const MakeTransactionPage = useMemo(() => () => {
    // Define handlers INSIDE the component (like AddCardModal does)
    const handleInputChange = (field, value) => {
      setTransactionData(prev => ({...prev, [field]: value}));
    };

    const handleCategoryChange = (category) => {
      setTransactionData(prev => ({...prev, category, merchant: ''}));
    };

    const handleMerchantSelect = (merchant) => {
      setTransactionData(prev => ({...prev, merchant}));
    };

    const categories = [
      { value: 'shopping_net', label: 'Shopping', icon: '🛒' },
      { value: 'grocery_pos', label: 'Groceries', icon: '🥬' },
      { value: 'gas_transport', label: 'Gas', icon: '⛽' },
      { value: 'food_dining', label: 'Food', icon: '🍽️' },
      { value: 'entertainment', label: 'Entertainment', icon: '🎬' }
    ];
    const merchants = {
      shopping_net: ['Amazon', 'eBay', 'Walmart'],
      grocery_pos: ['Walmart', 'Kroger', 'Whole Foods'],
      gas_transport: ['Shell', 'BP', 'Chevron'],
      food_dining: ['Starbucks', 'McDonalds', 'Chipotle'],
      entertainment: ['Netflix', 'Spotify', 'AMC Theaters']
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      setLoadingTxn(true);
      setTxnResult(null);
      
      // Get selected card details
      const selectedCard = cards.find(c => c.id === parseInt(transactionData.cardId));
      
      const apiData = {
        amount: parseFloat(transactionData.amount), 
        merchant: transactionData.merchant, 
        category: transactionData.category,
        customer_id: user?.id || 1, 
        card_id: parseInt(transactionData.cardId),
        customer_name: `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'John Doe',
        cardholder_name: selectedCard?.cardholder_name || 'Unknown',
        customer_age: 35, 
        customer_gender: 'M',
        city: transactionData.merchantCity || user?.city || 'New York',
        state: transactionData.merchantState || user?.state || 'NY',
        timestamp: new Date().toISOString()
      };
      
      try {
        const response = await fetch('http://localhost:5000/api/transaction/predict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(apiData)
        });
        const data = await response.json();
        
        if (!response.ok) {
          setLoadingTxn(false);
          window.alert(data.error || 'Transaction failed');
          return;
        }
        
        setTxnResult({
          transactionId: data.transaction_id, 
          isFraud: data.prediction.is_fraud,
          probability: data.prediction.fraud_probability, 
          confidence: data.prediction.confidence,
          status: data.status, 
          amount: transactionData.amount, 
          merchant: transactionData.merchant,
          category: transactionData.category, 
          daily_limit_remaining: data.daily_limit_remaining,
          risk_factors: data.prediction.risk_factors || []
        });
        setLoadingTxn(false);
        setTxnStep(2);
        
        // Wait a moment for database to commit, then refresh
        setTimeout(async () => {
          await fetchUserCards();
          await fetchUserTransactionsPaginated(1);
        }, 500);
      } catch (error) {
        console.error('Transaction error:', error);
        setLoadingTxn(false);
        window.alert('Transaction failed. Please try again.');
      }
    };

    const resetTransaction = () => {
      setTxnStep(1);
      setTxnResult(null);
      setTimeRemaining(30);
      setTransactionData({ cardId: '', amount: '', merchant: '', category: 'shopping_net', merchantCity: '', merchantState: '' });
      // Immediately refresh card data
      fetchUserCards();
    };
    
    return (
      <div className="space-y-6">
        {txnStep === 1 && !loadingTxn && !txnResult && (
          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-2xl font-bold mb-6">Make a Transaction</h2>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Card</label>
                  <select 
                    value={transactionData.cardId} 
                    onChange={(e) => handleInputChange('cardId', e.target.value)} 
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                    required
                  >
                    <option value="">Choose a card...</option>
                    {cards.filter(c => {
                      // Filter out frozen cards
                      if (c.is_frozen) return false;
                      
                      // Filter out expired cards
                      const currentYear = new Date().getFullYear();
                      const currentMonth = new Date().getMonth() + 1;
                      if (c.expiry_year < currentYear || (c.expiry_year === currentYear && c.expiry_month < currentMonth)) {
                        return false;
                      }
                      
                      return true;
                    }).map((card) => {
                      const dailySpent = calculateDailySpending(card.id);
                      const remaining = (card.daily_limit || 0) - dailySpent;
                      return (<option key={card.id} value={card.id}>{card.card_number} - {card.card_type} (CardLimit: ${remaining.toFixed(2)})</option>);
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amount</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    min="0.01" 
                    value={transactionData.amount} 
                    onChange={(e) => handleInputChange('amount', e.target.value)} 
                    placeholder="0.00" 
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <div className="grid grid-cols-5 gap-3">
                    {categories.map((cat) => (
                      <button 
                        key={cat.value} 
                        type="button" 
                        onClick={() => handleCategoryChange(cat.value)} 
                        className={`p-3 border-2 rounded-lg text-center ${transactionData.category === cat.value ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}
                      >
                        <div className="text-2xl">{cat.icon}</div>
                        <p className="text-xs mt-1">{cat.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Merchant</label>
                  <input 
                    type="text" 
                    value={transactionData.merchant} 
                    onChange={(e) => handleInputChange('merchant', e.target.value)} 
                    placeholder="Enter merchant name" 
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2" 
                    required 
                  />
                  <div className="flex flex-wrap gap-2">
                    {merchants[transactionData.category].map((merchant) => (
                      <button key={merchant} type="button" onClick={() => handleMerchantSelect(merchant)} className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded-full">{merchant}</button>
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={!transactionData.cardId || !transactionData.amount || !transactionData.merchant} className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed">Analyze & Process Transaction</button>
              </div>
            </form>
          </div>
        )}
        {loadingTxn && (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Loader size={48} className="mx-auto text-blue-600 animate-spin mb-4" />
            <h3 className="text-xl font-bold">Analyzing Transaction...</h3>
            <p className="text-gray-600 mt-2">Our AI model is checking for fraud</p>
          </div>
        )}
        {!loadingTxn && txnResult && (
          <div className="space-y-6">
            <div className={`rounded-xl shadow-lg p-8 border-l-8 ${
              txnResult.status === 'declined' ? 'bg-red-50 border-red-500' : 
              txnResult.status === 'under_review' ? 'bg-yellow-50 border-yellow-500' : 
              'bg-green-50 border-green-500'
            }`}>
              <div className="flex items-start justify-between mb-4">
                <h2 className={`text-3xl font-bold ${
                  txnResult.status === 'declined' ? 'text-red-800' : 
                  txnResult.status === 'under_review' ? 'text-yellow-800' : 
                  'text-green-800'
                }`}>
                  {txnResult.status === 'declined' ? '⛔ Transaction Declined' : 
                   txnResult.status === 'under_review' ? '⚠️ Transaction Under Review' : 
                   '✅ Transaction Approved'}
                </h2>
                <button 
                  onClick={resetTransaction}
                  className="p-2 hover:bg-black hover:bg-opacity-10 rounded-lg transition"
                  title="Close"
                >
                  <X size={24} className={
                    txnResult.status === 'declined' ? 'text-red-800' : 
                    txnResult.status === 'under_review' ? 'text-yellow-800' : 
                    'text-green-800'
                  } />
                </button>
              </div>
              
              <div className="mb-4">
                <div className="flex justify-between mb-2">
                  <span className="font-medium">Fraud Risk Level</span>
                  <span className={`text-2xl font-bold ${
                    txnResult.probability > 0.7 ? 'text-red-600' : 
                    txnResult.probability > 0.4 ? 'text-yellow-600' : 
                    'text-green-600'
                  }`}>
                    {(txnResult.probability * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div className={`h-4 rounded-full transition-all ${
                    txnResult.probability > 0.7 ? 'bg-red-500' : 
                    txnResult.probability > 0.4 ? 'bg-yellow-500' : 
                    'bg-green-500'
                  }`} style={{ width: `${txnResult.probability * 100}%` }}></div>
                </div>
                <div className="mt-2 text-sm font-semibold">
                  <span className={
                    txnResult.probability > 0.7 ? 'text-red-700' : 
                    txnResult.probability > 0.4 ? 'text-yellow-700' : 
                    'text-green-700'
                  }>
                    {txnResult.probability > 0.7 ? 'High Risk' : 
                     txnResult.probability > 0.4 ? 'Medium Risk' : 
                     'Low Risk'}
                  </span>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="bg-white bg-opacity-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Transaction ID</p>
                  <p className="font-mono font-semibold">{txnResult.transactionId}</p>
                </div>
                <div className="bg-white bg-opacity-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Amount</p>
                  <p className="font-semibold text-lg">${txnResult.amount}</p>
                </div>
                <div className="bg-white bg-opacity-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Merchant</p>
                  <p className="font-semibold">{txnResult.merchant}</p>
                </div>
                <div className="bg-white bg-opacity-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Status</p>
                  <p className={`font-semibold uppercase ${
                    txnResult.status === 'declined' ? 'text-red-600' : 
                    txnResult.status === 'under_review' ? 'text-yellow-600' : 
                    'text-green-600'
                  }`}>
                    {txnResult.status === 'under_review' ? 'UNDER REVIEW' : txnResult.status}
                  </p>
                </div>
              </div>
              
              {txnResult.daily_limit_remaining !== undefined && (
                <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-800">Daily Limit Remaining: <span className="font-bold">${txnResult.daily_limit_remaining.toFixed(2)}</span></p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button 
                onClick={printReceipt} 
                className="px-6 py-3 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 flex items-center justify-center gap-2"
              >
                <Printer size={20} />
                Print Receipt
              </button>
              <button 
                onClick={resetTransaction} 
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700"
              >
                Make Another Transaction
              </button>
              <button 
                onClick={() => setCurrentPage('transactions')} 
                className="px-6 py-3 border-2 border-blue-600 text-blue-600 rounded-lg font-semibold hover:bg-blue-50"
              >
                View All Transactions
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }, [transactionData, txnStep, loadingTxn, txnResult, timeRemaining, cards, calculateDailySpending]);

  const TransactionsPage = () => {
    const uniqueCategories = [...new Set(allTransactions.map(t => t.category))];

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Transaction History</h2>
          <div className="relative">
            <button 
              onClick={() => setShowFilterMenu(!showFilterMenu)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <Filter size={20} />
              Filter
              {(filterStatus !== 'all' || filterCategory !== 'all') && (
                <span className="ml-1 bg-blue-600 text-white text-xs px-2 py-1 rounded-full">Active</span>
              )}
            </button>
            
            {showFilterMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border border-gray-200 z-10 p-4">
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select 
                    value={filterStatus} 
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Status</option>
                    <option value="approved">Approved</option>
                    <option value="declined">Declined</option>
                    <option value="under_review">Under Review</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
                
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <select 
                    value={filterCategory} 
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Categories</option>
                    {uniqueCategories.map(cat => (
                      <option key={cat} value={cat}>{formatCategoryName(cat || 'other')}</option>
                    ))}
                  </select>
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setFilterStatus('all');
                      setFilterCategory('all');
                    }}
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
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
        </div>

        <div className="bg-white rounded-lg shadow-sm text-sm text-gray-600 px-4 py-2">
          Showing {transactions.length} of {transactionTotal} transactions
        </div>

        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left p-4 font-semibold text-gray-700">Date</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Merchant</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Category</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Amount</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Status</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Risk</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Report Status</th>
                  <th className="text-left p-4 font-semibold text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" className="text-center py-12"><Loader size={48} className="mx-auto animate-spin text-blue-600" /></td></tr>
                ) : transactions.length === 0 ? (
                  <tr><td colSpan="8" className="text-center py-12 text-gray-500">No transactions match your filters</td></tr>
                ) : (
                  transactions.map((txn) => (
                    <tr key={txn.id} className="border-b hover:bg-gray-50 transition">
                      <td className="p-4 text-gray-600">{new Date(txn.timestamp).toLocaleDateString()}</td>
                      <td className="p-4 font-medium">{txn.merchant_name || 'Unknown'}</td>
                      <td className="p-4 text-gray-600">{formatCategoryName(txn.category || 'other')}</td>
                      <td className="p-4 font-semibold">${(txn.amount || 0).toFixed(2)}</td>
                      <td className="p-4"><span className={`px-3 py-1 rounded-full text-xs font-semibold ${txn.status === 'approved' ? 'bg-green-100 text-green-800' : txn.status === 'declined' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>{txn.status || 'pending'}</span></td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          (txn.fraud_probability || 0) > 0.7 ? 'bg-red-100 text-red-800' : 
                          (txn.fraud_probability || 0) > 0.4 ? 'bg-yellow-100 text-yellow-800' : 
                          'bg-green-100 text-green-800'
                        }`}>
                          {((txn.fraud_probability || 0) * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-4">
                        {txn.report_status === 'resolved' ? (
                          <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <CheckCircle size={12} />
                            Confirmed Fraud
                          </span>
                        ) : txn.report_status === 'pending' ? (
                          <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <AlertTriangle size={12} />
                            Under Review
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="p-4">
                        {!txn.report_status ? (
                          <button
                            onClick={() => reportTransaction(txn.id, {
                              merchant: txn.merchant_name,
                              amount: txn.amount
                            })}
                            className="flex items-center gap-1 px-3 py-1 text-xs font-semibold text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded-lg transition"
                            title="Report this transaction"
                          >
                            <Flag size={14} />
                            Report
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Reported</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {!loading && transactions.length > 0 && (
            <Pagination
              currentPage={transactionPage}
              totalPages={transactionTotalPages}
              totalItems={transactionTotal}
              onPageChange={(page) => {
                setTransactionPage(page);
                fetchUserTransactionsPaginated(page);
              }}
            />
          )}
        </div>
      </div>
    );
  };

  const CardsPage = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">My Credit Cards</h2>
        <button onClick={() => setShowAddCardModal(true)} className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 flex items-center gap-2"><Plus size={20} />Add New Card</button>
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><Loader size={48} className="animate-spin text-blue-600" /></div>
      ) : cards.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md p-12 text-center"><CreditCard size={64} className="mx-auto text-gray-300 mb-4" /><h3 className="text-xl font-bold text-gray-700 mb-2">No Cards Added</h3><p className="text-gray-500 mb-6">Add your first credit card to start monitoring transactions</p><button onClick={() => setShowAddCardModal(true)} className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700">Add Your First Card</button></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card) => {
            const currentYear = new Date().getFullYear();
            const currentMonth = new Date().getMonth() + 1;
            const isExpired = card.expiry_year < currentYear || (card.expiry_year === currentYear && card.expiry_month < currentMonth);
            
            return (
              <div key={card.id} className={`bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-all ${isExpired ? 'opacity-60' : ''}`}>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-2">
                    {card.is_primary && <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full font-semibold">Primary</span>}
                    {card.is_frozen && <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full font-semibold">Frozen</span>}
                    {isExpired && <span className="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded-full font-semibold">Expired</span>}
                  </div>
                  <CreditCard size={24} className="text-gray-400" />
                </div>
                <div className={`bg-gradient-to-br rounded-lg p-6 text-white mb-4 ${isExpired ? 'from-gray-500 to-gray-700' : 'from-blue-600 to-purple-600'}`}>
                  <p className="text-sm opacity-80 mb-2">{card.card_brand || card.card_type}</p>
                  <p className="text-xl tracking-wider font-mono mb-4">{card.card_number || 'N/A'}</p>
                  <div className="flex justify-between items-end">
                    <div><p className="text-xs opacity-80">Cardholder</p><p className="font-semibold">{card.cardholder_name || 'N/A'}</p></div>
                    <div><p className="text-xs opacity-80">Expires</p><p className="font-semibold">{String(card.expiry_month || 0).padStart(2, '0')}/{card.expiry_year || 0}</p></div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm"><span className="text-gray-600">Daily Limit</span><span className="font-semibold">${(card.daily_limit || 0).toFixed(2)}</span></div>
                </div>
                <div className="mt-4 pt-4 border-t flex gap-2">
                  <button type="button" onClick={() => toggleFreezeCard(card.id, card.is_frozen)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${card.is_frozen ? 'bg-green-500 hover:bg-green-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'}`}>{card.is_frozen ? 'Unfreeze' : 'Freeze'}</button>
                  <button type="button" onClick={() => { setSelectedCard(card); setEditingLimit(true); setNewLimit(card.daily_limit); }} className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-1"><Edit2 size={14} />Edit Limit</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const AlertsPage = () => {
    const activeAlerts = alerts.filter(a => a.status === 'active');
    const acknowledgedAlerts = alerts.filter(a => a.status === 'acknowledged');
    
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Security Alerts</h2>
          <div className="flex gap-2">
            <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-semibold">
              {activeAlerts.length} Active
            </span>
            <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-semibold">
              {acknowledgedAlerts.length} Acknowledged
            </span>
          </div>
        </div>
        
        {activeAlerts.length === 0 && acknowledgedAlerts.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Shield size={64} className="mx-auto text-green-400 mb-4" />
            <h3 className="text-xl font-bold text-gray-700 mb-2">All Clear!</h3>
            <p className="text-gray-500">No security alerts at this time</p>
          </div>
        ) : (
          <>
            {/* Active Alerts */}
            {activeAlerts.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-700">Active Alerts</h3>
                {activeAlerts.map((alert) => (
                  <div key={alert.id} className={`bg-white rounded-xl shadow-md p-6 border-l-4 ${alert.type === 'critical' ? 'border-red-500' : 'border-yellow-500'}`}>
                    <div className="flex items-start gap-4">
                      <AlertTriangle className={alert.type === 'critical' ? 'text-red-500' : 'text-yellow-500'} size={24} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-bold text-lg">{alert.type === 'critical' ? 'Critical Alert' : 'Warning'}</h3>
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${alert.type === 'critical' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>{alert.type}</span>
                        </div>
                        <p className="text-gray-700 mb-3">{alert.message}</p>
                        <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                          <span>📅 {alert.date}</span>
                          {alert.probability && <span>⚠️ Risk: {(alert.probability * 100).toFixed(0)}%</span>}
                          <span>🔖 ID: {alert.transaction_id}</span>
                        </div>
                        
                        {/* Action Buttons */}
                        <div className="flex gap-3 mt-4">
                          <button
                            onClick={() => acknowledgeAlert(alert.id)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-semibold"
                          >
                            <CheckCircle size={16} />
                            I Recognize This
                          </button>
                          <button
                            onClick={() => dismissAlert(alert.id)}
                            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 flex items-center gap-2 text-sm font-semibold"
                          >
                            <XCircle size={16} />
                            Dismiss
                          </button>
                          {alert.type === 'critical' && (
                            <button
                              onClick={() => {
                                if (window.confirm('Are you sure this transaction was not made by you? This will flag it for investigation.')) {
                                  window.alert('Alert escalated to fraud investigation team. Your card will be frozen for security.');
                                  dismissAlert(alert.id);
                                }
                              }}
                              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 text-sm font-semibold"
                            >
                              <Shield size={16} />
                              Report Fraud
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Acknowledged Alerts */}
            {acknowledgedAlerts.length > 0 && (
              <div className="space-y-4 mt-8">
                <h3 className="text-lg font-semibold text-gray-700">Acknowledged Alerts</h3>
                {acknowledgedAlerts.map((alert) => (
                  <div key={alert.id} className="bg-gray-50 rounded-xl shadow-sm p-6 border-l-4 border-gray-400 opacity-75">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="text-gray-500" size={24} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-bold text-lg text-gray-700">{alert.type === 'critical' ? 'Critical Alert' : 'Warning'}</h3>
                          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-200 text-gray-700">Acknowledged</span>
                        </div>
                        <p className="text-gray-600 mb-2">{alert.message}</p>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>📅 {alert.date}</span>
                          {alert.probability && <span>⚠️ Risk: {(alert.probability * 100).toFixed(0)}%</span>}
                          <span>🔖 ID: {alert.transaction_id}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => dismissAlert(alert.id)}
                        className="p-2 text-gray-400 hover:text-gray-600"
                        title="Remove"
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const ProfilePage = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Profile Settings</h2>
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold mb-6">Account Information</h3>
        <div className="space-y-4">
          <div><label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label><input type="text" value={`${user?.first_name || ''} ${user?.last_name || ''}`} readOnly className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-2">Email</label><input type="email" value={userEmail} readOnly className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-2">Role</label><input type="text" value={user?.role || 'buyer'} readOnly className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50" /></div>
        </div>
      </div>
      {/* <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-xl font-bold mb-6">Security</h3>
        <div className="space-y-3">
          <button className="w-full text-left px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-between"><span className="font-medium">Change Password</span><Lock size={20} className="text-gray-400" /></button>
          <button className="w-full text-left px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-between"><span className="font-medium">Two-Factor Authentication</span><Shield size={20} className="text-gray-400" /></button>
        </div>
      </div> */}
    </div>
  );

  const renderPage = () => {
    switch (currentPage) {
      case 'overview': return <OverviewPage />;
      case 'make-transaction': return <MakeTransactionPage />;
      case 'transactions': return <TransactionsPage />;
      case 'cards': return <CardsPage />;
      case 'alerts': return <AlertsPage />;
      case 'profile': return <ProfilePage />;
      default: return <OverviewPage />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <AddCardModal showModal={showAddCardModal} setShowModal={setShowAddCardModal} newCardData={newCardData} setNewCardData={setNewCardData} handleAddCard={handleAddCard} addCardLoading={addCardLoading} addCardError={addCardError} />
      
      {editingLimit && selectedCard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Request Limit Change</h3>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-yellow-800">
                <strong>Note:</strong> Limit change requests require admin approval. You'll be notified once reviewed.
              </p>
            </div>
            <p className="text-gray-600 mb-4">Card: {selectedCard.card_number}</p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Current Daily Limit</label>
              <input type="text" value={`${selectedCard.daily_limit.toFixed(2)}`} readOnly className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50" />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">New Daily Limit ($)</label>
              <input type="number" step="0.01" min="0" max="50000" value={newLimit} onChange={(e) => setNewLimit(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <p className="text-xs text-gray-500 mt-1">Maximum limit: $50,000</p>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => { setEditingLimit(false); setSelectedCard(null); setNewLimit(''); }} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
              <button type="button" onClick={() => updateDailyLimit(selectedCard.id)} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"><Save size={18} />Submit Request</button>
            </div>
          </div>
        </div>
      )}

      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-gradient-to-b from-blue-600 to-purple-700 text-white transition-all duration-300 flex flex-col`}>
        <div className="p-6 flex items-center justify-between">{sidebarOpen && <h1 className="text-2xl font-bold">Froxy</h1>}<button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-white hover:bg-opacity-10 rounded-lg">{sidebarOpen ? <X size={24} /> : <Menu size={24} />}</button></div>
        <nav className="flex-1 px-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const activeAlertCount = item.id === 'alerts' ? alerts.filter(a => a.status === 'active').length : 0;
            return (
              <button key={item.id} onClick={() => setCurrentPage(item.id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg mb-2 transition-colors ${currentPage === item.id ? 'bg-white bg-opacity-20' : 'hover:bg-white hover:bg-opacity-10'}`}>
                <Icon size={20} />
                {sidebarOpen && <span>{item.label}</span>}
                {activeAlertCount > 0 && sidebarOpen && <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full">{activeAlertCount}</span>}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-white border-opacity-20"><button onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white hover:bg-opacity-10 transition-colors"><LogOut size={20} />{sidebarOpen && <span>Logout</span>}</button></div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div><h2 className="text-2xl font-bold text-gray-800">{navItems.find(item => item.id === currentPage)?.label || 'Dashboard'}</h2><p className="text-gray-600 text-sm mt-1">Welcome!</p></div>
            <div className="flex items-center gap-4">
              <button onClick={() => setCurrentPage('alerts')} className="relative p-2 hover:bg-gray-100 rounded-lg">
                <Bell size={24} className="text-gray-600" />
                {alerts.filter(a => a.status === 'active').length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>}
              </button>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">{userInitial}</div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{renderPage()}</main>
      </div>
    </div>
  );
};

export default CustomerDashboard;