"""
app.py
BMW Sales Prediction AI — Flask Backend

Run:
    python app.py
    OR
    flask run
"""

import os
import pickle
import threading
import time
import numpy as np
import pandas as pd

from flask import Flask, request, jsonify, render_template

# ── INIT ──────────────────────────────────────────────────────────────────────
app = Flask(__name__)

# ── LOAD ARTIFACTS ────────────────────────────────────────────────────────────
BASE = os.path.dirname(os.path.abspath(__file__))

def _load(name):
    path = os.path.join(BASE, name)
    if not os.path.exists(path):
        raise FileNotFoundError(
            f"'{name}' not found. Run train_model.py first."
        )
    with open(path, "rb") as f:
        return pickle.load(f)

try:
    model         = _load("model.pkl")
    scaler        = _load("scaler.pkl")
    enc_region    = _load("encoder_region.pkl")
    enc_model_pkl = _load("encoder_model.pkl")
    feature_cols  = _load("feature_columns.pkl")
    print("[OK] All model artifacts loaded.")
except FileNotFoundError as e:
    print(f"[WARN] {e}")
    model = scaler = enc_region = enc_model_pkl = feature_cols = None

# ── VALID VALUES (keep in sync with training data) ─────────────────────────
VALID_REGIONS = ["Europe", "China", "USA", "RestOfWorld"]
VALID_MODELS  = ["3 Series", "5 Series", "X3", "X5", "X7", "i4", "iX", "MINI"]

