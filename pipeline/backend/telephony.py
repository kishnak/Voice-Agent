import os
import hmac
import hashlib
import base64


def is_local_mock_mode() -> bool:
    return (
        os.getenv("APP_ENV", "").strip().lower() == "local_dev"
        and os.getenv("MOCK_MODE", "").strip().lower() == "true"
    )


def verify_exotel_signature(body: bytes, signature: str) -> bool:
    """Verifies HMAC SHA256 signature from Exotel webhook. Fail-closed outside local_dev mock."""
    token = os.getenv("EXOTEL_API_TOKEN", "").strip()
    if not token or not signature:
        return is_local_mock_mode()
    digest = hmac.new(token.encode(), body, hashlib.sha256).digest()
    expected_hex = digest.hex()
    expected_b64 = base64.b64encode(digest).decode()
    return hmac.compare_digest(expected_hex, signature) or hmac.compare_digest(expected_b64, signature)


def verify_twilio_signature(url: str, params: dict, signature: str) -> bool:
    """Verifies HMAC SHA1 signature from Twilio webhook. Fail-closed outside local_dev mock."""
    token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    if not token or not signature:
        return is_local_mock_mode()
    s = url + "".join(f"{k}{params[k]}" for k in sorted(params.keys()))
    expected = hmac.new(token.encode(), s.encode(), hashlib.sha1).digest()
    return hmac.compare_digest(base64.b64encode(expected).decode(), signature)


def verify_voicelink_webhook(authorization: str | None) -> bool:
    """Verifies VoiceLink static Bearer webhook header in constant time. Fail-closed outside local_dev mock."""
    secret = os.getenv("VOICELINK_WEBHOOK_SECRET", "").strip()
    if not secret or not authorization:
        return is_local_mock_mode()
    auth = authorization.strip()
    if not auth.lower().startswith("bearer "):
        return False
    token = auth[7:].strip()
    if not token:
        return False
    return hmac.compare_digest(token, secret)


def verify_internal_secret(header_secret: str | None) -> bool:
    """Verifies X-Internal-Secret for internal endpoints such as /retention/purge."""
    secret = os.getenv("INTERNAL_API_SECRET", "").strip()
    if not secret or not header_secret:
        return is_local_mock_mode()
    return hmac.compare_digest(header_secret.strip(), secret)
