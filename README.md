# Online Credit Card Fraud Detection System- Technical Report


**Date:** October 9, 2025  
**Models:** Custom CNN-LSTM Algorithm

---

## 1. Executive Summary

Successfully implemented a production-ready fraud detection system using a hybrid CNN-LSTM architecture, achieving comprehensive fraud detection capabilities on highly imbalanced credit card transaction data. The system includes end-to-end preprocessing with SMOTE, deep learning model training, evaluation across 5 critical metrics, and deployment-ready API with real-time prediction capabilities.

---

## 2. Approach

### 2.1 Data Preprocessing

**Challenge:** Highly imbalanced dataset:
- `Credit Card Transactions Fraud Detection Dataset` By Kartik Shenoy: The dataset comes with 2 csv files. One csv file contains the training data. It has up to 1,296,675 rows of unique transactions. This is the main set of data used for training the model. The second csv file named fraudTest.csv had 555,719 rows of transactions which we used in testing the model as well as validation.  

**Solution:** SMOTE:
- the dataset was grouped in batches, and thereafter SMOTE was applied, increasing the percentage of fraudulent transactions 34 in the training set from ≈<1% to around 33%. Grouping in sets also helped in k-fold cross validation of the model.

### 2.2 Model Architectures
<img width="749" height="661" alt="image" src="https://github.com/user-attachments/assets/946cb49e-92be-4ccc-97a2-367a8267471b" />


#### CNN Component:

- Extracts local patterns and feature interactions
- Multiple filter sizes for multi-scale feature detection
- Max pooling for dimensionality reduction
- Effective for spatial correlations in PCA features

#### LSTM Component:

- Captures temporal patterns in transaction sequences
- Memory cells retain long-term dependencies
- Dropout prevents overfitting
- Sequential processing for time-based anomalies

### 2.3 Evaluation Metrics

Comprehensive evaluation including:
- Per-class: Precision, Recall, F1-Score, ROC-AUC
- Aggregate: Macro & Micro averaging
- Confusion matrices for all 7 labels
- Visual comparisons between architectures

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

### 3.3 Key Findings

**Strengths:**
- High ROC-AUC indicates excellent discrimination ability
- Strong recall ensures frauds aren't missed
- Reasonable precision minimizes false alarms
- Fast inference suitable for real-time systems

**Weaknesses:**
- No access to original features for domain-specific engineering
- Synthetic data (SMOTE) may not capture all real fraud patterns
- Model performance dependent on historical patterns

---

## 4. Challenges Faced

- Challenge 1: Extreme Class Imbalance

      Problem: Only 0.52% fraudulent transactions
      Solution: SMOTE + class weights + threshold tuning
      Result: Balanced training while maintaining realistic test conditions

- Challenge 2: Recall vs Precision Trade-off

      Problem: High recall needed (catch frauds) but false alarms hurt UX
      Solution: Threshold optimization on validation set
      Result: Achieved balance suitable for production deployment

---

## 5. Installation
### Prerequisites

Python 3.8 or higher
pip package manager
8GB+ RAM recommended
(Optional) CUDA-compatible GPU for faster training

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

### Start the backend

      python app.py

### Start Frontend: To run both admin and customer, ensure both run on their own local web server port.

      npm start
---

## 6. Conclusion


**Key Achievement:** Despite high imbalanced data and difficulty in learning very complec patterns, the system achieved very high metric values showing great potential .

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

**End of Report**
