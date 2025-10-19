# ============================================================================
# FRAUD DETECTION SYSTEM - Flask Backend with Online Fraud Model
# ============================================================================

from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from datetime import datetime, timedelta
import secrets
import os
from functools import wraps
import numpy as np
import pandas as pd
import pickle
import tensorflow as tf
from tensorflow import keras
import re
from difflib import SequenceMatcher
from collections import Counter
# ============================================================================
# INITIALIZE FLASK APP
# ============================================================================

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key-change-in-production')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
    'DATABASE_URL',
    'DATABASE_URL'
)
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SQLALCHEMY_ECHO'] = False

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)

# ============================================================================
# DATABASE MODELS (Keep your existing models)
# ============================================================================
def _get_status_message(status, prediction):
    """Generate user-friendly status message"""
    if status == 'approved':
        return 'Transaction approved successfully'
    elif status == 'under_review':
        risk_factors = prediction.get('risk_factors', [])
        if risk_factors:
            return f'Transaction flagged for review. Reasons: {"; ".join(risk_factors[:2])}'
        return 'Transaction requires additional verification'
    elif status == 'declined':
        return 'Transaction declined due to high fraud risk'
    return 'Transaction processed'

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    first_name = db.Column(db.String(100))
    last_name = db.Column(db.String(100))
    role = db.Column(db.String(20), nullable=False, default='buyer')
    phone = db.Column(db.String(20))
    date_of_birth = db.Column(db.Date)
    street_address = db.Column(db.String(200))
    city = db.Column(db.String(100))
    state = db.Column(db.String(50))
    zip_code = db.Column(db.String(20))
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)
    is_active = db.Column(db.Boolean, default=True)
    is_verified = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime)
    
    credit_cards = db.relationship('CreditCard', backref='owner', lazy='dynamic')
    transactions = db.relationship('Transaction', backref='customer', lazy='dynamic', foreign_keys='Transaction.user_id')
    
    def set_password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    
    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)
    
    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'first_name': self.first_name,
            'last_name': self.last_name,
            'role': self.role,
            'city': self.city,
            'state': self.state,
            'is_active': self.is_active
        }

class SystemSettings(db.Model):
    __tablename__ = 'system_settings'
    
    id = db.Column(db.Integer, primary_key=True)
    fraud_threshold = db.Column(db.Float, default=0.7)
    auto_block_threshold = db.Column(db.Float, default=0.9)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    def to_dict(self):
        return {
            'id': self.id,
            'fraud_threshold': self.fraud_threshold,
            'auto_block_threshold': self.auto_block_threshold,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'updated_by': self.updated_by
        }
    
class CreditCard(db.Model):
    __tablename__ = 'credit_cards'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    card_number = db.Column(db.String(19), nullable=False)
    card_number_hash = db.Column(db.String(256), nullable=False)
    cardholder_name = db.Column(db.String(100), nullable=False)
    expiry_month = db.Column(db.Integer, nullable=False)
    expiry_year = db.Column(db.Integer, nullable=False)
    card_type = db.Column(db.String(20))
    card_brand = db.Column(db.String(50))
    is_active = db.Column(db.Boolean, default=True)
    is_primary = db.Column(db.Boolean, default=False)
    is_frozen = db.Column(db.Boolean, default=False)
    daily_limit = db.Column(db.Float, default=150000.00)
    monthly_limit = db.Column(db.Float, default=500000.00)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'card_number': self.card_number,
            'cardholder_name': self.cardholder_name,
            'card_type': self.card_type,
            'card_brand': self.card_brand,
            'expiry_month': self.expiry_month,
            'expiry_year': self.expiry_year,
            'is_active': self.is_active,
            'is_primary': self.is_primary,
            'is_frozen': self.is_frozen,
            'daily_limit': self.daily_limit,
            'balance': 0
        }


class Transaction(db.Model):
    __tablename__ = 'transactions'
    
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.String(100), unique=True, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    card_id = db.Column(db.Integer, db.ForeignKey('credit_cards.id'), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    merchant_name = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)
    merchant_city = db.Column(db.String(100))
    merchant_state = db.Column(db.String(50))
    merchant_latitude = db.Column(db.Float)
    merchant_longitude = db.Column(db.Float)
    customer_latitude = db.Column(db.Float)
    customer_longitude = db.Column(db.Float)
    is_fraud_predicted = db.Column(db.Boolean, default=False)
    fraud_probability = db.Column(db.Float, default=0.0)
    fraud_confidence = db.Column(db.String(20))
    status = db.Column(db.String(50), default='pending')
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    card = db.relationship('CreditCard', backref='transactions')
    
    def to_dict(self):
        return {
            'id': self.id,
            'transaction_id': self.transaction_id,
            'amount': self.amount,
            'merchant_name': self.merchant_name,
            'category': self.category,
            'is_fraud_predicted': self.is_fraud_predicted,
            'fraud_probability': round(self.fraud_probability, 4) if self.fraud_probability else 0,
            'fraud_confidence': self.fraud_confidence,
            'status': self.status,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'customer_name': f"{self.customer.first_name} {self.customer.last_name}" if self.customer else None
        }
class LimitChangeRequest(db.Model):
    __tablename__ = 'limit_change_requests'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    card_id = db.Column(db.Integer, db.ForeignKey('credit_cards.id'), nullable=False)
    current_limit = db.Column(db.Float, nullable=False)
    requested_limit = db.Column(db.Float, nullable=False)
    reason = db.Column(db.Text)
    status = db.Column(db.String(20), default='pending')  # pending, approved, rejected
    requested_at = db.Column(db.DateTime, default=datetime.utcnow)
    reviewed_at = db.Column(db.DateTime)
    reviewed_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    admin_notes = db.Column(db.Text)
    
    user = db.relationship('User', foreign_keys=[user_id], backref='limit_requests')
    card = db.relationship('CreditCard', backref='limit_requests')
    reviewer = db.relationship('User', foreign_keys=[reviewed_by])
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': f"{self.user.first_name} {self.user.last_name}" if self.user else None,
            'card_id': self.card_id,
            'card_number': self.card.card_number if self.card else None,
            'current_limit': self.current_limit,
            'requested_limit': self.requested_limit,
            'reason': self.reason,
            'status': self.status,
            'requested_at': self.requested_at.isoformat() if self.requested_at else None,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'reviewed_by': self.reviewed_by,
            'admin_notes': self.admin_notes
        }

class FraudAlert(db.Model):
    __tablename__ = 'fraud_alerts'
    
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.String(100), nullable=False)  # Removed foreign key constraint
    alert_level = db.Column(db.String(20), nullable=False)
    alert_type = db.Column(db.String(50))
    reason = db.Column(db.Text, nullable=False)
    is_resolved = db.Column(db.Boolean, default=False)
    alert_time = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'transaction_id': self.transaction_id,
            'alert_level': self.alert_level,
            'alert_type': self.alert_type,
            'reason': self.reason,
            'is_resolved': self.is_resolved,
            'alert_time': self.alert_time.isoformat() if self.alert_time else None
        }


# ============================================================================
# ONLINE FRAUD DETECTION MODEL
# ============================================================================

