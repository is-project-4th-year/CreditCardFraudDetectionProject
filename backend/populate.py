"""
Database Population Script for Credit Card Fraud Detection System
This script populates the database with synthetic data for testing and development purposes.
"""

import random
import string
from datetime import datetime, timedelta
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
import os

# Initialize Flask app
app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
    'DATABASE_URL',
    'mysql+pymysql://root:DBPassword@localhost:3306/fraud_detection')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)

# Import your models (copy from app.py)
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
    daily_limit = db.Column(db.Float, default=5000.00)
    monthly_limit = db.Column(db.Float, default=50000.00)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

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

class LimitChangeRequest(db.Model):
    __tablename__ = 'limit_change_requests'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    card_id = db.Column(db.Integer, db.ForeignKey('credit_cards.id'), nullable=False)
    current_limit = db.Column(db.Float, nullable=False)
    requested_limit = db.Column(db.Float, nullable=False)
    reason = db.Column(db.Text)
    status = db.Column(db.String(20), default='pending')
    requested_at = db.Column(db.DateTime, default=datetime.utcnow)
    reviewed_at = db.Column(db.DateTime)
    reviewed_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    admin_notes = db.Column(db.Text)

class FraudAlert(db.Model):
    __tablename__ = 'fraud_alerts'
    
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.String(100), nullable=False)
    alert_level = db.Column(db.String(20), nullable=False)
    alert_type = db.Column(db.String(50))
    reason = db.Column(db.Text, nullable=False)
    is_resolved = db.Column(db.Boolean, default=False)
    alert_time = db.Column(db.DateTime, default=datetime.utcnow)

# ============================================================================
# DATA GENERATORS
# ============================================================================

# Sample data
FIRST_NAMES = [
    'James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda',
    'William', 'Barbara', 'David', 'Elizabeth', 'Richard', 'Susan', 'Joseph', 'Jessica',
    'Thomas', 'Sarah', 'Charles', 'Karen', 'Christopher', 'Nancy', 'Daniel', 'Lisa',
    'Matthew', 'Betty', 'Anthony', 'Margaret', 'Mark', 'Sandra', 'Donald', 'Ashley',
    'Steven', 'Kimberly', 'Paul', 'Emily', 'Andrew', 'Donna', 'Joshua', 'Michelle'
]

LAST_NAMES = [
    'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
    'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
    'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Thompson', 'White',
    'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker', 'Young'
]

US_CITIES = [
    {'city': 'New York', 'state': 'NY', 'zip': '10001'},
    {'city': 'Los Angeles', 'state': 'CA', 'zip': '90001'},
    {'city': 'Chicago', 'state': 'IL', 'zip': '60601'},
    {'city': 'Houston', 'state': 'TX', 'zip': '77001'},
    {'city': 'Phoenix', 'state': 'AZ', 'zip': '85001'},
    {'city': 'Philadelphia', 'state': 'PA', 'zip': '19101'},
    {'city': 'San Antonio', 'state': 'TX', 'zip': '78201'},
    {'city': 'San Diego', 'state': 'CA', 'zip': '92101'},
    {'city': 'Dallas', 'state': 'TX', 'zip': '75201'},
    {'city': 'San Jose', 'state': 'CA', 'zip': '95101'},
    {'city': 'Austin', 'state': 'TX', 'zip': '78701'},
    {'city': 'Jacksonville', 'state': 'FL', 'zip': '32099'},
    {'city': 'Fort Worth', 'state': 'TX', 'zip': '76101'},
    {'city': 'Columbus', 'state': 'OH', 'zip': '43004'},
    {'city': 'Charlotte', 'state': 'NC', 'zip': '28201'},
    {'city': 'San Francisco', 'state': 'CA', 'zip': '94101'},
    {'city': 'Indianapolis', 'state': 'IN', 'zip': '46201'},
    {'city': 'Seattle', 'state': 'WA', 'zip': '98101'},
    {'city': 'Denver', 'state': 'CO', 'zip': '80201'},
    {'city': 'Boston', 'state': 'MA', 'zip': '02101'}
]

