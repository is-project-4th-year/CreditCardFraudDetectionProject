# Online Credit Card Fraud Detection System- Technical Report


**Date:** December 1, 2025  
**Models:** Custom CNN-LSTM Algorithm, compared to CNN && LSTM

---

## 1. Executive Summary

Successfully implemented a production-ready fraud detection system using a hybrid CNN-LSTM architecture, achieving comprehensive fraud detection capabilities on highly imbalanced credit card transaction data. The system includes end-to-end preprocessing with SMOTE, deep learning model training, evaluation across 5 critical metrics, and deployment-ready API with real-time prediction capabilities.

---

## 2. Approach

### 2.1 Data Preprocessing

**Challenge:** Highly imbalanced dataset:
- `Credit Card Transactions Fraud Detection Dataset` By Kartik Shenoy: The dataset comes with 2 csv files. One csv file contains the training data. It has up to 1,296,675 rows of unique transactions. This is the main set of data used for training the model. The second csv file named fraudTest.csv had 555,719 rows of transactions which we used in testing the model as well as validation. Out of all transactions, only 0.52% were fraudulent. 

**Solution:** SMOTE:
- The dataset was grouped in batches, and thereafter SMOTE was applied, increasing the percentage of fraudulent transactions in the training set from ≈<1% to around 33%. Grouping in sets also helped in k-fold cross validation of the model.

### 2.2 Model Architectures
<img width="749" height="661" alt="image" src="https://github.com/user-attachments/assets/946cb49e-92be-4ccc-97a2-367a8267471b" />


#### CNN Component:

- Extracts local patterns and feature interactions
- Multiple filter sizes for multi-scale feature detection
- Max pooling for dimensionality reduction

#### LSTM Component:

- Captures temporal patterns in transaction sequences
- Memory cells retain long-term dependencies
- Dropout prevents overfitting
- Sequential processing for time-based anomalies

---

## 3. Results Summary

### 3.1 Model Performance Comparison
- Small comparison done between the hybrid CNN-LSTM and CNN, LSTM separately. 

### 3.2 Per-Label Performance 

| Label | LSTM | CNN | CNN-LSTM |
|-------|------|------|---------|
| Accuracy | 0.904 | 0.9280 | 0.9492 |
| Precision | 0.577 | 0.6494 | 0.7242 |
| Recall | 0.9317 | 0.9489 | 0.9724 |
| F1-Score | 0.7127 | 0.7710 | 0.8301 |
| ROC-AUC | 0.9454 | 0.9628 | 0.9944 |

These metrics show how much more of an improvement the hybrid CNN-LSTM algorithm is as compared to the base CNN and LSTM as separate algorithms, thus justifying its use.  
<img width="789" height="708" alt="image" src="https://github.com/user-attachments/assets/96022fc4-e19a-4dc7-91bd-1448faab5210" />

### 3.3 Key Findings

**Strengths:**
- High ROC-AUC indicates excellent discrimination ability
- Strong recall ensures frauds aren't missed
- Reasonable precision minimizes false alarms
- Fast inference suitable for real-time systems

**Weaknesses:**
- No access to original features for domain-specific engineering
- Synthetic data (SMOTE) may not capture all real fraud patterns

---

## 4. Challenges Faced

- Challenge 1: Extreme Class Imbalance

      Problem: Only 0.52% fraudulent transactions
      Solution: SMOTE + class weights + threshold tuning
      Result: Balanced training while maintaining realistic test conditions

- Challenge 2: Recall vs Precision Trade-off

      Problem: High recall needed (to catch frauds) but false alarms were high
      Solution: Threshold optimization on validation set
      Result: Achieved balance suitable for production deployment

---

## 5. Installation
### Prerequisites

- Python 3.8 or higher
- pip package manager
- 8GB+ RAM recommended
- 500 GB SDD/HDD Recommended for storing app files
- React and Nodejs for javascript code

### Create Virtual Environment
On macOS/Linux:

      bashpython3 -m venv venv
      source venv/bin/activate
      
On Windows:

      bashpython -m venv venv
      venv\Scripts\activate

### Install Dependencies

      bash# Upgrade pip
      pip install --upgrade pip

### Install required packages

      pip install -r requirements.txt

### Start the servers

To run the servers, ensure you navigate to the required directory first before running the correct command. Below are the commands to move to the directories and to start the backend and web servers.

### Start the backend
      cd backend
      python app.py

### Start Frontend: To run both admin and customer, ensure both run on their own local web server port.
      cd frontend/admin/admin-dashboard
      npm start


      cd frontend/customer/customer-portal
      npm start
---

## 6. Conclusion


**Key Achievement:** Despite high imbalanced data and difficulty in learning very complex patterns, the system achieved very high metric values showing great potential.

### Future Improvements
- Model Explainability
  
      SHAP values for feature importance
      LIME for individual predictions
      Attention visualization for LSTM
  
- Advanced Architectures

      Transformer-based models (attention mechanisms)
      Autoencoders for anomaly detection
      Graph Neural Networks (transaction networks)

- Reinforcement Learning

      Adaptive fraud detection
      Learn from investigator feedback
      Continuously improve decision policies


---

## 7. Appendix

### Deliverables Checklist

- [x] Online fraud detection model
- [x] User interface implementing model
- [x] Proposal documentation
- [x] A full technical report of the system
- [x] Metrics & visualizations
- [x] README with usage instructions


### Repository Structure

```
Online Credit Card Fraud detection System/
├── backend/
│   ├── ml-model/                    # Model files
|        ├──encoder.pki
|        ├──features.pki
|        ├──model.pki
|        ├──scalwr.pki
|   ├──Populate.py              #Populate DB for tests
│   └── app.py/                 # Backend code with API calls
├── Frontend/
│   ├── admin/                   #Folder with admin files
│   ├── customer/                #Folder with customer files
└── README.md                   # User documentation
```

### Computational Environment

- **Hardware:** Lenovo base laptop
- **Memory:** 8GB RAM
- **Compute:** CPU-only 
- **OS:** Windows
- **Python:** 3.8+
- **Key Libraries:** tensorflow, Scikit-learn, imbalanced-learn, numpy, pandas


---
## License

MIT License

---
**End of Report**
