"""
train_model.py
BMW Sales Prediction AI — Training Script

Run:
    python train_model.py

Outputs:
    model.pkl, scaler.pkl,
    encoder_region.pkl, encoder_model.pkl,
    feature_columns.pkl
"""

import pandas as pd
import numpy as np
import pickle
import os
import warnings
warnings.filterwarnings("ignore")

from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.neural_network import MLPRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score, mean_absolute_error

# ── CONFIG ────────────────────────────────────────────────────────────────────
CSV_PATH    = "bmw_global_sales_2018_2025.csv"
MODEL_OUT   = "model.pkl"
SCALER_OUT  = "scaler.pkl"
ENC_REG_OUT = "encoder_region.pkl"
ENC_MOD_OUT = "encoder_model.pkl"
FEAT_OUT    = "feature_columns.pkl"

FEATURE_COLS = [
    "Year", "Month", "Region_enc", "Model_enc",
    "Avg_Price_EUR", "GDP_Growth", "Fuel_Price_Index",
    "Premium_Share", "BEV_Share"
]

# ── LOAD DATA ─────────────────────────────────────────────────────────────────
print("=" * 60)
print("  BMW Sales Prediction AI — Model Training")
print("=" * 60)

if not os.path.exists(CSV_PATH):
    raise FileNotFoundError(
        f"Dataset not found: {CSV_PATH}\n"
        "Place bmw_global_sales_2018_2025.csv in the same folder."
    )

df = pd.read_csv(CSV_PATH)
print(f"\n[+] Loaded dataset : {len(df):,} rows x {len(df.columns)} columns")

# Drop Revenue_EUR — prevents data leakage
if "Revenue_EUR" in df.columns:
    df = df.drop(columns=["Revenue_EUR"])
    print("[+] Dropped Revenue_EUR (data leakage prevention)")

# ── ENCODE CATEGORICAL ────────────────────────────────────────────────────────
enc_region = LabelEncoder()
enc_model  = LabelEncoder()

df["Region_enc"] = enc_region.fit_transform(df["Region"])
df["Model_enc"]  = enc_model.fit_transform(df["Model"])

print(f"[+] Region classes : {list(enc_region.classes_)}")
print(f"[+] Model  classes : {list(enc_model.classes_)}")

# ── PREPARE X / y ─────────────────────────────────────────────────────────────
X = df[FEATURE_COLS].values.astype(float)
y = df["Units_Sold"].values.astype(float)

print(f"\n[+] Features X     : {X.shape}")
print(f"[+] Target y       : {y.shape}  (mean={y.mean():.0f}, std={y.std():.0f})")

# ── SCALE ─────────────────────────────────────────────────────────────────────
scaler   = StandardScaler()
X_scaled = scaler.fit_transform(X)
print("[+] Applied StandardScaler")

# ── TRAIN / TEST SPLIT ────────────────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X_scaled, y, test_size=0.2, random_state=42
)
print(f"\n[+] Train samples  : {len(X_train):,}")
print(f"[+] Test  samples  : {len(X_test):,}")

# ── TRAIN MODEL ───────────────────────────────────────────────────────────────
print("\n[~] Training MLPRegressor (64 -> 32) ...")

mlp = MLPRegressor(
    hidden_layer_sizes=(64, 32),
    activation="relu",
    solver="adam",
    learning_rate_init=0.001,
    max_iter=2000,
    random_state=42,
    early_stopping=False,
    alpha=0.0001,
    tol=1e-5,
    verbose=False,
)
mlp.fit(X_train, y_train)
print(f"[+] Training done  (iterations: {mlp.n_iter_})")

# ── EVALUATE ──────────────────────────────────────────────────────────────────
y_pred_train = mlp.predict(X_train)
y_pred_test  = mlp.predict(X_test)

mse_train = mean_squared_error(y_train, y_pred_train)
mse_test  = mean_squared_error(y_test,  y_pred_test)
mae_test  = mean_absolute_error(y_test, y_pred_test)
r2_train  = r2_score(y_train, y_pred_train)
r2_test   = r2_score(y_test,  y_pred_test)
rmse_test = np.sqrt(mse_test)

print("\n" + "-" * 42)
print("  Model Performance")
print("-" * 42)
print(f"  Train  R2   : {r2_train:>10.4f}")
print(f"  Test   R2   : {r2_test:>10.4f}")
print(f"  Train  MSE  : {mse_train:>14,.2f}")
print(f"  Test   MSE  : {mse_test:>14,.2f}")
print(f"  Test   RMSE : {rmse_test:>14,.2f}")
print(f"  Test   MAE  : {mae_test:>14,.2f}")
print("-" * 42)

# ── SAVE ARTIFACTS ────────────────────────────────────────────────────────────
artifacts = [
    (MODEL_OUT,   mlp),
    (SCALER_OUT,  scaler),
    (ENC_REG_OUT, enc_region),
    (ENC_MOD_OUT, enc_model),
    (FEAT_OUT,    FEATURE_COLS),
]
for path, obj in artifacts:
    with open(path, "wb") as f:
        pickle.dump(obj, f)
    print(f"[+] Saved  {path}")

# ── SAMPLE PREDICTIONS ────────────────────────────────────────────────────────
print("\n-- Sample Predictions --")
samples = [
    {"Year":2025,"Month":6, "Region":"Europe","Model":"X5",
     "Avg_Price_EUR":70000,"GDP_Growth":2.5,"Fuel_Price_Index":1.2,"Premium_Share":18.0,"BEV_Share":0.15},
    {"Year":2025,"Month":12,"Region":"China","Model":"iX",
     "Avg_Price_EUR":74849,"GDP_Growth":2.7,"Fuel_Price_Index":1.3,"Premium_Share":14.4,"BEV_Share":0.20},
    {"Year":2024,"Month":3,"Region":"USA","Model":"3 Series",
     "Avg_Price_EUR":48000,"GDP_Growth":2.5,"Fuel_Price_Index":1.3,"Premium_Share":19.0,"BEV_Share":0.12},
]
for s in samples:
    r_e  = int(enc_region.transform([s["Region"]])[0])
    m_e  = int(enc_model.transform([s["Model"]])[0])
    row  = [[s["Year"],s["Month"],r_e,m_e,
             s["Avg_Price_EUR"],s["GDP_Growth"],
             s["Fuel_Price_Index"],s["Premium_Share"],s["BEV_Share"]]]
    row_s = scaler.transform(row)
    pred  = mlp.predict(row_s)[0]
    print(f"  {s['Year']}/{s['Month']:02d} {s['Region']:<12} {s['Model']:<10} -> {pred:>6,.0f} units")

print("\n[OK] All done! Run: flask run  or  python app.py")