CARD_TYPES = ['Visa', 'Mastercard', 'American Express', 'Discover']
CARD_BRANDS = ['Chase', 'Bank of America', 'Wells Fargo', 'Citibank', 'Capital One', 'US Bank']

CATEGORIES = {
    'shopping_net': {
        'merchants': ['Amazon', 'eBay', 'Walmart.com', 'Target.com', 'Best Buy', 'Etsy'],
        'avg_amount': 75,
        'std_dev': 50
    },
    'grocery_pos': {
        'merchants': ['Whole Foods', 'Kroger', 'Safeway', 'Trader Joes', 'Costco', 'Walmart'],
        'avg_amount': 120,
        'std_dev': 40
    },
    'gas_transport': {
        'merchants': ['Shell', 'Chevron', 'BP', 'Exxon', 'Uber', 'Lyft'],
        'avg_amount': 45,
        'std_dev': 20
    },
    'food_dining': {
        'merchants': ['Starbucks', 'McDonalds', 'Chipotle', 'Subway', 'Pizza Hut', 'Olive Garden'],
        'avg_amount': 35,
        'std_dev': 15
    },
    'entertainment': {
        'merchants': ['Netflix', 'Spotify', 'AMC Theaters', 'Apple Music', 'Xbox Live', 'PlayStation Store'],
        'avg_amount': 25,
        'std_dev': 20
    },
    'misc_net': {
        'merchants': ['PayPal', 'Venmo', 'Cash App', 'Google Play', 'Apple Store'],
        'avg_amount': 50,
        'std_dev': 30
    }
}

def generate_card_number(card_type):
    """Generate a masked card number"""
    if card_type == 'Visa':
        prefix = '4'
    elif card_type == 'Mastercard':
        prefix = '5'
    elif card_type == 'American Express':
        prefix = '3'
    else:
        prefix = '6'
    
    last_four = ''.join([str(random.randint(0, 9)) for _ in range(4)])
    return f"**** **** **** {last_four}"

def generate_transaction_id():
    """Generate unique transaction ID"""
    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
    random_str = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"TXN{timestamp}{random_str}"

def create_customer(profile_type='normal'):
    """Create a customer with specific behavior profile"""
    first_name = random.choice(FIRST_NAMES)
    last_name = random.choice(LAST_NAMES)
    username = f"{first_name.lower()}{last_name.lower()}{random.randint(1, 999)}"
    email = f"{username}@example.com"
    location = random.choice(US_CITIES)
    
    # Generate birth date (age between 21-70)
    age = random.randint(21, 70)
    birth_date = datetime.now().date() - timedelta(days=age*365)
    
    user = User(
        username=username,
        email=email,
        first_name=first_name,
        last_name=last_name,
        role='buyer',
        phone=f"+1{random.randint(2000000000, 9999999999)}",
        date_of_birth=birth_date,
        street_address=f"{random.randint(100, 9999)} {random.choice(['Main', 'Oak', 'Maple', 'Cedar'])} St",
        city=location['city'],
        state=location['state'],
        zip_code=location['zip'],
        is_active=True,
        is_verified=True,
        created_at=datetime.now() - timedelta(days=random.randint(180, 720))
    )
    user.set_password('password123')
    
    return user, profile_type

def create_cards_for_user(user):
    """Create 2-4 credit cards for a user"""
    num_cards = random.randint(2, 4)
    cards = []
    
    for i in range(num_cards):
        card_type = random.choice(CARD_TYPES)
        card_brand = random.choice(CARD_BRANDS)
        
        card = CreditCard(
            user_id=user.id,
            card_number=generate_card_number(card_type),
            card_number_hash=f"hash_{random.randint(100000, 999999)}",
            cardholder_name=f"{user.first_name} {user.last_name}".upper(),
            expiry_month=random.randint(1, 12),
            expiry_year=random.randint(2025, 2030),
            card_type=card_type,
            card_brand=card_brand,
            is_primary=(i == 0),
            is_frozen=False,
            daily_limit=random.choice([3000, 5000, 7500, 10000]),
            monthly_limit=random.choice([30000, 50000, 75000, 100000]),
            created_at=user.created_at + timedelta(days=random.randint(0, 30))
        )
        cards.append(card)
    
    return cards