class EnhancedOnlineFraudDetectionModel:
    """Model for ONLINE credit card fraud detection with full database integration"""

    def __init__(self):
        self.model = None
        self.scaler = None
        self.feature_names = None
        self.encoders = None
        
    def load_model(self):
        """Load the trained online fraud detection model"""
        try:
            model_path = 'ml_models/online_fraud_detection_model.keras'
            if os.path.exists(model_path):
                self.model = keras.models.load_model(model_path)
                print("✓ Online Fraud Model loaded successfully")
            else:
                print("⚠ Model file not found. Using fallback predictions.")
                return False
            
            scaler_path = 'ml_models/online_scaler.pkl'
            if os.path.exists(scaler_path):
                with open(scaler_path, 'rb') as f:
                    self.scaler = pickle.load(f)
                print("✓ Scaler loaded successfully")
            
            features_path = 'ml_models/online_features.pkl'
            if os.path.exists(features_path):
                with open(features_path, 'rb') as f:
                    self.feature_names = pickle.load(f)
                print("✓ Feature names loaded successfully")
            
            encoders_path = 'ml_models/online_encoders.pkl'
            if os.path.exists(encoders_path):
                with open(encoders_path, 'rb') as f:
                    self.encoders = pickle.load(f)
                print("✓ Encoders loaded successfully")
            
            return True
        except Exception as e:
            print(f"✗ Error loading model: {str(e)}")
            return False
    
    def preprocess_name(self, name):
        """Normalize name for comparison"""
        if not name or pd.isna(name):
            return ""
        name = str(name).upper()
        name = re.sub(r'[^A-Z\s]', '', name)
        name = ' '.join(name.split())
        return name
    
    def calculate_name_similarity(self, name1, name2):
        """Calculate similarity between two names (0-1)"""
        from difflib import SequenceMatcher
        name1 = self.preprocess_name(name1)
        name2 = self.preprocess_name(name2)
        
        if not name1 or not name2:
            return 0.0
        
        return SequenceMatcher(None, name1, name2).ratio()
    
    def extract_name_features(self, cardholder_name, account_holder_name):
        """Extract name matching features"""
        features = {}
        
        similarity = self.calculate_name_similarity(cardholder_name, account_holder_name)
        features['name_similarity'] = similarity
        features['names_exact_match'] = 1 if similarity >= 0.95 else 0
        features['names_mismatch'] = 1 if similarity < 0.5 else 0
        features['names_moderate_mismatch'] = 1 if 0.5 <= similarity < 0.8 else 0
        
        ch_name = self.preprocess_name(cardholder_name)
        acc_name = self.preprocess_name(account_holder_name)
        
        features['name_is_subset'] = 1 if (ch_name in acc_name or acc_name in ch_name) else 0
        len_diff = abs(len(ch_name) - len(acc_name))
        features['name_length_diff'] = min(len_diff / 20, 1.0)
        
        if ch_name and acc_name:
            ch_first = ch_name.split()[0] if ch_name.split() else ""
            acc_first = acc_name.split()[0] if acc_name.split() else ""
            features['first_name_match'] = 1 if ch_first == acc_first else 0
            
            ch_last = ch_name.split()[-1] if ch_name.split() else ""
            acc_last = acc_name.split()[-1] if acc_name.split() else ""
            features['last_name_match'] = 1 if ch_last == acc_last else 0
        else:
            features['first_name_match'] = 0
            features['last_name_match'] = 0
        
        features['empty_cardholder_name'] = 1 if not ch_name else 0
        features['empty_account_name'] = 1 if not acc_name else 0
        
        return features
    
    def get_customer_history_stats(self, user_id, card_id):
        """Get comprehensive customer transaction history from DATABASE"""
        try:
            from collections import Counter
            
            card_transactions = Transaction.query.filter_by(
                user_id=user_id,
                card_id=card_id
            ).order_by(Transaction.timestamp.desc()).limit(100).all()
            
            all_user_transactions = Transaction.query.filter_by(
                user_id=user_id
            ).order_by(Transaction.timestamp.desc()).limit(200).all()
            
            print(f"[DEBUG] User {user_id} history: {len(card_transactions)} transactions on this card, "
                  f"{len(all_user_transactions)} total transactions")
            
            if not card_transactions:
                return self._get_default_stats()
            
            stats = {}
            stats['customer_trans_count'] = len(card_transactions)
            stats['total_user_trans_count'] = len(all_user_transactions)
            
            if card_transactions:
                last_trans = card_transactions[0]
                time_diff = (datetime.utcnow() - last_trans.timestamp).total_seconds()
                stats['time_since_last_trans'] = max(time_diff, 0)
            else:
                stats['time_since_last_trans'] = 86400
            
            amounts = [t.amount for t in card_transactions]
            stats['avg_amount'] = np.mean(amounts) if amounts else 0
            stats['std_amount'] = np.std(amounts) if len(amounts) > 1 else 0
            stats['max_amount'] = max(amounts) if amounts else 0
            stats['min_amount'] = min(amounts) if amounts else 0
            stats['median_amount'] = np.median(amounts) if amounts else 0
            
            fraud_count = sum(1 for t in card_transactions if t.is_fraud_predicted)
            stats['fraud_rate'] = fraud_count / len(card_transactions) if card_transactions else 0
            stats['has_previous_fraud'] = 1 if fraud_count > 0 else 0
            
            categories = [t.category for t in card_transactions if t.category]
            merchants = [t.merchant_name for t in card_transactions if t.merchant_name]
            
            stats['unique_categories'] = len(set(categories)) if categories else 0
            stats['unique_merchants'] = len(set(merchants)) if merchants else 0
            
            if categories:
                most_common_category = Counter(categories).most_common(1)[0][0]
                stats['most_common_category'] = most_common_category
            else:
                stats['most_common_category'] = None
            
            if merchants:
                most_common_merchant = Counter(merchants).most_common(1)[0][0]
                stats['most_common_merchant'] = most_common_merchant
            else:
                stats['most_common_merchant'] = None
            
            hours = [t.timestamp.hour for t in card_transactions if t.timestamp]
            days = [t.timestamp.weekday() for t in card_transactions if t.timestamp]
            
            if hours:
                stats['avg_transaction_hour'] = np.mean(hours)
                stats['common_late_night'] = sum(1 for h in hours if h >= 23 or h <= 4) / len(hours)
            else:
                stats['avg_transaction_hour'] = 12
                stats['common_late_night'] = 0
            
            if days:
                stats['weekend_transaction_rate'] = sum(1 for d in days if d >= 5) / len(days)
            else:
                stats['weekend_transaction_rate'] = 0
            
            states = [t.merchant_state for t in card_transactions if t.merchant_state]
            if states:
                most_common_state = Counter(states).most_common(1)[0][0]
                stats['most_common_state'] = most_common_state
                stats['state_diversity'] = len(set(states))
            else:
                stats['most_common_state'] = None
                stats['state_diversity'] = 0
            
            quick_trans_count = 0
            if len(card_transactions) > 1:
                for i in range(len(card_transactions) - 1):
                    time_diff = (card_transactions[i].timestamp - 
                               card_transactions[i+1].timestamp).total_seconds()
                    if abs(time_diff) < 300:
                        quick_trans_count += 1
            
            stats['quick_transaction_history'] = quick_trans_count
            stats['quick_trans_rate'] = quick_trans_count / max(len(card_transactions) - 1, 1)
            
            if all_user_transactions:
                card_usage_rate = len(card_transactions) / len(all_user_transactions)
                stats['card_usage_rate'] = card_usage_rate
                stats['is_primary_card'] = 1 if card_usage_rate > 0.7 else 0
            else:
                stats['card_usage_rate'] = 0
                stats['is_primary_card'] = 0
            
            print(f"[DEBUG] Customer stats calculated: avg_amount=${stats['avg_amount']:.2f}, "
                  f"fraud_rate={stats['fraud_rate']:.2%}, "
                  f"time_since_last={stats['time_since_last_trans']:.0f}s")
            
            return stats
            
        except Exception as e:
            print(f"[ERROR] Error calculating customer stats: {e}")
            import traceback
            traceback.print_exc()
            return self._get_default_stats()
    
    def _get_default_stats(self):
        """Return default stats for new customers"""
        return {
            'customer_trans_count': 0,
            'total_user_trans_count': 0,
            'time_since_last_trans': 86400,
            'avg_amount': 0,
            'std_amount': 0,
            'max_amount': 0,
            'min_amount': 0,
            'median_amount': 0,
            'fraud_rate': 0,
            'has_previous_fraud': 0,
            'unique_categories': 0,
            'unique_merchants': 0,
            'most_common_category': None,
            'most_common_merchant': None,
            'avg_transaction_hour': 12,
            'common_late_night': 0,
            'weekend_transaction_rate': 0,
            'most_common_state': None,
            'state_diversity': 0,
            'quick_transaction_history': 0,
            'quick_trans_rate': 0,
            'card_usage_rate': 0,
            'is_primary_card': 0
        }
    
    def get_category_risk_from_db(self, category):
        """Calculate real-time category risk from database"""
        try:
            category_fraud = Transaction.query.filter_by(
                category=category,
                is_fraud_predicted=True
            ).count()
            
            category_total = Transaction.query.filter_by(category=category).count()
            
            if category_total > 0:
                return category_fraud / category_total
            return 0.01
        except:
            return 0.01
    
    def get_merchant_risk_from_db(self, merchant_name):
        """Calculate real-time merchant risk from database"""
        try:
            merchant_fraud = Transaction.query.filter_by(
                merchant_name=merchant_name,
                is_fraud_predicted=True
            ).count()
            
            merchant_total = Transaction.query.filter_by(
                merchant_name=merchant_name
            ).count()
            
            if merchant_total > 0:
                return merchant_fraud / merchant_total
            return 0.01
        except:
            return 0.01
    
    def get_state_risk_from_db(self, state):
        """Calculate real-time state risk from database"""
        try:
            state_fraud = db.session.query(Transaction).join(User).filter(
                User.state == state,
                Transaction.is_fraud_predicted == True
            ).count()
            
            state_total = db.session.query(Transaction).join(User).filter(
                User.state == state
            ).count()
            
            if state_total > 0:
                return state_fraud / state_total
            return 0.01
        except:
            return 0.01
    
    def preprocess_online_transaction(self, transaction_data, user, card):
        """Preprocess transaction for ONLINE fraud detection with FULL database integration"""
        try:
            timestamp = transaction_data.get('timestamp')
            if timestamp:
                try:
                    trans_time = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
                except:
                    trans_time = datetime.now()
            else:
                trans_time = datetime.now()
            
            amount = float(transaction_data.get('amount', 0))
            merchant_name = transaction_data.get('merchant', 'Unknown')
            category = transaction_data.get('category', 'misc_net')
            
            customer_stats = self.get_customer_history_stats(user.id, card.id)
            
            account_holder_name = f"{user.first_name} {user.last_name}"
            cardholder_name = card.cardholder_name
            
            name_features = self.extract_name_features(cardholder_name, account_holder_name)
            
            print(f"[NAME CHECK] Account: '{account_holder_name}' vs Card: '{cardholder_name}' "
                  f"= Similarity: {name_features['name_similarity']:.2f}")
            
            features = {
                'amt': amount,
                'amt_log': np.log1p(amount),
                'amt_squared': amount ** 2,
                'amt_sqrt': np.sqrt(amount),
                'is_small_amount': 1 if amount < 10 else 0,
                'is_medium_amount': 1 if 10 <= amount < 100 else 0,
                'is_large_amount': 1 if 100 <= amount < 500 else 0,
                'is_very_large_amount': 1 if amount >= 500 else 0,
            }
            if customer_stats['avg_amount'] > 0:
                amt_ratio = amount / customer_stats['avg_amount']
                features['amt_vs_customer_avg'] = min(amt_ratio, 10.0)  
                features['amt_deviation'] = abs(amount - customer_stats['avg_amount'])
                
              
                features['is_extreme_amount'] = 1 if amt_ratio > 5.0 else 0 
                features['is_massive_amount'] = 1 if amt_ratio > 10.0 else 0  
                features['is_suspicious_spike'] = 1 if amt_ratio > 20.0 else 0  
                
                # NEW: Add statistical deviation features
                if customer_stats['std_amount'] > 0:
                    z_score = (amount - customer_stats['avg_amount']) / customer_stats['std_amount']
                    features['amount_z_score'] = min(max(z_score, -5), 5)  # Cap between -5 and 5
                    features['is_statistical_outlier'] = 1 if abs(z_score) > 3 else 0  # 3 standard deviations
                else:
                    features['amount_z_score'] = 0
                    features['is_statistical_outlier'] = 0
                
                # NEW: Compare with max historical amount
                if customer_stats['max_amount'] > 0:
                    features['amt_vs_max_historical'] = min(amount / customer_stats['max_amount'], 5.0)
                    features['exceeds_max_historical'] = 1 if amount > customer_stats['max_amount'] * 1.5 else 0
                else:
                    features['amt_vs_max_historical'] = 1.0
                    features['exceeds_max_historical'] = 1
            else:
                # New customer - be more cautious with large amounts
                features['amt_vs_customer_avg'] = 1.0
                features['amt_deviation'] = 0
                features['is_extreme_amount'] = 1 if amount > 1000 else 0
                features['is_massive_amount'] = 1 if amount > 5000 else 0
                features['is_suspicious_spike'] = 1 if amount > 10000 else 0
                features['amount_z_score'] = 0
                features['is_statistical_outlier'] = 1 if amount > 5000 else 0
                features['amt_vs_max_historical'] = 1.0
                features['exceeds_max_historical'] = 1
            features.update(name_features)
            
            features['trans_hour'] = trans_time.hour
            features['trans_day'] = trans_time.day
            features['trans_month'] = trans_time.month
            features['trans_dayofweek'] = trans_time.weekday()
            features['is_weekend'] = 1 if trans_time.weekday() >= 5 else 0
            features['is_late_night'] = 1 if (trans_time.hour >= 23 or trans_time.hour <= 4) else 0
            features['is_early_morning'] = 1 if (5 <= trans_time.hour <= 7) else 0
            features['is_business_hours'] = 1 if (9 <= trans_time.hour <= 17) else 0
            
            if user.date_of_birth:
                try:
                    age = (datetime.now().date() - user.date_of_birth).days / 365.25
                except:
                    age = 35
            else:
                age = 35
            
            features['age'] = age
            features['is_young_customer'] = 1 if age < 25 else 0
            features['is_senior_customer'] = 1 if age > 65 else 0
            features['gender_encoded'] = 0  # Placeholder value
            
            card_number = str(card.card_number).replace('*', '').replace(' ', '')
            if card_number:
                features['cc_last_digit'] = int(card_number[-1]) if card_number[-1].isdigit() else 0
                features['cc_first_digit'] = int(card_number[0]) if card_number[0].isdigit() else 4
            else:
                features['cc_last_digit'] = 0
                features['cc_first_digit'] = 4
            
            features['category_encoded'] = hash(category) % 50
            features['category_risk_score'] = self.get_category_risk_from_db(category)
            
            features['merchant_encoded'] = hash(merchant_name) % 1000
            features['merchant_risk_score'] = self.get_merchant_risk_from_db(merchant_name)
            
            print(f"[RISK SCORES] Category: {features['category_risk_score']:.3f}, "
                  f"Merchant: {features['merchant_risk_score']:.3f}")
            
            features['customer_trans_count'] = customer_stats['customer_trans_count']
            features['time_since_last_trans'] = customer_stats['time_since_last_trans']
            features['is_quick_transaction'] = 1 if customer_stats['time_since_last_trans'] < 300 else 0
            
            if customer_stats['avg_amount'] > 0:
                features['amt_vs_customer_avg'] = amount / customer_stats['avg_amount']
                features['amt_deviation'] = abs(amount - customer_stats['avg_amount'])
            else:
                features['amt_vs_customer_avg'] = 1.0
                features['amt_deviation'] = 0
            
            print(f"[VELOCITY] Transactions: {features['customer_trans_count']}, "
                  f"Time since last: {features['time_since_last_trans']:.0f}s, "
                  f"Amount vs avg: {features['amt_vs_customer_avg']:.2f}x")
            
            features['state_encoded'] = hash(user.state or 'CA') % 50
            features['state_risk_score'] = self.get_state_risk_from_db(user.state)
            
            features['job_encoded'] = hash(getattr(user, 'job', 'Unknown')) % 100
            
            df = pd.DataFrame([features])
            
            if self.feature_names:
                for feature in self.feature_names:
                    if feature not in df.columns:
                        df[feature] = 0
                df = df[self.feature_names]
            
            return df, features
            
        except Exception as e:
            print(f"[ERROR] Error in preprocessing: {str(e)}")
            import traceback
            traceback.print_exc()
            raise
    
    def predict(self, transaction_data, user, card):
        """Predict fraud probability with HYBRID approach: ML + Business Rules"""
        try:
            # First, run the ML model prediction
            ml_prediction = self._ml_predict(transaction_data, user, card)
            
            # Then, run business rules to catch what ML misses
            rule_prediction = self._rule_based_predict(transaction_data, user, card)
            
            # HYBRID: Take the MAXIMUM of ML and rule-based predictions
            # This ensures we catch fraud that either system detects
            final_probability = max(ml_prediction['fraud_probability'], rule_prediction['fraud_probability'])
            is_fraud = final_probability > 0.5
            
            # Combine risk factors from both systems
            all_risk_factors = list(set(ml_prediction.get('risk_factors', []) + rule_prediction.get('risk_factors', [])))
            
            # Determine confidence
            if final_probability > 0.9 or final_probability < 0.1:
                confidence = "high"
            elif final_probability > 0.75 or final_probability < 0.25:
                confidence = "medium"
            else:
                confidence = "low"
            
            # Determine which system triggered the alert
            if rule_prediction['fraud_probability'] > ml_prediction['fraud_probability']:
                method = 'hybrid_rule_based'
                print(f"[HYBRID] Rule-based system overriding ML: {rule_prediction['fraud_probability']:.2%} > {ml_prediction['fraud_probability']:.2%}")
            elif ml_prediction['fraud_probability'] > 0:
                method = 'hybrid_ml_model'
            else:
                method = 'hybrid_combined'
            
            result = {
                'is_fraud': bool(is_fraud),
                'fraud_probability': float(final_probability),
                'confidence': confidence,
                'method': method,
                'risk_factors': all_risk_factors,
                'features_used': ml_prediction.get('features_used', {}),
                'ml_score': ml_prediction['fraud_probability'],
                'rule_score': rule_prediction['fraud_probability']
            }
            
            print(f"[HYBRID PREDICTION] ML: {ml_prediction['fraud_probability']:.2%}, Rules: {rule_prediction['fraud_probability']:.2%}, Final: {final_probability:.2%}")
            print(f"[PREDICTION] Fraud: {is_fraud}, Probability: {final_probability:.2%}, Confidence: {confidence}")
            print(f"[RISK FACTORS] {', '.join(all_risk_factors) if all_risk_factors else 'None'}")
            
            return result
            
        except Exception as e:
            print(f"[ERROR] Error in prediction: {str(e)}")
            import traceback
            traceback.print_exc()
            return self._fallback_prediction(transaction_data, user, card)


    def _ml_predict(self, transaction_data, user, card):
        """Original ML model prediction"""
        try:
            if not self.model or not self.scaler:
                return {'fraud_probability': 0.0, 'risk_factors': [], 'features_used': {}}
            
            features_df, feature_dict = self.preprocess_online_transaction(
                transaction_data, user, card
            )
            
            features_scaled = self.scaler.transform(features_df)
            features_reshaped = features_scaled.reshape(1, 1, features_scaled.shape[1])
            
            fraud_probability = float(self.model.predict(features_reshaped, verbose=0)[0][0])
            
            risk_factors = self._identify_risk_factors(feature_dict, fraud_probability)
            
            return {
                'fraud_probability': fraud_probability,
                'risk_factors': risk_factors,
                'features_used': {
                    'name_similarity': feature_dict.get('name_similarity', 0),
                    'amount_vs_avg': feature_dict.get('amt_vs_customer_avg', 1),
                    'time_since_last': feature_dict.get('time_since_last_trans', 0),
                    'transaction_count': feature_dict.get('customer_trans_count', 0),
                    'is_late_night': feature_dict.get('is_late_night', 0),
                    'category_risk': feature_dict.get('category_risk_score', 0),
                }
            }
        except Exception as e:
            print(f"[ERROR] ML prediction failed: {str(e)}")
            return {'fraud_probability': 0.0, 'risk_factors': [], 'features_used': {}}

    def _rule_based_predict(self, transaction_data, user, card):
        """Business rules to catch extreme cases the ML model misses"""
        amount = float(transaction_data.get('amount', 0))
        hour = datetime.now().hour
        
        risk_score = 0.0
        risk_factors = []
        
        # Get customer history
        customer_stats = self.get_customer_history_stats(user.id, card.id)
        
        # RULE 1: Name mismatch (CRITICAL)
        account_name = f"{user.first_name} {user.last_name}"
        card_name = card.cardholder_name
        name_sim = self.calculate_name_similarity(card_name, account_name)
        
        if name_sim < 0.3:
            risk_score += 0.6
            risk_factors.append(f"🚨 CRITICAL: Name mismatch (similarity: {name_sim:.0%})")
        elif name_sim < 0.5:
            risk_score += 0.4
            risk_factors.append(f"⚠️ Name mismatch detected (similarity: {name_sim:.0%})")
        elif name_sim < 0.7:
            risk_score += 0.2
            risk_factors.append(f"⚠️ Names partially different (similarity: {name_sim:.0%})")
        
        # RULE 2: Extreme amount deviation (THIS IS THE KEY FIX!)
        if customer_stats['avg_amount'] > 0:
            amt_ratio = amount / customer_stats['avg_amount']
            
            # Very aggressive rules for extreme deviations
            if amt_ratio > 100:  # 100x above average
                risk_score += 0.8
                risk_factors.append(f"🚨 CRITICAL: Amount {amt_ratio:.0f}x above average (${amount:,.2f})")
            elif amt_ratio > 50:  # 50x above average
                risk_score += 0.7
                risk_factors.append(f"🚨 EXTREME: Amount {amt_ratio:.0f}x above average (${amount:,.2f})")
            elif amt_ratio > 20:  # 20x above average
                risk_score += 0.6
                risk_factors.append(f"🚨 WARNING: Amount {amt_ratio:.0f}x above average (${amount:,.2f})")
            elif amt_ratio > 10:  # 10x above average
                risk_score += 0.5
                risk_factors.append(f"⚠️ Very high amount: {amt_ratio:.0f}x above average (${amount:,.2f})")
            elif amt_ratio > 5:  # 5x above average
                risk_score += 0.3
                risk_factors.append(f"⚠️ High amount: {amt_ratio:.1f}x above average (${amount:,.2f})")
            
            # Check against maximum historical amount
            if amount > customer_stats['max_amount'] * 3 and customer_stats['max_amount'] > 0:
                risk_score += 0.3
                risk_factors.append(f"⚠️ Amount 3x higher than historical maximum")
            
            # Statistical outlier check
            if customer_stats['std_amount'] > 0:
                z_score = (amount - customer_stats['avg_amount']) / customer_stats['std_amount']
                if abs(z_score) > 10:
                    risk_score += 0.4
                    risk_factors.append(f"⚠️ Extreme statistical outlier (z-score: {z_score:.1f})")
                elif abs(z_score) > 5:
                    risk_score += 0.2
                    risk_factors.append(f"⚠️ Statistical outlier (z-score: {z_score:.1f})")
        
        # RULE 3: Large absolute amounts for new/small customers
        if customer_stats['customer_trans_count'] < 5:
            if amount > 5000:
                risk_score += 0.5
                risk_factors.append(f"⚠️ New customer with very large transaction (${amount:,.2f})")
            elif amount > 2000:
                risk_score += 0.3
                risk_factors.append(f"⚠️ New customer with large transaction (${amount:,.2f})")
        
        # RULE 4: Large amounts + late night
        if (hour >= 23 or hour <= 4):
            if amount > 1000:
                risk_score += 0.3
                risk_factors.append(f"⚠️ Large late-night transaction (${amount:,.2f} at {hour}:00)")
            else:
                risk_score += 0.15
                risk_factors.append(f"⚠️ Late night transaction ({hour}:00)")
        
        # RULE 5: Velocity - multiple transactions quickly
        if customer_stats['time_since_last_trans'] < 300:  # Less than 5 minutes
            risk_score += 0.25
            time_min = customer_stats['time_since_last_trans'] / 60
            risk_factors.append(f"⚠️ Quick succession ({time_min:.1f} minutes since last)")
            
            # Even worse if also large amount
            if amount > customer_stats['avg_amount'] * 2:
                risk_score += 0.15
                risk_factors.append(f"⚠️ Large amount + quick succession")
        
        # RULE 6: First-time large purchase
        if customer_stats['customer_trans_count'] == 0 and amount > 1000:
            risk_score += 0.4
            risk_factors.append(f"⚠️ First transaction is very large (${amount:,.2f})")
        
        # RULE 7: Exceeds daily limit (should be caught elsewhere, but double-check)
        if amount > card.daily_limit:
            risk_score += 0.5
            risk_factors.append(f"⚠️ Amount exceeds daily limit")
        
        # Cap probability at 0.95
        probability = min(risk_score, 0.95)
        
        return {
            'fraud_probability': probability,
            'risk_factors': risk_factors
        }
       
    def _identify_risk_factors(self, features, fraud_probability):
        """Identify specific risk factors"""
        risk_factors = []
        
        if features.get('names_mismatch', 0) == 1:
            similarity = features.get('name_similarity', 0)
            risk_factors.append(f"Name mismatch detected (similarity: {similarity:.0%})")
        elif features.get('names_moderate_mismatch', 0) == 1:
            similarity = features.get('name_similarity', 0)
            risk_factors.append(f"Names partially different (similarity: {similarity:.0%})")
        
        if features.get('is_late_night', 0) == 1:
            hour = features.get('trans_hour', 0)
            risk_factors.append(f"Late night transaction ({hour}:00)")
        
        if features.get('is_quick_transaction', 0) == 1:
            time_since = features.get('time_since_last_trans', 0)
            risk_factors.append(f"Quick succession ({int(time_since)}s since last)")
        
        amt_vs_avg = features.get('amt_vs_customer_avg', 1)
        amount = features.get('amt', 0)
        
        if features.get('is_suspicious_spike', 0) == 1:
            risk_factors.append(f"CRITICAL: Amount {amt_vs_avg:.0f}x above customer average (${amount:,.2f})")
        elif features.get('is_massive_amount', 0) == 1:
            risk_factors.append(f"WARNING: Amount {amt_vs_avg:.0f}x above customer average (${amount:,.2f})")
        elif features.get('is_extreme_amount', 0) == 1:
            risk_factors.append(f"Large amount deviation: {amt_vs_avg:.1f}x above average")
        elif amt_vs_avg > 3:
            risk_factors.append(f"Amount {amt_vs_avg:.1f}x above customer average")
            
        if features.get('is_statistical_outlier', 0) == 1:
            z_score = features.get('amount_z_score', 0)
            risk_factors.append(f"Statistical outlier (z-score: {z_score:.1f})")
        
        if features.get('exceeds_max_historical', 0) == 1:
            risk_factors.append("Exceeds maximum historical transaction amount")
            
        cat_risk = features.get('category_risk_score', 0)
        if cat_risk > 0.05:
            risk_factors.append(f"High-risk category (fraud rate: {cat_risk:.1%})")
        
        merch_risk = features.get('merchant_risk_score', 0)
        if merch_risk > 0.05:
            risk_factors.append(f"High-risk merchant (fraud rate: {merch_risk:.1%})")
        
        if features.get('is_weekend', 0) == 1 and fraud_probability > 0.6:
            risk_factors.append("Weekend transaction")
        
        if features.get('customer_trans_count', 0) < 3:
            risk_factors.append("Limited transaction history")
        
        return risk_factors
    
    def _fallback_prediction(self, transaction_data, user, card):
        """Fallback prediction when model is not available"""
        amount = float(transaction_data.get('amount', 0))
        hour = datetime.now().hour
        
        risk_score = 0
        risk_factors = []
        
        # Name check
        account_name = f"{user.first_name} {user.last_name}"
        card_name = card.cardholder_name
        name_sim = self.calculate_name_similarity(card_name, account_name)
        
        if name_sim < 0.5:
            risk_score += 0.4
            risk_factors.append(f"Name mismatch (similarity: {name_sim:.0%})")
        
        # ENHANCED: Better amount checking
        customer_stats = self.get_customer_history_stats(user.id, card.id)
        
        if customer_stats['avg_amount'] > 0:
            amt_ratio = amount / customer_stats['avg_amount']
            
            if amt_ratio > 20:  # 20x above average
                risk_score += 0.5
                risk_factors.append(f"Extremely suspicious amount ({amt_ratio:.0f}x above average)")
            elif amt_ratio > 10:  # 10x above average
                risk_score += 0.4
                risk_factors.append(f"Very large amount ({amt_ratio:.0f}x above average)")
            elif amt_ratio > 5:  # 5x above average
                risk_score += 0.3
                risk_factors.append(f"Large amount ({amt_ratio:.0f}x above average)")
        elif amount > 5000:  # New customer with large transaction
            risk_score += 0.4
            risk_factors.append(f"Large amount for new customer (${amount:.2f})")
        
        # Late night check
        if hour >= 23 or hour <= 4:
            risk_score += 0.2
            risk_factors.append(f"Late night transaction ({hour}:00)")
        
        # Quick transaction check
        if customer_stats['time_since_last_trans'] < 300:  # Less than 5 minutes
            risk_score += 0.2
            risk_factors.append(f"Quick succession ({customer_stats['time_since_last_trans']:.0f}s since last)")
        
        probability = min(risk_score, 0.95)
        is_fraud = probability > 0.5
        
        return {
            'is_fraud': bool(is_fraud),
            'fraud_probability': float(probability),
            'confidence': 'low',
            'method': 'fallback_rules',
            'risk_factors': risk_factors
        }

