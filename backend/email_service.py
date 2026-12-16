import os
import smtplib
from email.message import EmailMessage


def send_email(to: str, subject: str, body: str):
    """Send an email. If SMTP is not set, just print it (good for testing)."""
    host = os.getenv("SMTP_HOST")
    if not to:
        return
    if not host:
        print(f"\n--- EMAIL (not sent, SMTP not set) ---\nTo: {to}\nSubject: {subject}\n{body}\n--------------------------------------\n")
        return

    msg = EmailMessage()
    msg["From"] = os.getenv("SMTP_FROM", "noreply@example.com")
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", 587))) as server:
            server.starttls()
            server.login(os.getenv("SMTP_USER"), os.getenv("SMTP_PASSWORD"))
            server.send_message(msg)
    except Exception as e:
        # an email problem should never break the order
        print("Email failed:", e)