def generate_normal_transactions(user, cards, months=6):
    """Generate normal spending pattern transactions"""
    transactions = []
    start_date = datetime.now() - timedelta(days=months*30)
    
    # Normal pattern: 5-15 transactions per month
    for month in range(months):
        month_start = start_date + timedelta(days=month*30)
        num_transactions = random.randint(5, 15)
        
        for _ in range(num_transactions):
            card = random.choice(cards)
            category = random.choice(list(CATEGORIES.keys()))
            cat_data = CATEGORIES[category]
            
            # Normal transaction amounts
            amount = max(5, random.gauss(cat_data['avg_amount'], cat_data['std_dev']))
            
            txn_date = month_start + timedelta(
                days=random.randint(0, 29),
                hours=random.randint(6, 22),  # Normal hours
                minutes=random.randint(0, 59)
            )
            
            transaction = Transaction(
                transaction_id=generate_transaction_id(),
                user_id=user.id,
                card_id=card.id,
                amount=round(amount, 2),
                merchant_name=random.choice(cat_data['merchants']),
                category=category,
                merchant_city=user.city,
                merchant_state=user.state,
                is_fraud_predicted=False,
                fraud_probability=random.uniform(0.01, 0.15),
                fraud_confidence='high',
                status='approved',
                timestamp=txn_date,
                created_at=txn_date
            )
            transactions.append(transaction)
    
    return transactions

def generate_suspicious_transactions(user, cards, months=6):
    """Generate suspicious spending pattern"""
    transactions = []
    start_date = datetime.now() - timedelta(days=months*30)
    
    for month in range(months):
        month_start = start_date + timedelta(days=month*30)
        
        # Mix normal and suspicious
        num_normal = random.randint(5, 10)
        num_suspicious = random.randint(2, 5)
        
        # Normal transactions
        for _ in range(num_normal):
            card = random.choice(cards)
            category = random.choice(list(CATEGORIES.keys()))
            cat_data = CATEGORIES[category]
            amount = max(5, random.gauss(cat_data['avg_amount'], cat_data['std_dev']))
            
            txn_date = month_start + timedelta(
                days=random.randint(0, 29),
                hours=random.randint(6, 22),
                minutes=random.randint(0, 59)
            )
            
            transaction = Transaction(
                transaction_id=generate_transaction_id(),
                user_id=user.id,
                card_id=card.id,
                amount=round(amount, 2),
                merchant_name=random.choice(cat_data['merchants']),
                category=category,
                merchant_city=user.city,
                merchant_state=user.state,
                is_fraud_predicted=False,
                fraud_probability=random.uniform(0.01, 0.25),
                fraud_confidence='high',
                status='approved',
                timestamp=txn_date,
                created_at=txn_date
            )
            transactions.append(transaction)
        
        # Suspicious transactions
        for _ in range(num_suspicious):
            card = random.choice(cards)
            category = random.choice(list(CATEGORIES.keys()))
            cat_data = CATEGORIES[category]
            
            # High amounts at odd hours
            amount = random.uniform(500, 2000)
            
            txn_date = month_start + timedelta(
                days=random.randint(0, 29),
                hours=random.choice([1, 2, 3, 23, 0]),  # Late night
                minutes=random.randint(0, 59)
            )
            
            # Different location sometimes
            different_location = random.choice([True, False])
            location = random.choice(US_CITIES) if different_location else {'city': user.city, 'state': user.state}
            
            is_flagged = random.random() > 0.3  # 70% flagged
            fraud_prob = random.uniform(0.7, 0.95) if is_flagged else random.uniform(0.4, 0.6)
            
            transaction = Transaction(
                transaction_id=generate_transaction_id(),
                user_id=user.id,
                card_id=card.id,
                amount=round(amount, 2),
                merchant_name=random.choice(cat_data['merchants']),
                category=category,
                merchant_city=location['city'],
                merchant_state=location['state'],
                is_fraud_predicted=is_flagged,
                fraud_probability=fraud_prob,
                fraud_confidence='medium' if is_flagged else 'low',
                status='declined' if fraud_prob > 0.9 else ('under_review' if fraud_prob > 0.7 else 'approved'),
                timestamp=txn_date,
                created_at=txn_date
            )
            transactions.append(transaction)
    
    return transactions

