import os
import httpx


async def _send_resend(subject: str, body: str) -> bool:
    api_key = os.getenv('RESEND_API_KEY', '').strip()
    to_email = os.getenv('REPORT_EMAIL', 'fiestasarkenas@gmail.com').strip()
    from_email = os.getenv('RESEND_FROM', 'onboarding@resend.dev').strip()
    if not api_key or not to_email:
        return False
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                'https://api.resend.com/emails',
                headers={'Authorization': f'Bearer {api_key}', 'Content-Type': 'application/json'},
                json={'from': from_email, 'to': [to_email], 'subject': subject, 'text': body},
            )
        return response.is_success
    except Exception:
        return False


def send_management_email(subject: str, body: str) -> bool:
    # Keep API endpoints synchronous while still using Resend's HTTP API.
    import asyncio
    try:
        return asyncio.run(_send_resend(subject, body))
    except RuntimeError:
        # Called from an existing event loop: fall back to a direct synchronous client.
        api_key = os.getenv('RESEND_API_KEY', '').strip()
        to_email = os.getenv('REPORT_EMAIL', 'fiestasarkenas@gmail.com').strip()
        from_email = os.getenv('RESEND_FROM', 'onboarding@resend.dev').strip()
        if not api_key or not to_email:
            return False
        try:
            with httpx.Client(timeout=15) as client:
                response = client.post(
                    'https://api.resend.com/emails',
                    headers={'Authorization': f'Bearer {api_key}', 'Content-Type': 'application/json'},
                    json={'from': from_email, 'to': [to_email], 'subject': subject, 'text': body},
                )
            return response.is_success
        except Exception:
            return False
