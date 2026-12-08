"""Plain SMTP email. Without SMTP_HOST configured, emails are logged instead of sent,
so local development never needs a mail server.

`send` is called inside the request, before the change it announces is committed, and
raises EmailError when the mail server refuses it. Callers roll back on that, so a
school is never registered, approved or rejected without being told."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from .config import settings

logger = logging.getLogger("pca.email")


class EmailError(Exception):
    """The email could not be handed to the mail server. `bad_recipient` is True when the
    server refused the To address itself (a typo the user can fix)."""

    def __init__(self, message: str, bad_recipient: bool = False):
        super().__init__(message)
        self.bad_recipient = bad_recipient


def _tls_context() -> ssl.SSLContext:
    context = ssl.create_default_context()
    if settings.smtp_ca_file:
        context.load_verify_locations(cafile=settings.smtp_ca_file)
    return context


def send(to: str, subject: str, body: str) -> None:
    if not settings.smtp_host:
        logger.warning("SMTP not configured; email not sent.\nTo: %s\nSubject: %s\n\n%s", to, subject, body)
        return
    msg = EmailMessage()
    msg["From"] = settings.mail_from
    msg["To"] = to
    msg["Subject"] = subject
    if settings.office_email:
        msg["Reply-To"] = settings.office_email
    msg.set_content(body)
    try:
        if settings.smtp_security == "ssl":
            server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=_tls_context(), timeout=20)
        else:
            server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
            if settings.smtp_security == "starttls":
                server.starttls(context=_tls_context())
        with server:
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
    except smtplib.SMTPRecipientsRefused as e:
        logger.warning("Mail server refused recipient %s (%s): %s", to, subject, e)
        raise EmailError(f"the mail server refused the address {to}", bad_recipient=True) from e
    except smtplib.SMTPAuthenticationError as e:
        logger.error("SMTP login failed for %s: %s", settings.smtp_user, e)
        raise EmailError("the mail server rejected the SMTP username or password") from e
    except smtplib.SMTPSenderRefused as e:
        logger.error("SMTP refused sender %s: %s", settings.mail_from, e)
        raise EmailError(f"the mail server refused the sender address {settings.mail_from}") from e
    except (smtplib.SMTPException, OSError) as e:
        logger.exception("Failed to send email to %s (%s)", to, subject)
        raise EmailError(f"could not reach the mail server ({type(e).__name__}: {e})") from e


_SIGNATURE = "\n\nPratapgarh Chess Association"


def application_received(to: str, school_name: str, app_ref: str) -> None:
    send(
        to,
        f"Application received: {school_name}",
        f"Thank you. Your registration for {school_name} (ref {app_ref}) has been received "
        "and is queued for verification by the Pratapgarh Chess Association.\n\n"
        "We'll email you here once it has been reviewed." + _SIGNATURE,
    )


def school_approved(to: str, school_name: str, code: str) -> None:
    send(
        to,
        f"Approved: {school_name} ({code})",
        f"{school_name} has been approved. Your school code is {code}.\n\n"
        f"You can now log in and register your players: {settings.frontend_url}/login" + _SIGNATURE,
    )


def school_rejected(to: str, school_name: str, reason: str) -> None:
    send(
        to,
        f"Registration not approved: {school_name}",
        f"Your registration for {school_name} was not approved.\n\nReason: {reason}\n\n"
        f"You can correct your details and resubmit from your school profile: {settings.frontend_url}/school/profile"
        + _SIGNATURE,
    )


_ROLE_LABELS = {"admin": "Admin", "reviewer": "Reviewer", "viewer": "Viewer"}


def staff_invite(to: str, role: str, link: str) -> None:
    send(
        to,
        "Your Pratapgarh Chess Association portal account",
        f"You've been given a {_ROLE_LABELS.get(role, role)} account on the Pratapgarh Chess Association "
        f"registration portal.\n\nSet your password here (valid for 3 days):\n{link}\n\n"
        f"After that, log in at {settings.frontend_url}/login with this email address." + _SIGNATURE,
    )


def password_reset(to: str, link: str) -> None:
    send(
        to,
        "Reset your password",
        f"Someone asked to reset the password for this account.\n\nReset it here (valid for 1 hour):\n{link}\n\n"
        "If this wasn't you, you can ignore this email." + _SIGNATURE,
    )