def generate_high_velocity_transactions(user, cards, months=6):
    """Generate rapid transaction pattern (velocity abuse)"""
    transactions = []
    start_date = datetime.now() - timedelta(days=months*30)
    
    for month in range(months):
        month_start = start_date + timedelta(days=month*30)
        
        # Normal spending most of the time
        num_normal = random.randint(8, 12)
        for _ in range(num_normal):
            card = random.choice(cards)
            category = random.choice(list(CATEGORIES.keys()))
            cat_data = CATEGORIES[category]
            amount = max(5, random.gauss(cat_data['avg_amount'], cat_data['std_dev']))
            
            txn_date = month_start + timedelta(
                days=random.randint(0, 29),
                hours=random.randint(6, 22),
                minutes=random.randint(0, 59)
            )
            
            transaction = Transaction(
                transaction_id=generate_transaction_id(),
                user_id=user.id,
                card_id=card.id,
                amount=round(amount, 2),
                merchant_name=random.choice(cat_data['merchants']),
                category=category,
                merchant_city=user.city,
                merchant_state=user.state,
                is_fraud_predicted=False,
                fraud_probability=random.uniform(0.01, 0.2),
                fraud_confidence='high',
                status='approved',
                timestamp=txn_date,
                created_at=txn_date
            )
            transactions.append(transaction)
        
        # Velocity burst - multiple transactions in short time
        burst_day = random.randint(10, 25)
        burst_start = month_start + timedelta(days=burst_day, hours=random.randint(10, 18))
        
        for i in range(random.randint(5, 10)):
            card = random.choice(cards)
            category = random.choice(list(CATEGORIES.keys()))
            cat_data = CATEGORIES[category]
            amount = random.uniform(50, 300)
            
            # Transactions within minutes of each other
            txn_date = burst_start + timedelta(minutes=i*random.randint(2, 15))
            
            is_flagged = i > 3  # Flag after 3rd rapid transaction
            fraud_prob = random.uniform(0.6, 0.85) if is_flagged else random.uniform(0.3, 0.5)
            
            transaction = Transaction(
                transaction_id=generate_transaction_id(),
                user_id=user.id,
                card_id=card.id,
                amount=round(amount, 2),
                merchant_name=random.choice(cat_data['merchants']),
                category=category,
                merchant_city=user.city,
                merchant_state=user.state,
                is_fraud_predicted=is_flagged,
                fraud_probability=fraud_prob,
                fraud_confidence='medium',
                status='under_review' if is_flagged else 'approved',
                timestamp=txn_date,
                created_at=txn_date
            )
            transactions.append(transaction)
    
    return transactions

# ============================================================================
# MAIN POPULATION FUNCTION
# ============================================================================

