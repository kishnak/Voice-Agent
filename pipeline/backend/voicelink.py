import os
import httpx

DEFAULT_VOICELINK_BASE_URL = "https://app.voicelink.co.in/api"

_AUDIO_FORMAT_ALIASES = {
    "alaw": "alaw",
    "ulaw": "ulaw",
    "l16": "l16",
    "pcm_8k": "l16",
    "l16_16k": "l16_16k",
    "pcm_16k": "l16_16k",
}


def resolve_voicelink_audio_format(fmt: str | None = None) -> str:
    raw = str(fmt if fmt is not None else os.getenv("VOICELINK_AUDIO_FORMAT", "alaw")).strip().lower()
    return _AUDIO_FORMAT_ALIASES.get(raw, "alaw")


def resolve_voicelink_noise_cancel() -> int:
    raw = os.getenv("VOICELINK_NOISE_CANCEL", "1").strip().lower()
    return 0 if raw in ("0", "false", "no", "off") else 1


class VoiceLinkService:
    """Reseller & Pipecat provisioning client for VoiceLink (Strictly Inbound Only)."""

    def __init__(self):
        self.base_url = os.getenv("VOICELINK_BASE_URL", DEFAULT_VOICELINK_BASE_URL).rstrip("/")
        self._token = os.getenv("VOICELINK_API_TOKEN", "").strip()
        self.username = os.getenv("VOICELINK_USERNAME", "").strip()
        self.password = os.getenv("VOICELINK_PASSWORD", "").strip()

    async def _get_token(self) -> str:
        if self._token:
            return self._token
        if not self.username or not self.password:
            return ""
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.post(
                f"{self.base_url}/v1/auth/login",
                json={"username": self.username, "password": self.password},
            )
            r.raise_for_status()
            data = r.json()
            self._token = data.get("access_token") or data.get("token") or (data.get("data") or {}).get("token") or ""
            return self._token

    async def _request(self, method: str, path: str, *, json_body: dict | None = None, params: dict | None = None) -> dict:
        token = await self._get_token()
        if not token:
            return {"mock": True, "path": path, "payload": json_body or params or {}}
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.request(method, f"{self.base_url}{path}", headers=headers, json=json_body, params=params)
            r.raise_for_status()
            return r.json() if r.content else {"ok": True}

    async def create_static_websocket_bot(
        self,
        *,
        bot_name: str,
        websocket_url: str,
        webhook_url: str,
        client_id: int | str | None = None,
        audio_format: str | None = None,
        noise_cancel: int | None = None,
    ) -> dict:
        """
        Register VoiceLink Static WebSocket Bot with mandatory safety guards:
          - websocket_api = 0 (OFF — if 1, VoiceLink drops <1s with cause code 32)
          - audio_format = "alaw" by default (supports pcm_16k / l16_16k / pcm_8k via VOICELINK_AUDIO_FORMAT)
          - noise_cancel = 1 by default (configurable via VOICELINK_NOISE_CANCEL)
        """
        resolved_fmt = resolve_voicelink_audio_format(audio_format)
        resolved_nc = int(noise_cancel) if noise_cancel is not None else resolve_voicelink_noise_cancel()
        payload = {
            "bot_name": bot_name,
            "websocket_url": websocket_url,
            "webhook_url": webhook_url,
            "audio_format": resolved_fmt,
            "websocket_api": 0,
            "noise_cancel": 1 if resolved_nc else 0,
            "status": 1,
        }
        if client_id is not None:
            payload["client_id"] = client_id
        return await self._request("POST", "/v1/websocket-bot/create", json_body=payload)

    async def bind_inbound_did(
        self,
        *,
        did_number: str,
        inbound_websocket_bot_id: int | str,
        client_id: int | str | None = None,
        call_recording: int | None = None,
    ) -> dict:
        """
        Bind DID strictly for INBOUND answering:
          - for_inbound_call = 3 (WebSocket Bot)
          - for_outbound_call = 4 (Only answer — blocks outbound traffic)
          - call_recording = 0 (Privacy / transcript-only mode) when opted in
        """
        payload = {
            "did_number": did_number,
            "for_inbound_call": 3,
            "inbound_websocket_bot_id": inbound_websocket_bot_id,
            "for_outbound_call": 4,
        }
        if client_id is not None:
            payload["client_id"] = client_id
        if call_recording is not None:
            payload["call_recording"] = int(call_recording)
        return await self._request("POST", "/v1/call-routing/create", json_body=payload)

    async def register_call_event_webhook(
        self,
        *,
        client_id: int | str,
        did_id: int | str,
        api_url: str,
        webhook_secret: str,
        api_name: str = "KishnaxAI Webhook",
    ) -> dict:
        """Configure Call Event API with static Authorization: Bearer <secret> header."""
        payload = {
            "client_id": client_id,
            "did_id": did_id,
            "api_name": api_name,
            "api_url": api_url,
            "api_method": "POST",
            "status": 1,
            "trigger_events": ["initiated", "connected", "hangup"],
            "call_types": ["inbound"],
            "parameter_mappings": [
                {"source": "header1", "api_key": "Authorization", "api_key_val": f"Bearer {webhook_secret}"},
                {"source": "unique_id", "api_key": "call_id", "api_key_val": ""},
                {"source": "customer_number", "api_key": "caller", "api_key_val": ""},
                {"source": "recording_path", "api_key": "recording_url", "api_key_val": ""},
            ],
        }
        return await self._request("POST", "/v1/call-event-api/create", json_body=payload)

    async def create_isolated_reseller_client(self, *, first_name: str, last_name: str, username: str, email: str, password: str, channel_count: int = 1) -> dict:
        """Create hidden reseller client with wallet_bypass=1 so clients never access VoiceLink portal directly."""
        payload = {
            "first_name": first_name,
            "last_name": last_name,
            "username": username,
            "email": email,
            "password": password,
            "channel_count": channel_count,
            "plan_type": "pay_as_you_go",
            "wallet_bypass": 1,
            "is_active": 1,
        }
        return await self._request("POST", "/v1/reseller/client/create", json_body=payload)

    async def request_bfsi_160_did(self, *, use_case: str, client_id: int | str | None = None) -> dict:
        """Request regulated TRAI 160-series DID for BFSI/NBFC/Insurance tenants."""
        payload = {
            "series": "160",
            "dlt_confirmed": 1,
            "use_case": use_case,
        }
        if client_id is not None:
            payload["client_id"] = client_id
        return await self._request("POST", "/v1/reseller/did-purchase-request", json_body=payload)

    async def release_tenant_resources(
        self,
        *,
        did_ids: list[str] | None = None,
        channel_count: int | None = None,
        client_id: int | str | None = None,
        release_mode: int = 2,
    ) -> dict:
        """Churn auto-release guard against VoiceLink auto_renew=1 monthly fees."""
        results = {}
        if did_ids:
            results["did_release"] = await self._request(
                "POST",
                "/v1/reseller/did/release",
                json_body={"did_ids": ",".join(str(d) for d in did_ids[:100])},
            )
        if channel_count and channel_count > 0:
            payload = {"channel_count": channel_count, "release_mode": release_mode}
            if client_id is not None:
                payload["client_id"] = client_id
            results["channel_release"] = await self._request("POST", "/v1/reseller/channel/release", json_body=payload)
        return results

    async def get_reseller_profile(self) -> dict:
        return await self._request("GET", "/v1/reseller/profile")

    async def list_websocket_management(self) -> dict:
        return await self._request("GET", "/v1/websocket-management/list")