# ── CHART DATA (yearly avg actual vs predicted from full dataset) ──────────
CHART_DATA = {
    "labels":    [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
    "actual":    [7201, 7187, 7908, 7908, 8029, 8275, 8577, 8757],
    "predicted": [7269, 7323, 7521, 7782, 7929, 8141, 8403, 8806],
}

# ── ROUTES ────────────────────────────────────────────────────────────────────
@app.route("/")
def index():
    return render_template(
        "index.html",
        regions=VALID_REGIONS,
        models=VALID_MODELS,
        chart_data=CHART_DATA,
        model_ready=(model is not None),
    )


@app.route("/predict", methods=["POST"])
def predict():
    # ── Check model loaded ────────────────────────────────────────────────
    if model is None:
        return jsonify({"error": "Model not loaded. Run train_model.py first."}), 503

    # ── Parse JSON body ───────────────────────────────────────────────────
    data = request.get_json(force=True, silent=True)
    if not data:
        return jsonify({"error": "Invalid JSON body."}), 400

    # ── Required fields ───────────────────────────────────────────────────
    required = [
        "year", "month", "region", "model",
        "avg_price", "gdp_growth", "fuel_price_index",
        "premium_share", "bev_share",
    ]
    missing = [f for f in required if f not in data or data[f] == ""]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    # ── Type conversion ───────────────────────────────────────────────────
    try:
        year         = int(data["year"])
        month        = int(data["month"])
        region       = str(data["region"]).strip()
        car_model    = str(data["model"]).strip()
        avg_price    = float(data["avg_price"])
        gdp_growth   = float(data["gdp_growth"])
        fuel_idx     = float(data["fuel_price_index"])
        premium_shr  = float(data["premium_share"])
        bev_shr      = float(data["bev_share"])
    except (ValueError, TypeError) as e:
        return jsonify({"error": f"Type conversion error: {str(e)}"}), 400

    # ── Range / value validation ──────────────────────────────────────────
    if not (2000 <= year <= 2100):
        return jsonify({"error": "Year must be between 2000 and 2100."}), 400
    if not (1 <= month <= 12):
        return jsonify({"error": "Month must be between 1 and 12."}), 400
    if region not in VALID_REGIONS:
        return jsonify({"error": f"Region must be one of: {VALID_REGIONS}"}), 400
    if car_model not in VALID_MODELS:
        return jsonify({"error": f"Model must be one of: {VALID_MODELS}"}), 400
    if avg_price <= 0:
        return jsonify({"error": "Avg Price must be positive."}), 400
    if not (0.0 <= bev_shr <= 1.0):
        return jsonify({"error": "BEV Share must be between 0 and 1."}), 400

    # ── Encode categoricals ───────────────────────────────────────────────
    try:
        region_enc    = int(enc_region.transform([region])[0])
        car_model_enc = int(enc_model_pkl.transform([car_model])[0])
    except Exception as e:
        return jsonify({"error": f"Encoding error: {str(e)}"}), 400

    # ── Build feature row (must match FEATURE_COLS order) ─────────────────
    # ["Year","Month","Region_enc","Model_enc",
    #  "Avg_Price_EUR","GDP_Growth","Fuel_Price_Index","Premium_Share","BEV_Share"]
    feature_row = np.array([[
        year, month, region_enc, car_model_enc,
        avg_price, gdp_growth, fuel_idx, premium_shr, bev_shr
    ]], dtype=float)

    # ── Scale + predict ───────────────────────────────────────────────────
    try:
        feature_scaled = scaler.transform(feature_row)
        prediction     = float(model.predict(feature_scaled)[0])
        prediction     = max(0, round(prediction))
    except Exception as e:
        return jsonify({"error": f"Prediction error: {str(e)}"}), 500

    return jsonify({
        "prediction": prediction,
        "inputs": {
            "year": year, "month": month,
            "region": region, "model": car_model,
            "avg_price": avg_price, "gdp_growth": gdp_growth,
            "fuel_price_index": fuel_idx,
            "premium_share": premium_shr, "bev_share": bev_shr,
        }
    })


# ── TRAINING STATE (thread-safe) ──────────────────────────────────────────────
_train_state = {
    "running":  False,
    "progress": 0,        # 0-100
    "stage":    "",
    "done":     False,
    "error":    None,
    "metrics":  None,
    "chart":    None,
}
_train_lock = threading.Lock()


def _set_state(**kwargs):
    with _train_lock:
        _train_state.update(kwargs)


def _run_training(csv_path, cfg=None):
    """Background thread: train model with user hyperparameters."""
    if cfg is None: cfg = {}
    global model, scaler, enc_region, enc_model_pkl, feature_cols, CHART_DATA

    try:
        import warnings
        warnings.filterwarnings("ignore")
        from sklearn.preprocessing import LabelEncoder, StandardScaler
        from sklearn.neural_network import MLPRegressor
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import mean_squared_error, r2_score, mean_absolute_error

        FEATURE_COLS = [
            "Year", "Month", "Region_enc", "Model_enc",
            "Avg_Price_EUR", "GDP_Growth", "Fuel_Price_Index",
            "Premium_Share", "BEV_Share"
        ]

        # Stage 1 — Load
        _set_state(stage="Loading dataset…", progress=8)
        df = pd.read_csv(csv_path)
        if "Revenue_EUR" in df.columns:
            df = df.drop(columns=["Revenue_EUR"])
        time.sleep(0.3)

        # Stage 2 — Encode
        _set_state(stage="Encoding categorical features…", progress=20)
        _enc_region = LabelEncoder()
        _enc_model  = LabelEncoder()
        df["Region_enc"] = _enc_region.fit_transform(df["Region"])
        df["Model_enc"]  = _enc_model.fit_transform(df["Model"])
        time.sleep(0.3)

        # Stage 3 — Scale
        _set_state(stage="Scaling features (StandardScaler)…", progress=35)
        X = df[FEATURE_COLS].values.astype(float)
        y = df["Units_Sold"].values.astype(float)
        _scaler  = StandardScaler()
        X_scaled = _scaler.fit_transform(X)
        time.sleep(0.3)

        # Parse hyperparameters
        hidden_layers  = tuple(int(x) for x in cfg.get("hidden_layers", [64, 32]))
        activation     = cfg.get("activation", "relu")
        solver         = cfg.get("solver", "adam")
        learning_rate  = float(cfg.get("learning_rate", 0.001))
        max_iter       = int(cfg.get("max_iter", 2000))
        alpha          = float(cfg.get("alpha", 0.0001))
        test_size      = float(cfg.get("test_size", 0.2))
        early_stopping = bool(cfg.get("early_stopping", False))

        # Stage 4 — Split
        split_label = f"{int((1-test_size)*100)}/{int(test_size*100)}"
        _set_state(stage=f"Splitting train / test sets ({split_label})…", progress=45)
        X_train, X_test, y_train, y_test = train_test_split(
            X_scaled, y, test_size=test_size, random_state=42
        )
        time.sleep(0.3)

        # Stage 5 — Train
        arch_str = " → ".join(str(n) for n in hidden_layers)
        _set_state(stage=f"Training MLP ({arch_str}) · {solver} · {activation}…", progress=52)
        _mlp = MLPRegressor(
            hidden_layer_sizes=hidden_layers,
            activation=activation,
            solver=solver,
            learning_rate_init=learning_rate,
            max_iter=max_iter,
            random_state=42,
            early_stopping=early_stopping,
            validation_fraction=0.1 if early_stopping else 0.0,
            n_iter_no_change=20 if early_stopping else 10,
            alpha=alpha,
            tol=1e-5,
            verbose=False,
        )
        _mlp.fit(X_train, y_train)
        _set_state(progress=82)

        # Stage 6 — Evaluate
        _set_state(stage="Evaluating model performance…", progress=88)
        y_pred_tr = _mlp.predict(X_train)
        y_pred_te = _mlp.predict(X_test)
        metrics = {
            "r2_train":  round(float(r2_score(y_train, y_pred_tr)), 4),
            "r2_test":   round(float(r2_score(y_test,  y_pred_te)), 4),
            "mse":       round(float(mean_squared_error(y_test, y_pred_te)), 2),
            "rmse":      round(float(mean_squared_error(y_test, y_pred_te) ** 0.5), 2),
            "mae":       round(float(mean_absolute_error(y_test, y_pred_te)), 2),
            "n_iter":    int(_mlp.n_iter_),
            "n_train":   len(X_train),
            "n_test":    len(X_test),
            "config": {
                "hidden_layers": list(hidden_layers),
                "activation": activation, "solver": solver,
                "learning_rate": learning_rate, "max_iter": max_iter,
                "alpha": alpha, "test_size": test_size,
                "early_stopping": early_stopping,
            }
        }

        # Stage 7 — Chart data
        y_all = _mlp.predict(X_scaled)
        df["_pred"] = y_all
        agg = df.groupby("Year").agg(
            Actual=("Units_Sold", "mean"),
            Predicted=("_pred", "mean")
        ).reset_index()
        new_chart = {
            "labels":    agg["Year"].tolist(),
            "actual":    [round(v) for v in agg["Actual"].tolist()],
            "predicted": [round(v) for v in agg["Predicted"].tolist()],
        }

        # Stage 8 — Save pkl
        _set_state(stage="Saving model artifacts…", progress=94)
        for fname, obj in [
            ("model.pkl",          _mlp),
            ("scaler.pkl",         _scaler),
            ("encoder_region.pkl", _enc_region),
            ("encoder_model.pkl",  _enc_model),
            ("feature_columns.pkl", FEATURE_COLS),
        ]:
            with open(os.path.join(BASE, fname), "wb") as f:
                pickle.dump(obj, f)
        time.sleep(0.2)

        # Stage 9 — Reload globals in-process
        _set_state(stage="Reloading model into server…", progress=98)
        model         = _mlp
        scaler        = _scaler
        enc_region    = _enc_region
        enc_model_pkl = _enc_model
        feature_cols  = FEATURE_COLS
        CHART_DATA.update(new_chart)
        time.sleep(0.2)

        _set_state(
            stage="Training complete!",
            progress=100,
            done=True,
            running=False,
            metrics=metrics,
            chart=new_chart,
        )

    except Exception as exc:
        _set_state(
            running=False, done=True,
            error=str(exc),
            stage="Training failed.",
        )


@app.route("/train", methods=["POST"])
def train():
    with _train_lock:
        if _train_state["running"]:
            return jsonify({"error": "Training already in progress."}), 409

    csv_path = os.path.join(BASE, "bmw_global_sales_2018_2025.csv")
    if not os.path.exists(csv_path):
        return jsonify({"error": "Dataset CSV not found on server."}), 404

    # Reset state
    _set_state(running=True, progress=0, done=False,
               error=None, metrics=None, chart=None,
               stage="Initializing…")

    # Parse config from request body
    body = request.get_json(force=True, silent=True) or {}
    cfg  = body.get("config", {})
    t = threading.Thread(target=_run_training, args=(csv_path, cfg), daemon=True)
    t.start()
    return jsonify({"status": "started"})


@app.route("/train_status")
def train_status():
    with _train_lock:
        return jsonify(dict(_train_state))


@app.route("/health")
def health():
    return jsonify({
        "status": "ok",
        "model_loaded": model is not None,
        "valid_regions": VALID_REGIONS,
        "valid_models":  VALID_MODELS,
    })


# ── ENTRY POINT ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)