def populate_database():
    """Main function to populate the database"""
    
    print("\n" + "="*70)
    print("  DATABASE POPULATION SCRIPT")
    print("="*70 + "\n")
    
    with app.app_context():
        # Check if admin exists
        admin = User.query.filter_by(username='admin').first()
        if not admin:
            print("  No admin user found. Creating default admin...")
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
            db.session.commit()
            print("✓ Admin user created (username: admin, password: admin123)\n")
        else:
            print(f"✓ Admin user exists: {admin.username}\n")
        
        # Clear existing data in correct order (respecting foreign key constraints)
        print("  Clearing existing buyer data (keeping admin)...")
        
        # Delete in order: child tables first, then parent tables
        try:
            FraudAlert.query.delete()
            print("  ✓ Cleared fraud_alerts")
        except Exception as e:
            print(f"  ⚠ Could not clear fraud_alerts: {e}")
        
        try:
            LimitChangeRequest.query.delete()
            print("  ✓ Cleared limit_change_requests")
        except Exception as e:
            print(f"  ⚠ Could not clear limit_change_requests: {e}")
        
        try:
            Transaction.query.delete()
            print("  ✓ Cleared transactions")
        except Exception as e:
            print(f"  ⚠ Could not clear transactions: {e}")
        
        try:
            CreditCard.query.delete()
            print("  ✓ Cleared credit_cards")
        except Exception as e:
            print(f"  ⚠ Could not clear credit_cards: {e}")
        
        try:
            User.query.filter(User.role == 'buyer').delete()
            print("  ✓ Cleared buyer users (admin preserved)")
        except Exception as e:
            print(f"  ⚠ Could not clear users: {e}")
        
        db.session.commit()
        print("✓ All existing buyer data cleared\n")
        
        # Customer profiles distribution
        profile_distribution = {
            'normal': 20,        # 20 normal customers
            'suspicious': 7,     # 7 with suspicious patterns
            'velocity': 3        # 3 with velocity abuse
        }
        
        total_customers = sum(profile_distribution.values())
        
        print(f"Creating {total_customers} customers with various behavior patterns...\n")
        
        all_transactions = []
        customer_count = 0
        
        # Create customers and transactions
        for profile_type, count in profile_distribution.items():
            for i in range(count):
                customer_count += 1
                
                # Create customer
                user, profile = create_customer(profile_type)
                db.session.add(user)
                db.session.flush()  # Get user ID
                
                # Create cards
                cards = create_cards_for_user(user)
                for card in cards:
                    db.session.add(card)
                db.session.flush()  # Get card IDs
                
                # Generate transactions based on profile
                if profile_type == 'normal':
                    transactions = generate_normal_transactions(user, cards, months=6)
                elif profile_type == 'suspicious':
                    transactions = generate_suspicious_transactions(user, cards, months=6)
                elif profile_type == 'velocity':
                    transactions = generate_high_velocity_transactions(user, cards, months=6)
                
                all_transactions.extend(transactions)
                
                print(f"  [{customer_count}/{total_customers}] Created {profile_type.upper()} customer: {user.username}")
                print(f"      ├─ Cards: {len(cards)}")
                print(f"      └─ Transactions: {len(transactions)}")
                
                # Commit every 5 customers to avoid memory issues
                if customer_count % 5 == 0:
                    db.session.commit()
        
        # Add all transactions
        print(f"\n Adding {len(all_transactions)} transactions to database...")
        for txn in all_transactions:
            db.session.add(txn)
        
        db.session.commit()
        
        # Summary statistics
        print("\n" + "="*70)
        print("  POPULATION COMPLETE!")
        print("="*70)
        print(f"\n Summary:")
        print(f"  ├─ Total Customers: {User.query.filter_by(role='buyer').count()}")
        print(f"  ├─ Total Cards: {CreditCard.query.count()}")
        print(f"  ├─ Total Transactions: {Transaction.query.count()}")
        print(f"  ├─ Approved: {Transaction.query.filter_by(status='approved').count()}")
        print(f"  ├─ Declined: {Transaction.query.filter_by(status='declined').count()}")
        print(f"  ├─ Under Review: {Transaction.query.filter_by(status='under_review').count()}")
        print(f"  └─ Fraud Flagged: {Transaction.query.filter_by(is_fraud_predicted=True).count()}")
        
        print("\n Database successfully populated!")
        print("\n" + "="*70)
        print("  LOGIN CREDENTIALS")
        print("="*70)
        print("\n ADMIN LOGIN:")
        print("  Username: admin")
        print("  Password: admin123")
        print("\n CUSTOMER LOGINS:")
        print("  Password for all customers: password123")
        print("\nExample customer usernames:")
        sample_users = User.query.filter_by(role='buyer').limit(5).all()
        for user in sample_users:
            print(f"  - {user.username}")
        print("\n")

if __name__ == '__main__':
    populate_database()