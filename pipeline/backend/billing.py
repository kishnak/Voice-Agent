import os
import hmac
import hashlib
from backend.telephony import is_local_mock_mode

try:
    import razorpay
except ImportError:
    razorpay = None

# Locked Plans (28 Nov 2026 / Step 179 — India-Resident COGS, GST-Unregistered)
PLANS = {
    "starter": {
        "price": 299900,
        "annual_monthly_price": 269900,
        "minutes": 300,
        "channels": 1,
        "numbers": 1,
        "overage_inr_per_min": 8,
    },
    "growth": {
        "price": 499900,
        "annual_monthly_price": 449900,
        "minutes": 800,
        "channels": 2,
        "numbers": 1,
        "overage_inr_per_min": 8,
    },
    "agency": {
        "price": 1299900,
        "annual_monthly_price": 1169900,
        "minutes": 2000,
        "channels": 4,
        "numbers": 2,
        "overage_inr_per_min": 8,
    },
}

OVERAGE_INR_PER_MIN = 8
ADDON_DID_INR_PER_MO = 499
ADDON_CHANNEL_INR_PER_MO = 299


def get_razorpay_client():
    if razorpay is None:
        return None
    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if key_id and key_secret:
        return razorpay.Client(auth=(key_id, key_secret))
    return None


def verify_razorpay_webhook(payload: str, signature: str) -> bool:
    """Fail-closed Razorpay webhook verifier."""
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    if not secret or not signature:
        return is_local_mock_mode()

    client = get_razorpay_client()
    if client:
        try:
            client.utility.verify_webhook_signature(payload, signature, secret)
            return True
        except Exception:
            return False

    # Fallback HMAC check if secret is configured without Razorpay SDK key_id/key_secret
    expected = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