# Initialize ML model
fraud_model = EnhancedOnlineFraudDetectionModel()

# ============================================================================
# AUTHENTICATION & OTHER ROUTES (Keep your existing routes)
# ============================================================================

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        try:
            user_id = int(token.replace('Bearer ', ''))
            current_user = User.query.get(user_id)
            if not current_user:
                return jsonify({'error': 'Invalid token'}), 401
        except:
            return jsonify({'error': 'Invalid token'}), 401
        return f(current_user, *args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(current_user, *args, **kwargs):
        if current_user.role != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return f(current_user, *args, **kwargs)
    return decorated


@app.route('/api/auth/register', methods=['POST'])
def register():
    try:
        data = request.json
        
        if User.query.filter_by(username=data['username']).first():
            return jsonify({'error': 'Username already exists'}), 400
        
        if User.query.filter_by(email=data['email']).first():
            return jsonify({'error': 'Email already exists'}), 400
        
        user = User(
            username=data['username'],
            email=data['email'],
            first_name=data.get('first_name'),
            last_name=data.get('last_name'),
            phone=data.get('phone'),
            city=data.get('city'),
            state=data.get('state'),
            zip_code=data.get('zip_code'),
            street_address=data.get('address'),
            role='buyer',
            is_verified=True
        )
        user.set_password(data['password'])
        
        db.session.add(user)
        db.session.commit()
        
        return jsonify({
            'message': 'User registered successfully',
            'user': user.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/auth/login', methods=['POST'])
def login():
    try:
        data = request.json
        user = User.query.filter_by(username=data['username']).first()
        
        if not user or not user.check_password(data['password']):
            return jsonify({'error': 'Invalid credentials'}), 401
        
        if not user.is_active:
            return jsonify({'error': 'Account is inactive'}), 403
        
        user.last_login = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'message': 'Login successful',
            'token': str(user.id),
            'user': user.to_dict()
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/customer/cards', methods=['GET'])
@token_required
def get_user_cards(current_user):
    try:
        cards = CreditCard.query.filter_by(user_id=current_user.id).all()
        return jsonify({'cards': [card.to_dict() for card in cards]}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/customer/transactions', methods=['GET'])
@token_required
def get_user_transactions(current_user):
    try:
        limit = request.args.get('limit', 50, type=int)
        transactions = Transaction.query.filter_by(user_id=current_user.id)\
                                       .order_by(Transaction.timestamp.desc())\
                                       .limit(limit).all()
        return jsonify({'transactions': [t.to_dict() for t in transactions]}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/customer/cards/add', methods=['POST'])
@token_required
def add_user_card(current_user):
    try:
        data = request.json
        
        required_fields = ['card_number', 'card_number_hash', 'cardholder_name', 'expiry_month', 'expiry_year', 'card_type']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        new_card = CreditCard(
            user_id=current_user.id,
            card_number=data['card_number'],
            card_number_hash=data['card_number_hash'],
            cardholder_name=data['cardholder_name'],
            expiry_month=data['expiry_month'],
            expiry_year=data['expiry_year'],
            card_type=data['card_type'],
            card_brand=data.get('card_brand', data['card_type']),
            is_primary=data.get('is_primary', False),
            is_active=True,
            is_frozen=False,
            daily_limit=data.get('daily_limit', 150000.00),
            monthly_limit=data.get('monthly_limit', 500000.00)
        )
        
        if new_card.is_primary:
            CreditCard.query.filter_by(user_id=current_user.id, is_primary=True).update({'is_primary': False})
        
        db.session.add(new_card)
        db.session.commit()
        
        return jsonify({
            'message': 'Card added successfully',
            'card': new_card.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ============================================================================
# MAIN TRANSACTION PREDICTION ROUTE - UPDATED FOR ONLINE MODEL
# ============================================================================

@app.route('/api/transaction/predict', methods=['POST'])
def predict_transaction():
    """Process and predict ONLINE transaction fraud with FULL database integration"""
    try:
        transaction_data = request.json
        
        print(f"[DEBUG] Received transaction data: {transaction_data}")
        
        # Validate required fields
        required_fields = ['amount', 'merchant', 'category', 'customer_id', 'card_id']
        for field in required_fields:
            if field not in transaction_data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Generate transaction ID
        transaction_id = f"TXN{datetime.now().strftime('%Y%m%d%H%M%S')}{secrets.token_hex(3)}"
        
        # Get user and card FROM DATABASE
        user_id = int(transaction_data.get('customer_id'))
        card_id = int(transaction_data.get('card_id'))
        
        user = User.query.get(user_id)
        card = CreditCard.query.get(card_id)
        
        if not user:
            print(f"[ERROR] User not found: {user_id}")
            return jsonify({'error': f'User not found with ID: {user_id}'}), 404
        
        if not card:
            print(f"[ERROR] Card not found: {card_id}")
            return jsonify({'error': f'Card not found with ID: {card_id}'}), 404
        
        # Verify card belongs to user
        if card.user_id != user.id:
            return jsonify({'error': 'Card does not belong to user'}), 403
        
        # Check if card is frozen
        if card.is_frozen:
            return jsonify({'error': 'Card is frozen'}), 403
        
        # Check daily limit
        today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        today_transactions = Transaction.query.filter(
            Transaction.card_id == card_id,
            Transaction.timestamp >= today_start,
            Transaction.status == 'approved'
        ).all()
        
        today_total = sum(t.amount for t in today_transactions)
        amount = float(transaction_data['amount'])
        
        if today_total + amount > card.daily_limit:
            return jsonify({
                'error': 'Daily limit exceeded',
                'daily_limit': card.daily_limit,
                'spent_today': today_total,
                'remaining': card.daily_limit - today_total
            }), 400
        
        print(f"[DEBUG] Getting fraud prediction for user {user.username} with card {card.cardholder_name}...")
        print(f"[NAME COMPARISON] Account: {user.first_name} {user.last_name} vs Card: {card.cardholder_name}")
        
        # Get system settings for thresholds
        settings = SystemSettings.query.first()
        fraud_threshold = settings.fraud_threshold if settings else 0.7
        auto_block_threshold = settings.auto_block_threshold if settings else 0.9
        
        # ================================================================
        # RUN FRAUD DETECTION WITH FULL DATABASE INTEGRATION
        # This now uses comprehensive customer history from database!
        # ================================================================
        try:
            prediction = fraud_model.predict(transaction_data, user, card)
            print(f"[DEBUG] Prediction result: {prediction}")
        except Exception as pred_error:
            print(f"[ERROR] Prediction failed: {str(pred_error)}")
            import traceback
            traceback.print_exc()
            # Use fallback
            prediction = {
                'is_fraud': False,
                'fraud_probability': 0.15,
                'confidence': 'low',
                'method': 'error_fallback',
                'risk_factors': []
            }
        
        # Determine transaction status using dynamic thresholds
        if prediction['is_fraud'] and prediction['fraud_probability'] >= auto_block_threshold:
            status = 'declined'
            print(f"[AUTO-BLOCK] Transaction auto-blocked (probability: {prediction['fraud_probability']:.2%})")
        elif prediction['fraud_probability'] >= fraud_threshold:
            status = 'under_review'
            print(f"[UNDER REVIEW] Transaction flagged for review (probability: {prediction['fraud_probability']:.2%})")
        else:
            status = 'approved'
            print(f"[APPROVED] Transaction approved (probability: {prediction['fraud_probability']:.2%})")
        
        print(f"[DEBUG] Transaction status: {status} (thresholds: fraud={fraud_threshold}, block={auto_block_threshold})")
        
        # ================================================================
        # CREATE TRANSACTION RECORD WITH ALL DETAILS
        # ================================================================
        transaction = Transaction(
            transaction_id=transaction_id,
            user_id=user_id,
            card_id=card_id,
            amount=amount,
            merchant_name=transaction_data['merchant'],
            category=transaction_data['category'],
            merchant_city=transaction_data.get('city', user.city),
            merchant_state=transaction_data.get('state', user.state),
            is_fraud_predicted=prediction['is_fraud'],
            fraud_probability=prediction['fraud_probability'],
            fraud_confidence=prediction['confidence'],
            status=status,
            timestamp=datetime.now()
        )
        
        db.session.add(transaction)
        
        # ================================================================
        # CREATE FRAUD ALERT IF HIGH RISK
        # ================================================================
        if prediction['is_fraud'] and prediction['fraud_probability'] >= fraud_threshold:
            # Determine alert level
            if prediction['fraud_probability'] >= 0.9:
                alert_level = 'critical'
            elif prediction['fraud_probability'] >= 0.7:
                alert_level = 'high'
            else:
                alert_level = 'medium'
            
            # Build comprehensive alert reason
            alert_reason = f"Fraud probability: {prediction['fraud_probability']:.1%}. "
            if prediction.get('risk_factors'):
                alert_reason += "Risk factors: " + "; ".join(prediction['risk_factors'])
            else:
                alert_reason += "Multiple suspicious indicators detected."
            
            alert = FraudAlert(
                transaction_id=transaction_id,
                alert_level=alert_level,
                alert_type='ml_fraud_detection',
                reason=alert_reason
            )
            db.session.add(alert)
            print(f"[ALERT CREATED] {alert_level.upper()} alert for transaction {transaction_id}")
        
        db.session.commit()
        print(f"[DEBUG] Transaction saved: {transaction_id}")
        
        # Calculate remaining daily limit
        daily_limit_remaining = card.daily_limit - (today_total + amount if status == 'approved' else today_total)
        
        # ================================================================
        # BUILD COMPREHENSIVE RESPONSE
        # ================================================================
        response = {
            'transaction_id': transaction_id,
            'prediction': {
                'is_fraud': prediction['is_fraud'],
                'fraud_probability': prediction['fraud_probability'],
                'confidence': prediction['confidence'],
                'method': prediction.get('method', 'ml_model'),
                'risk_factors': prediction.get('risk_factors', [])
            },
            'status': status,
            'daily_limit_remaining': daily_limit_remaining,
            'message': _get_status_message(status, prediction),
            'details': {
                'account_holder': f"{user.first_name} {user.last_name}",
                'cardholder_name': card.cardholder_name,
                'name_match': prediction.get('features_used', {}).get('name_similarity', 0) >= 0.95,
                'amount': amount,
                'merchant': transaction_data['merchant'],
                'category': transaction_data['category'],
                'timestamp': datetime.now().isoformat()
            }
        }
        
        return jsonify(response), 200
        
    except ValueError as ve:
        db.session.rollback()
        print(f"[ERROR] ValueError: {str(ve)}")
        return jsonify({'error': f'Invalid data format: {str(ve)}'}), 400
    except Exception as e:
        db.session.rollback()
        print(f"[ERROR] Transaction error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Internal server error: {str(e)}'}), 500
    
def _get_status_message(status, prediction):
    """Generate user-friendly status message"""
    if status == 'approved':
        return 'Transaction approved successfully'
    elif status == 'under_review':
        risk_factors = prediction.get('risk_factors', [])
        if risk_factors:
            return f'Transaction flagged for review. Reasons: {"; ".join(risk_factors[:2])}'
        return 'Transaction requires additional verification'
    elif status == 'declined':
        return 'Transaction declined due to high fraud risk'
    return 'Transaction processed'

@app.route('/api/customer/cards/<int:card_id>/freeze', methods=['POST'])
@token_required
def toggle_freeze_card(current_user, card_id):
    """Freeze or unfreeze a credit card"""
    try:
        data = request.json
        card = CreditCard.query.get(card_id)
        
        if not card:
            return jsonify({'error': 'Card not found'}), 404
        
        # Verify card belongs to user
        if card.user_id != current_user.id:
            return jsonify({'error': 'Unauthorized'}), 403
        
        # Update freeze status
        card.is_frozen = data.get('is_frozen', False)
        db.session.commit()
        
        return jsonify({
            'message': 'Card status updated successfully',
            'card': card.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/model/status', methods=['GET'])
def check_model_status():
    """Check if ML model is properly loaded"""
    status = {
        'model_loaded': fraud_model.model is not None,
        'scaler_loaded': fraud_model.scaler is not None,
        'feature_names_loaded': fraud_model.feature_names is not None,
        'encoders_loaded': fraud_model.encoders is not None,
        'feature_count': len(fraud_model.feature_names) if fraud_model.feature_names else 0,
    }
    
    # Check if model files exist
    import os
    file_checks = {
        'model_file': os.path.exists('ml_models/online_fraud_detection_model.keras'),
        'scaler_file': os.path.exists('ml_models/online_scaler.pkl'),
        'features_file': os.path.exists('ml_models/online_features.pkl'),
        'encoders_file': os.path.exists('ml_models/online_encoders.pkl'),
    }
    
    status['files_exist'] = file_checks
    status['all_ready'] = all([
        status['model_loaded'],
        status['scaler_loaded'],
        status['feature_names_loaded'],
        status['encoders_loaded']
    ])
    
    return jsonify(status), 200

# ============================================================================
# ENHANCED ADMIN ROUTES - User Management & Card Controls
# ============================================================================

@app.route('/api/admin/users/<int:user_id>/cards', methods=['GET'])
@token_required
@admin_required
def get_user_cards_admin(current_user, user_id):
    """Get all cards for a specific user (admin only)"""
    try:
        user = User.query.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        cards = CreditCard.query.filter_by(user_id=user_id).all()
        
        # Add transaction statistics for each card
        cards_data = []
        for card in cards:
            # Calculate daily spending
            today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
            today_transactions = Transaction.query.filter(
                Transaction.card_id == card.id,
                Transaction.timestamp >= today_start,
                Transaction.status == 'approved'
            ).all()
            daily_spent = sum(t.amount for t in today_transactions)
            
            # Calculate total transactions
            total_transactions = Transaction.query.filter_by(card_id=card.id).count()
            
            card_dict = card.to_dict()
            card_dict['daily_spent'] = daily_spent
            card_dict['daily_remaining'] = card.daily_limit - daily_spent
            card_dict['total_transactions'] = total_transactions
            card_dict['user_name'] = f"{user.first_name} {user.last_name}" if user.first_name else user.username
            
            cards_data.append(card_dict)
        
        return jsonify({
            'cards': cards_data,
            'count': len(cards_data),
            'user': {
                'id': user.id,
                'name': f"{user.first_name} {user.last_name}" if user.first_name else user.username,
                'email': user.email
            }
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    

@app.route('/api/admin/cards/<int:card_id>/freeze', methods=['POST'])
@token_required
@admin_required
def admin_freeze_card(current_user, card_id):
    """Admin can freeze/unfreeze any card"""
    try:
        data = request.json
        card = CreditCard.query.get(card_id)
        
        if not card:
            return jsonify({'error': 'Card not found'}), 404
        
        card.is_frozen = data.get('is_frozen', False)
        db.session.commit()
        
        # Log the admin action
        action = 'frozen' if card.is_frozen else 'unfrozen'
        print(f"[ADMIN ACTION] Admin {current_user.username} {action} card {card.id} for user {card.user_id}")
        
        return jsonify({
            'message': f'Card {action} successfully',
            'card': card.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/cards', methods=['GET'])
@token_required
@admin_required
def get_all_cards_admin(current_user):
    """Get all credit cards in the system (admin only)"""
    try:
        cards = CreditCard.query.all()
        
        cards_data = []
        for card in cards:
            user = User.query.get(card.user_id)
            
            # Calculate daily spending
            today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
            today_transactions = Transaction.query.filter(
                Transaction.card_id == card.id,
                Transaction.timestamp >= today_start,
                Transaction.status == 'approved'
            ).all()
            daily_spent = sum(t.amount for t in today_transactions)
            
            card_dict = card.to_dict()
            card_dict['user_name'] = f"{user.first_name} {user.last_name}" if user and user.first_name else (user.username if user else 'Unknown')
            card_dict['user_email'] = user.email if user else 'N/A'
            card_dict['daily_spent'] = daily_spent
            card_dict['daily_remaining'] = card.daily_limit - daily_spent
            
            cards_data.append(card_dict)
        
        return jsonify({
            'cards': cards_data,
            'count': len(cards_data)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/limit-requests/<int:request_id>/approve', methods=['POST'])
@token_required
@admin_required
def approve_limit_request_fixed(current_user, request_id):
    """Approve a limit change request"""
    try:
        limit_request = LimitChangeRequest.query.get(request_id)
        
        if not limit_request:
            return jsonify({'error': 'Request not found'}), 404
        
        if limit_request.status != 'pending':
            return jsonify({'error': 'Request already processed'}), 400
        
        # Update the card's daily limit
        card = CreditCard.query.get(limit_request.card_id)
        if card:
            old_limit = card.daily_limit
            card.daily_limit = limit_request.requested_limit
            print(f"[ADMIN ACTION] Admin {current_user.username} approved limit change for card {card.id}: ${old_limit} -> ${limit_request.requested_limit}")
        
        # Update request status
        limit_request.status = 'approved'
        limit_request.reviewed_at = datetime.utcnow()
        limit_request.reviewed_by = current_user.id
        limit_request.admin_notes = request.json.get('notes', '') if request.json else ''
        
        db.session.commit()
        
        return jsonify({
            'message': 'Limit change request approved successfully',
            'request': limit_request.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500



@app.route('/api/admin/limit-requests/<int:request_id>/reject', methods=['POST'])
@token_required
@admin_required
def reject_limit_request_fixed(current_user, request_id):
    """Reject a limit change request"""
    try:
        limit_request = LimitChangeRequest.query.get(request_id)
        
        if not limit_request:
            return jsonify({'error': 'Request not found'}), 404
        
        if limit_request.status != 'pending':
            return jsonify({'error': 'Request already processed'}), 400
        
        # Log the rejection
        print(f"[ADMIN ACTION] Admin {current_user.username} rejected limit change request {request_id}")
        
        # Update request status (DO NOT UPDATE CARD)
        limit_request.status = 'rejected'
        limit_request.reviewed_at = datetime.utcnow()
        limit_request.reviewed_by = current_user.id
        limit_request.admin_notes = request.json.get('notes', '') if request.json else ''
        
        db.session.commit()
        
        return jsonify({
            'message': 'Limit change request rejected',
            'request': limit_request.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/transactions/export', methods=['GET'])
@token_required
@admin_required
def export_transactions(current_user):
    """Export transactions as CSV"""
    try:
        import csv
        from io import StringIO
        
        # Get filter parameters
        fraud_only = request.args.get('fraud_only', 'false').lower() == 'true'
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        status = request.args.get('status')
        
        # Build query
        query = Transaction.query
        
        if fraud_only:
            query = query.filter_by(is_fraud_predicted=True)
        
        if status:
            query = query.filter_by(status=status)
        
        if start_date:
            query = query.filter(Transaction.timestamp >= datetime.fromisoformat(start_date))
        
        if end_date:
            query = query.filter(Transaction.timestamp <= datetime.fromisoformat(end_date))
        
        transactions = query.order_by(Transaction.timestamp.desc()).all()
        
        # Create CSV
        output = StringIO()
        writer = csv.writer(output)
        
        # Write header
        writer.writerow([
            'Transaction ID', 'Customer', 'Card ID', 'Amount', 'Merchant', 
            'Category', 'Status', 'Fraud Predicted', 'Fraud Probability', 
            'Timestamp', 'City', 'State'
        ])
        
        # Write data
        for txn in transactions:
            writer.writerow([
                txn.transaction_id,
                f"{txn.customer.first_name} {txn.customer.last_name}" if txn.customer else 'Unknown',
                txn.card_id,
                txn.amount,
                txn.merchant_name,
                txn.category,
                txn.status,
                'Yes' if txn.is_fraud_predicted else 'No',
                f"{txn.fraud_probability * 100:.2f}%" if txn.fraud_probability else 'N/A',
                txn.timestamp.isoformat() if txn.timestamp else 'N/A',
                txn.merchant_city or 'N/A',
                txn.merchant_state or 'N/A'
            ])
        
        output.seek(0)
        
        return jsonify({
            'csv_data': output.getvalue(),
            'filename': f'transactions_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv',
            'count': len(transactions)
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/customer/cards/<int:card_id>/limit', methods=['POST'])
@token_required
def request_limit_change(current_user, card_id):
    """Submit a request to change daily spending limit (requires admin approval)"""
    try:
        data = request.json
        card = CreditCard.query.get(card_id)
        
        if not card:
            return jsonify({'error': 'Card not found'}), 404
        
        # Verify card belongs to user
        if card.user_id != current_user.id:
            return jsonify({'error': 'Unauthorized'}), 403
        
        # Validate new limit
        new_limit = float(data.get('daily_limit', 0))
        if new_limit < 0:
            return jsonify({'error': 'Daily limit must be positive'}), 400
        
        if new_limit > 50000:
            return jsonify({'error': 'Daily limit cannot exceed $50,000'}), 400
        
        # Create limit change request
        request_obj = LimitChangeRequest(
            user_id=current_user.id,
            card_id=card_id,
            current_limit=card.daily_limit,
            requested_limit=new_limit,
            reason=data.get('reason', 'User requested limit change'),
            status='pending'
        )
        
        db.session.add(request_obj)
        db.session.commit()
        
        return jsonify({
            'message': 'Limit change request submitted successfully. Awaiting admin approval.',
            'request': request_obj.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# Add these admin routes for managing limit requests:

@app.route('/api/admin/limit-requests', methods=['GET'])
@token_required
@admin_required
def get_limit_requests(current_user):
    """Get all limit change requests"""
    try:
        status_filter = request.args.get('status', 'all')
        
        query = LimitChangeRequest.query
        if status_filter != 'all':
            query = query.filter_by(status=status_filter)
        
        requests = query.order_by(LimitChangeRequest.requested_at.desc()).all()
        
        return jsonify({
            'requests': [r.to_dict() for r in requests],
            'count': len(requests)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/admin/limit-requests/<int:request_id>/reject', methods=['POST'])
@token_required
@admin_required
def reject_limit_request(current_user, request_id):
    """Reject a limit change request"""
    try:
        limit_request = LimitChangeRequest.query.get(request_id)
        
        if not limit_request:
            return jsonify({'error': 'Request not found'}), 404
        
        if limit_request.status != 'pending':
            return jsonify({'error': 'Request already processed'}), 400
        
        # Update request status
        limit_request.status = 'rejected'
        limit_request.reviewed_at = datetime.utcnow()
        limit_request.reviewed_by = current_user.id
        limit_request.admin_notes = request.json.get('notes', '')
        
        db.session.commit()
        
        return jsonify({
            'message': 'Limit change request rejected',
            'request': limit_request.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# Add admin dashboard data endpoints:

@app.route('/api/dashboard/stats', methods=['GET'])
@token_required
@admin_required
def get_dashboard_stats(current_user):
    """Get dashboard statistics"""
    try:
        total_transactions = Transaction.query.count()
        fraud_detected = Transaction.query.filter_by(is_fraud_predicted=True).count()
        total_amount = db.session.query(db.func.sum(Transaction.amount)).scalar() or 0
        fraud_amount = db.session.query(db.func.sum(Transaction.amount)).filter_by(is_fraud_predicted=True).scalar() or 0
        active_users = User.query.filter_by(role='buyer', is_active=True).count()
        pending_reviews = Transaction.query.filter_by(status='under_review').count()
        
        return jsonify({
            'totalTransactions': total_transactions,
            'fraudDetected': fraud_detected,
            'fraudRate': (fraud_detected / total_transactions * 100) if total_transactions > 0 else 0,
            'amountProtected': fraud_amount,
            'activeUsers': active_users,
            'pendingReviews': pending_reviews
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/dashboard/fraud-trends', methods=['GET'])
@token_required
@admin_required
def get_fraud_trends(current_user):
    """Get fraud trend data for charts"""
    try:
        # Get last 7 days of data
        days = []
        for i in range(6, -1, -1):
            date = datetime.now() - timedelta(days=i)
            date_start = date.replace(hour=0, minute=0, second=0, microsecond=0)
            date_end = date.replace(hour=23, minute=59, second=59, microsecond=999999)
            
            legitimate = Transaction.query.filter(
                Transaction.timestamp >= date_start,
                Transaction.timestamp <= date_end,
                Transaction.is_fraud_predicted == False
            ).count()
            
            fraud = Transaction.query.filter(
                Transaction.timestamp >= date_start,
                Transaction.timestamp <= date_end,
                Transaction.is_fraud_predicted == True
            ).count()
            
            days.append({
                'date': date.strftime('%m/%d'),
                'legitimate': legitimate,
                'fraud': fraud
            })
        
        return jsonify(days), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/dashboard/categories', methods=['GET'])
@token_required
@admin_required
def get_category_data(current_user):
    """Get transaction data by category"""
    try:
        categories = db.session.query(
            Transaction.category,
            db.func.count(Transaction.id).label('count')
        ).group_by(Transaction.category).all()
        
        colors = {
            'shopping_net': '#3b82f6',
            'grocery_pos': '#10b981',
            'gas_transport': '#f59e0b',
            'food_dining': '#8b5cf6',
            'entertainment': '#ef4444',
            'misc_net': '#6366f1'
        }
        
        result = []
        for cat, count in categories:
            result.append({
                'name': cat.replace('_', ' ').title() if cat else 'Other',
                'value': count,
                'color': colors.get(cat, '#6b7280')
            })
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/transactions/recent', methods=['GET'])
@token_required
@admin_required
def get_recent_transactions(current_user):
    """Get recent transactions for admin dashboard"""
    try:
        transactions = Transaction.query.order_by(Transaction.timestamp.desc()).limit(10).all()
        
        result = []
        for txn in transactions:
            result.append({
                'id': txn.transaction_id,
                'customer': f"{txn.customer.first_name} {txn.customer.last_name}" if txn.customer else 'Unknown',
                'merchant': txn.merchant_name,
                'amount': float(txn.amount),
                'status': txn.status,
                'risk': 'high' if txn.fraud_probability > 0.7 else 'medium' if txn.fraud_probability > 0.4 else 'low',
                'time': txn.timestamp.strftime('%Y-%m-%d %H:%M') if txn.timestamp else None
            })
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/alerts/active', methods=['GET'])
@token_required
@admin_required
def get_active_alerts(current_user):
    """Get active fraud alerts"""
    try:
        alerts = FraudAlert.query.filter_by(is_resolved=False).order_by(FraudAlert.alert_time.desc()).limit(10).all()
        
        result = []
        for alert in alerts:
            # Get transaction details
            txn = Transaction.query.filter_by(transaction_id=alert.transaction_id).first()
            
            result.append({
                'id': alert.id,
                'transaction': alert.transaction_id,
                'reason': alert.reason,
                'level': alert.alert_level,
                'amount': float(txn.amount) if txn else 0,
                'time': alert.alert_time.strftime('%Y-%m-%d %H:%M') if alert.alert_time else None
            })
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/api/admin/users', methods=['GET'])
@token_required
def get_all_users(current_user):
    if current_user.role != 'admin':
        return jsonify({'error': 'Unauthorized'}), 403
    users = User.query.all()
    return jsonify({'users': [u.to_dict() for u in users]}), 200


@app.route('/api/admin/transactions', methods=['GET'])
@token_required
@admin_required
def get_all_transactions(current_user):
    try:
        limit = request.args.get('limit', 100, type=int)
        fraud_only = request.args.get('fraud_only', 'false').lower() == 'true'
        
        query = Transaction.query
        if fraud_only:
            query = query.filter_by(is_fraud_predicted=True)
        
        transactions = query.order_by(Transaction.timestamp.desc()).limit(limit).all()
        
        return jsonify({
            'transactions': [t.to_dict() for t in transactions],
            'count': len(transactions)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/stats', methods=['GET'])
@token_required
@admin_required
def get_admin_stats(current_user):
    try:
        total_transactions = Transaction.query.count()
        fraud_detected = Transaction.query.filter_by(is_fraud_predicted=True).count()
        pending_review = Transaction.query.filter_by(status='under_review').count()
        
        total_amount = db.session.query(db.func.sum(Transaction.amount)).scalar() or 0
        fraud_amount = db.session.query(db.func.sum(Transaction.amount))\
                                 .filter_by(is_fraud_predicted=True).scalar() or 0
        
        total_users = User.query.filter_by(role='buyer').count()
        active_alerts = FraudAlert.query.filter_by(is_resolved=False).count()
        
        return jsonify({
            'total_transactions': total_transactions,
            'fraud_detected': fraud_detected,
            'fraud_rate': (fraud_detected / total_transactions * 100) if total_transactions > 0 else 0,
            'pending_review': pending_review,
            'total_amount': round(total_amount, 2),
            'fraud_amount_blocked': round(fraud_amount, 2),
            'total_users': total_users,
            'active_alerts': active_alerts
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/alerts', methods=['GET'])
@token_required
@admin_required
def get_fraud_alerts(current_user):
    try:
        unresolved_only = request.args.get('unresolved', 'false').lower() == 'true'
        
        query = FraudAlert.query
        if unresolved_only:
            query = query.filter_by(is_resolved=False)
        
        alerts = query.order_by(FraudAlert.alert_time.desc()).limit(100).all()
        
        return jsonify({
            'alerts': [a.to_dict() for a in alerts],
            'count': len(alerts)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/admin/transactions/paginated', methods=['GET'])
@token_required
@admin_required
def get_transactions_paginated(current_user):
    """Get paginated transactions"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 30, type=int)
        fraud_only = request.args.get('fraud_only', 'false').lower() == 'true'
        status = request.args.get('status')
        risk = request.args.get('risk')
        
        # Build query
        query = Transaction.query
        
        if fraud_only:
            query = query.filter_by(is_fraud_predicted=True)
        
        if status and status != 'all':
            query = query.filter_by(status=status)
        
        if risk and risk != 'all':
            if risk == 'high':
                query = query.filter(Transaction.fraud_probability > 0.7)
            elif risk == 'medium':
                query = query.filter(Transaction.fraud_probability > 0.4, Transaction.fraud_probability <= 0.7)
            elif risk == 'low':
                query = query.filter(Transaction.fraud_probability <= 0.4)
        
        # Get total count
        total = query.count()
        
        # Apply pagination
        transactions = query.order_by(Transaction.timestamp.desc())\
            .offset((page - 1) * per_page)\
            .limit(per_page)\
            .all()
        
        # Format transactions
        formatted_txns = []
        for t in transactions:
            formatted_txns.append({
                'id': t.transaction_id,
                'customer': f"{t.customer.first_name} {t.customer.last_name}" if t.customer else 'Unknown',
                'merchant': t.merchant_name,
                'amount': t.amount,
                'status': t.status,
                'risk': 'high' if t.fraud_probability > 0.7 else 'medium' if t.fraud_probability > 0.4 else 'low',
                'fraud_probability': t.fraud_probability,
                'time': t.timestamp.isoformat() if t.timestamp else None
            })
        
        return jsonify({
            'transactions': formatted_txns,
            'total': total,
            'page': page,
            'per_page': per_page,
            'total_pages': (total + per_page - 1) // per_page
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/alerts/paginated', methods=['GET'])
@token_required
@admin_required
def get_alerts_paginated(current_user):
    """Get paginated fraud alerts with full details"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 30, type=int)
        level = request.args.get('level')
        resolved = request.args.get('resolved', 'false').lower() == 'true'
        
        # Build query
        query = FraudAlert.query
        
        if not resolved:
            query = query.filter_by(is_resolved=False)
        
        if level and level != 'all':
            query = query.filter_by(alert_level=level)
        
        # Get total count
        total = query.count()
        
        # Apply pagination
        alerts = query.order_by(FraudAlert.alert_time.desc())\
            .offset((page - 1) * per_page)\
            .limit(per_page)\
            .all()
        
        # Format alerts with full details INCLUDING CARD INFO
        formatted_alerts = []
        for a in alerts:
            # Get transaction details
            txn = Transaction.query.filter_by(transaction_id=a.transaction_id).first()
            
            # Get card and user details
            card = None
            user = None
            card_number = 'Unknown'
            card_type = 'Unknown'
            cardholder_name = 'Unknown'  # ADD THIS
            customer_name = 'Unknown'
            
            if txn:
                card = CreditCard.query.get(txn.card_id)
                user = User.query.get(txn.user_id)
                
                if card:
                    card_number = card.card_number
                    card_type = card.card_type
                    cardholder_name = card.cardholder_name  # ADD THIS
                
                if user:
                    customer_name = f"{user.first_name} {user.last_name}" if user.first_name else user.username
            
            formatted_alerts.append({
                'id': a.id,
                'transaction_id': a.transaction_id,
                'alert_level': a.alert_level,
                'alert_type': a.alert_type,
                'reason': a.reason,
                'is_resolved': a.is_resolved,
                'alert_time': a.alert_time.isoformat() if a.alert_time else None,
                'amount': txn.amount if txn else 0,
                'merchant': txn.merchant_name if txn else 'Unknown',
                'customer': customer_name,
                'card_number': card_number,
                'card_type': card_type,
                'cardholder_name': cardholder_name  # ADD THIS
            })
        
        return jsonify({
            'alerts': formatted_alerts,
            'total': total,
            'page': page,
            'per_page': per_page,
            'total_pages': (total + per_page - 1) // per_page
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    
@app.route('/api/customer/transactions/<int:transaction_id>/acknowledge', methods=['POST'])
@token_required
def acknowledge_transaction(current_user, transaction_id):
    """Customer acknowledges a flagged transaction as legitimate"""
    try:
        transaction = Transaction.query.get(transaction_id)
        
        if not transaction:
            print(f"[ERROR] Transaction not found: {transaction_id}")
            return jsonify({'error': 'Transaction not found'}), 404
        
        # Verify transaction belongs to user
        if transaction.user_id != current_user.id:
            print(f"[ERROR] Unauthorized access attempt by user {current_user.id} for transaction {transaction_id}")
            return jsonify({'error': 'Unauthorized'}), 403
        
        print(f"[DEBUG] Before update - Transaction {transaction_id}: status={transaction.status}, is_fraud={transaction.is_fraud_predicted}, probability={transaction.fraud_probability}")
        
        # Update transaction status to approved if it was flagged
        if transaction.is_fraud_predicted or transaction.status in ['under_review', 'declined']:
            old_status = transaction.status
            old_fraud = transaction.is_fraud_predicted
            old_probability = transaction.fraud_probability
            
            transaction.status = 'approved'
            transaction.fraud_probability = 0.0  # Reset fraud probability
            transaction.is_fraud_predicted = False
            
            db.session.commit()
            
            print(f"[CUSTOMER ACTION] User {current_user.username} acknowledged transaction {transaction.transaction_id} as legitimate")
            print(f"[DEBUG] After update - Transaction {transaction_id}: status={transaction.status}, is_fraud={transaction.is_fraud_predicted}, probability={transaction.fraud_probability}")
            print(f"[DEBUG] Changes: status {old_status} -> {transaction.status}, fraud {old_fraud} -> {transaction.is_fraud_predicted}, probability {old_probability} -> {transaction.fraud_probability}")
            
            return jsonify({
                'message': 'Transaction acknowledged and approved',
                'transaction': transaction.to_dict(),
                'changes': {
                    'status_changed': old_status != transaction.status,
                    'fraud_cleared': old_fraud != transaction.is_fraud_predicted
                }
            }), 200
        else:
            print(f"[DEBUG] Transaction {transaction_id} already approved - no changes needed")
            return jsonify({
                'message': 'Transaction already approved',
                'transaction': transaction.to_dict()
            }), 200
            
    except Exception as e:
        db.session.rollback()
        print(f"[ERROR] Error acknowledging transaction: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500
         
@app.route('/api/admin/settings', methods=['GET'])
@token_required
@admin_required
def get_system_settings(current_user):
    """Get current system settings"""
    try:
        settings = SystemSettings.query.first()
        
        if not settings:
            # Create default settings if none exist
            settings = SystemSettings(
                fraud_threshold=0.7,
                auto_block_threshold=0.9
            )
            db.session.add(settings)
            db.session.commit()
        
        return jsonify(settings.to_dict()), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/settings', methods=['POST'])
@token_required
@admin_required
def update_system_settings(current_user):
    """Update system settings"""
    try:
        data = request.json
        
        fraud_threshold = float(data.get('fraud_threshold', 0.7))
        auto_block_threshold = float(data.get('auto_block_threshold', 0.9))
        
        # Validate thresholds
        if not (0 <= fraud_threshold <= 1):
            return jsonify({'error': 'Fraud threshold must be between 0 and 1'}), 400
        
        if not (0 <= auto_block_threshold <= 1):
            return jsonify({'error': 'Auto-block threshold must be between 0 and 1'}), 400
        
        if fraud_threshold >= auto_block_threshold:
            return jsonify({'error': 'Fraud threshold must be less than auto-block threshold'}), 400
        
        settings = SystemSettings.query.first()
        
        if not settings:
            settings = SystemSettings(
                fraud_threshold=fraud_threshold,
                auto_block_threshold=auto_block_threshold,
                updated_by=current_user.id
            )
            db.session.add(settings)
        else:
            settings.fraud_threshold = fraud_threshold
            settings.auto_block_threshold = auto_block_threshold
            settings.updated_at = datetime.utcnow()
            settings.updated_by = current_user.id
        
        db.session.commit()
        
        print(f"[ADMIN ACTION] Admin {current_user.username} updated system settings: "
              f"fraud_threshold={fraud_threshold}, auto_block_threshold={auto_block_threshold}")
        
        return jsonify({
            'message': 'Settings updated successfully',
            'settings': settings.to_dict()
        }), 200
        
    except ValueError as ve:
        return jsonify({'error': 'Invalid threshold values'}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500
        
@app.route('/api/admin/alerts/<int:alert_id>/resolve', methods=['POST'])
@token_required
@admin_required
def resolve_alert(current_user, alert_id):
    """Mark an alert as resolved"""
    try:
        alert = FraudAlert.query.get(alert_id)
        
        if not alert:
            return jsonify({'error': 'Alert not found'}), 404
        
        alert.is_resolved = True
        db.session.commit()
        
        print(f"[ADMIN ACTION] Admin {current_user.username} resolved alert {alert_id}")
        
        return jsonify({
            'message': 'Alert resolved successfully',
            'alert': alert.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/admin/users/paginated', methods=['GET'])
@token_required
@admin_required
def get_users_paginated(current_user):
    """Get paginated users (excluding admins)"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 30, type=int)
        search = request.args.get('search', '')
        
        # Build query - exclude admin users
        query = User.query.filter(User.role != 'admin')
        
        # Apply search filter
        if search:
            search_pattern = f'%{search}%'
            query = query.filter(
                db.or_(
                    User.username.ilike(search_pattern),
                    User.email.ilike(search_pattern),
                    User.first_name.ilike(search_pattern),
                    User.last_name.ilike(search_pattern)
                )
            )
        
        # Get total count
        total = query.count()
        
        # Apply pagination
        users = query.order_by(User.created_at.desc())\
            .offset((page - 1) * per_page)\
            .limit(per_page)\
            .all()
        
        # Format users
        formatted_users = []
        for u in users:
            # Count cards for this user
            card_count = CreditCard.query.filter_by(user_id=u.id).count()
            
            formatted_users.append({
                'id': u.id,
                'name': f"{u.first_name or ''} {u.last_name or ''}".strip() or u.username,
                'username': u.username,
                'email': u.email,
                'status': 'active' if u.is_active else 'inactive',
                'joined': u.created_at.isoformat() if u.created_at else None,
                'card_count': card_count
            })
        
        return jsonify({
            'users': formatted_users,
            'total': total,
            'page': page,
            'per_page': per_page,
            'total_pages': (total + per_page - 1) // per_page
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/admin/users/<int:user_id>/toggle-status', methods=['POST'])
@token_required
@admin_required
def toggle_user_status(current_user, user_id):
    """Activate or deactivate a user account"""
    try:
        user = User.query.get(user_id)
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Prevent deactivating admin accounts
        if user.role == 'admin':
            return jsonify({'error': 'Cannot modify admin accounts'}), 403
        
        # Toggle status
        user.is_active = not user.is_active
        db.session.commit()
        
        action = 'activated' if user.is_active else 'deactivated'
        print(f"[ADMIN ACTION] Admin {current_user.username} {action} user {user.username}")
        
        return jsonify({
            'message': f'User {action} successfully',
            'user': {
                'id': user.id,
                'name': f"{user.first_name} {user.last_name}" if user.first_name else user.username,
                'is_active': user.is_active
            }
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500
    
@app.route('/api/admin/limit-requests/paginated', methods=['GET'])
@token_required
@admin_required
def get_limit_requests_paginated(current_user):
    """Get paginated limit requests"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 30, type=int)
        status = request.args.get('status', 'all')
        
        # Build query
        query = LimitChangeRequest.query
        
        if status != 'all':
            query = query.filter_by(status=status)
        
        # Get total count
        total = query.count()
        
        # Apply pagination
        requests = query.order_by(LimitChangeRequest.requested_at.desc())\
            .offset((page - 1) * per_page)\
            .limit(per_page)\
            .all()
        
        return jsonify({
            'requests': [r.to_dict() for r in requests],
            'total': total,
            'page': page,
            'per_page': per_page,
            'total_pages': (total + per_page - 1) // per_page
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================================================
# GENERAL ROUTES
# ============================================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'model_loaded': fraud_model.model is not None,
        'model_type': 'online_fraud_detection',
        'database': 'connected',
        'timestamp': datetime.now().isoformat()
    }), 200


@app.route('/')
def index():
    return jsonify({
        'message': 'Online Fraud Detection API',
        'version': '2.0.0',
        'model': 'CNN-LSTM for Online Transactions',
        'endpoints': {
            'auth': '/api/auth/*',
            'customer': '/api/customer/*',
            'admin': '/api/admin/*',
            'transaction': '/api/transaction/*'
        }
    }), 200


# ============================================================================
# ERROR HANDLERS
# ============================================================================

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    db.session.rollback()
    return jsonify({'error': 'Internal server error'}), 500


# ============================================================================
# DATABASE INITIALIZATION
# ============================================================================

def init_app():
    """Initialize application"""
    with app.app_context():
        # Create tables
        db.create_all()
        print("✓ Database tables created")
        
        # Load ML model
        fraud_model.load_model()
        
        # Check if admin exists
        admin = User.query.filter_by(username='admin').first()
        if not admin:
            admin = User(
                username='admin',
                email='admin@frauddetection.com',
                first_name='System',
                last_name='Administrator',
                role='admin',
                is_active=True,
                is_verified=True
            )
            admin.set_password('admin123')
            db.session.add(admin)
            
            # Add sample buyer
            buyer = User(
                username='john_doe',
                email='john.doe@example.com',
                first_name='John',
                last_name='Doe',
                role='buyer',
                city='Los Angeles',
                state='CA',
                is_active=True,
                is_verified=True
            )
            buyer.set_password('buyer123')
            db.session.add(buyer)
            
            db.session.commit()
            print("✓ Sample users created")
            
            # Add sample cards
            card1 = CreditCard(
                user_id=buyer.id,
                card_number='**** **** **** 1234',
                card_number_hash='hash_1234',
                cardholder_name='JOHN DOE',
                expiry_month=12,
                expiry_year=2026,
                card_type='Visa',
                card_brand='Chase',
                is_primary=True
            )
            card2 = CreditCard(
                user_id=buyer.id,
                card_number='**** **** **** 5678',
                card_number_hash='hash_5678',
                cardholder_name='JOHN DOE',
                expiry_month=6,
                expiry_year=2027,
                card_type='Mastercard',
                card_brand='Bank of America'
            )
            db.session.add_all([card1, card2])
            db.session.commit()
            print("✓ Sample credit cards created")


# ============================================================================
# RUN APPLICATION
# ============================================================================

if __name__ == '__main__':
    print("\n" + "="*60)
    print("  ONLINE FRAUD DETECTION SYSTEM - Backend API")
    print("="*60)
    
    # Initialize app
    init_app()
    
    print("\n  🚀 API Server running on http://localhost:5000")
    print("  🏥 Health Check: http://localhost:5000/api/health")
    print("\n  🤖 Model Status: " + ("✓ Loaded" if fraud_model.model else "⚠ Fallback Mode"))
    print("="*60 + "\n")
    
    # Run Flask app
    app.run(debug=True, host='0.0.0.0', port=5000)