"""
Email Dispatch Service for ArtistHub.
Supports SMTP delivery when EMAIL_HOST is configured, and cleanly falls back
to saving branded HTML emails into /backend/dev-outbox + MongoDB db.sent_emails
for local demonstration and admin inspection.
"""

import os
import json
import smtplib
import logging
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication
from typing import Optional

from app.core.config import settings
from app.core.i18n import t_msg

logger = logging.getLogger("artisthub.email")


def _render_branded_html(title: str, preheader: str, body_html: str, lang: str = "en") -> str:
    safe_lang = lang if lang in ("en", "mr", "hi") else "en"
    subtitle = {
        "mr": "महाराष्ट्र रंगभूमी आणि चित्रपट कलावंत मंच",
        "hi": "महाराष्ट्र रंगमंच एवं सिनेमा कलाकार मंच",
    }.get(safe_lang, "Maharashtra Performing Arts & Cinema Network")
    footer_note = {
        "mr": f'ArtistHub India • पुणे व मुंबई • मदतीसाठी संपर्क: <a href="{settings.FRONTEND_URL}/contact" style="color:#B45F0A;">सहाय्य केंद्र</a>',
        "hi": f'ArtistHub India • पुणे व मुंबई • सहायता के लिए देखें: <a href="{settings.FRONTEND_URL}/contact" style="color:#B45F0A;">सहायता केंद्र</a>',
    }.get(safe_lang, f'ArtistHub India • Pune & Mumbai • Need help? Visit <a href="{settings.FRONTEND_URL}/contact" style="color:#B45F0A;">Support</a>')
    return f"""<!DOCTYPE html>
<html lang="{safe_lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background-color:#FAF6EE;font-family:'Noto Sans Devanagari','Kohinoor Devanagari','Inter',Arial,sans-serif;color:#1C1917;">
  <span style="display:none!important;">{preheader}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF6EE;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E3D3AE;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background-color:#5B1A24;padding:24px 32px;text-align:left;">
              <div style="font-family:'Noto Serif Devanagari',Georgia,serif;font-size:24px;font-weight:bold;color:#F5EBDD;">
                Artist<span style="color:#E8A33D;">Hub</span> <span style="font-size:13px;font-style:italic;color:#E8A33D;">कलाकार</span>
              </div>
              <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#E3D3AE;margin-top:4px;">
                {subtitle}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;line-height:1.65;">
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FFFBF3;border-top:1px solid #E3D3AE;padding:18px 32px;font-size:11px;color:#6B6258;">
              {footer_note}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_email_sync(
    to_email: str,
    subject: str,
    html_body: str,
    category: str = "transactional",
    attachment_bytes: Optional[bytes] = None,
    attachment_filename: Optional[str] = None,
) -> dict:
    """
    Synchronously delivers email via SMTP if configured, otherwise writes to dev-outbox.
    Safe to run inside FastAPI BackgroundTasks so checkout never blocks or fails.
    """
    now = datetime.utcnow()
    delivery_mode = "smtp" if settings.EMAIL_HOST else "dev_outbox"
    error_msg = None
    outbox_path = None

    if settings.EMAIL_HOST:
        try:
            msg = MIMEMultipart("mixed")
            msg["Subject"] = subject
            msg["From"] = settings.EMAIL_FROM
            msg["To"] = to_email
            msg.attach(MIMEText(html_body, "html"))

            if attachment_bytes and attachment_filename:
                part = MIMEApplication(attachment_bytes, Name=attachment_filename)
                part["Content-Disposition"] = f'attachment; filename="{attachment_filename}"'
                msg.attach(part)

            with smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT, timeout=10) as server:
                server.starttls()
                if settings.EMAIL_USER and settings.EMAIL_PASS:
                    server.login(settings.EMAIL_USER, settings.EMAIL_PASS)
                server.sendmail(settings.EMAIL_FROM, [to_email], msg.as_string())
        except Exception as exc:
            logger.warning("SMTP dispatch failed (%s), falling back to dev-outbox", exc)
            delivery_mode = "dev_outbox_fallback"
            error_msg = str(exc)

    # Always archive to dev-outbox when in dev/mock/fallback so it can be inspected & demonstrated
    if delivery_mode != "smtp":
        os.makedirs(settings.DEV_OUTBOX_DIR, exist_ok=True)
        safe_ts = now.strftime("%Y%m%d_%H%M%S_%f")
        safe_email = to_email.replace("@", "_at_").replace("/", "_")
        html_filename = f"{safe_ts}_{safe_email}.html"
        outbox_path = os.path.join(settings.DEV_OUTBOX_DIR, html_filename)
        with open(outbox_path, "w", encoding="utf-8") as f:
            f.write(html_body)

        meta_filename = f"{safe_ts}_{safe_email}.json"
        with open(os.path.join(settings.DEV_OUTBOX_DIR, meta_filename), "w", encoding="utf-8") as f:
            json.dump(
                {
                    "to_email": to_email,
                    "subject": subject,
                    "category": category,
                    "delivery_mode": delivery_mode,
                    "html_file": html_filename,
                    "has_attachment": bool(attachment_bytes),
                    "attachment_filename": attachment_filename,
                    "error": error_msg,
                    "created_at": now.isoformat(),
                },
                f,
                indent=2,
            )

    return {
        "to_email": to_email,
        "subject": subject,
        "category": category,
        "delivery_mode": delivery_mode,
        "outbox_path": outbox_path,
        "error": error_msg,
        "created_at": now,
    }


async def dispatch_email_and_log(
    db,
    to_email: str,
    subject: str,
    title: str,
    preheader: str,
    body_html: str,
    category: str = "transactional",
    attachment_bytes: Optional[bytes] = None,
    attachment_filename: Optional[str] = None,
    lang: str = "en",
):
    """Background task helper: sends email and records entry in db.sent_emails."""
    full_html = _render_branded_html(title, preheader, body_html, lang=lang)
    result = send_email_sync(
        to_email=to_email,
        subject=subject,
        html_body=full_html,
        category=category,
        attachment_bytes=attachment_bytes,
        attachment_filename=attachment_filename,
    )
    if db is not None:
        try:
            await db.sent_emails.insert_one({
                "to_email": to_email,
                "subject": subject,
                "category": category,
                "delivery_mode": result["delivery_mode"],
                "outbox_path": result["outbox_path"],
                "html_body": full_html,
                "has_attachment": bool(attachment_bytes),
                "attachment_filename": attachment_filename,
                "error": result["error"],
                "created_at": result["created_at"],
            })
        except Exception as exc:
            logger.warning("Failed to persist sent_emails log: %s", exc)


def build_payment_success_email(
    user_name: str,
    plan_name: str,
    order_id: str,
    invoice_number: str,
    total_inr: float,
    billing_cycle: str,
    period_end: datetime,
    invoice_id: str,
    lang: str = "en",
) -> tuple:
    invoice_url = f"{settings.FRONTEND_URL}/billing?invoice={invoice_id}"
    subject = f"{t_msg('emails.paymentSuccessSubject', lang, planName=plan_name)} ({invoice_number})"
    if lang == "mr":
        badge = "✓ पेमेंट निश्चित व सदस्यत्व सक्रिय"
        heading = f"{plan_name} मध्ये स्वागत आहे, {user_name}!"
        intro = "तुमचे ArtistHub सदस्यत्व अद्ययावत केल्याबद्दल धन्यवाद. तुमचा सुवर्ण सदस्य बॅज आणि सर्व फायदे आता सक्रिय आहेत."
        lbl_order, lbl_inv, lbl_plan, lbl_amt, lbl_valid = "ऑर्डर क्रमांक", "पावती क्रमांक", "प्लॅन व कालावधी", "भरलेली रक्कम (GST सह)", "वैधता"
        cta = "बिलिंग पहा आणि पावती (PDF) डाउनलोड करा"
    elif lang == "hi":
        badge = "✓ भुगतान पुष्ट एवं सदस्यता सक्रिय"
        heading = f"{plan_name} में आपका स्वागत है, {user_name}!"
        intro = "अपनी ArtistHub सदस्यता अपग्रेड करने के लिए धन्यवाद। आपका गोल्ड सदस्य बैज और सभी लाभ अब सक्रिय हैं।"
        lbl_order, lbl_inv, lbl_plan, lbl_amt, lbl_valid = "ऑर्डर आईडी", "चालान संख्या", "प्लान व अवधि", "भुगतान राशि (GST सहित)", "वैधता"
        cta = "बिलिंग देखें व रसीद (PDF) डाउनलोड करें"
    else:
        badge = "✓ Payment Confirmed & Membership Active"
        heading = f"Welcome to {plan_name}, {user_name}!"
        intro = "Thank you for upgrading your ArtistHub membership. Your subscription benefits and gold member badge are now active."
        lbl_order, lbl_inv, lbl_plan, lbl_amt, lbl_valid = "Order ID", "Invoice No.", "Plan & Cycle", "Amount Paid (incl. GST)", "Valid Until"
        cta = "View Billing & Download Invoice PDF"

    body_html = f"""
      <div style="display:inline-block;padding:4px 12px;border-radius:99px;background:#FEF3C7;color:#B45F0A;font-size:12px;font-weight:700;margin-bottom:14px;">
        {badge}
      </div>
      <h1 style="font-family:'Noto Serif Devanagari',Georgia,serif;font-size:24px;margin:0 0 12px;color:#1C1917;">
        {heading}
      </h1>
      <p style="font-size:14px;line-height:1.65;color:#6B6258;margin:0 0 20px;">
        {intro}
      </p>
      <table width="100%" cellspacing="0" cellpadding="8" style="background:#FFFBF3;border:1px solid #E3D3AE;border-radius:12px;font-size:13px;margin-bottom:20px;">
        <tr><td style="color:#6B6258;">{lbl_order}</td><td align="right" style="font-weight:600;">{order_id}</td></tr>
        <tr><td style="color:#6B6258;">{lbl_inv}</td><td align="right" style="font-weight:600;">{invoice_number}</td></tr>
        <tr><td style="color:#6B6258;">{lbl_plan}</td><td align="right" style="font-weight:600;">{plan_name} ({billing_cycle.capitalize()})</td></tr>
        <tr><td style="color:#6B6258;">{lbl_amt}</td><td align="right" style="font-weight:700;color:#B45F0A;">₹{total_inr:,.2f}</td></tr>
        <tr><td style="color:#6B6258;">{lbl_valid}</td><td align="right" style="font-weight:600;">{period_end.strftime('%d %b %Y')}</td></tr>
      </table>
      <a href="{invoice_url}" style="display:inline-block;background:#E8A33D;color:#1C1917;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;font-size:13px;">
        {cta}
      </a>
    """
    return subject, body_html


def build_payment_failure_email(
    user_name: str,
    plan_name: str,
    order_id: str,
    reason: str,
    lang: str = "en",
) -> tuple:
    subject = f"{t_msg('emails.paymentFailedSubject', lang)} ({order_id})"
    retry_url = f"{settings.FRONTEND_URL}/pricing"
    if lang == "mr":
        badge = "पेमेंट अयशस्वी"
        heading = f"नमस्कार {user_name}, तुमचे पेमेंट पूर्ण होऊ शकले नाही"
        intro = f"<strong>{plan_name}</strong> (ऑर्डर <code>{order_id}</code>) साठी केलेले पेमेंट पूर्ण झाले नाही. कोणतेही शुल्क कापले गेले नाही."
        lbl_reason, cta = "कारण:", "पुन्हा सुरक्षितपणे पेमेंट करा"
    elif lang == "hi":
        badge = "भुगतान असफल"
        heading = f"नमस्ते {user_name}, आपका भुगतान पूरा नहीं हो सका"
        intro = f"<strong>{plan_name}</strong> (ऑर्डर <code>{order_id}</code>) के लिए भुगतान पूरा नहीं हो सका। कोई अतिरिक्त राशि नहीं काटी गई है।"
        lbl_reason, cta = "कारण:", "सुरक्षित रूप से पुनः प्रयास करें"
    else:
        badge = "Payment Unsuccessful"
        heading = f"Hi {user_name}, your payment did not complete"
        intro = f"Your recent payment attempt for <strong>{plan_name}</strong> (Order <code>{order_id}</code>) could not be completed. No plan change was applied and no double charge was made."
        lbl_reason, cta = "Reason:", "Retry Payment Safely"

    body_html = f"""
      <div style="display:inline-block;padding:4px 12px;border-radius:99px;background:#FEE2E2;color:#991B1B;font-size:12px;font-weight:700;margin-bottom:14px;">
        {badge}
      </div>
      <h1 style="font-family:'Noto Serif Devanagari',Georgia,serif;font-size:22px;margin:0 0 12px;color:#1C1917;">
        {heading}
      </h1>
      <p style="font-size:14px;line-height:1.65;color:#6B6258;margin:0 0 16px;">
        {intro}
      </p>
      <div style="padding:14px;background:#FFFBF3;border:1px solid #E3D3AE;border-radius:12px;font-size:13px;color:#991B1B;margin-bottom:20px;">
        <strong>{lbl_reason}</strong> {reason}
      </div>
      <a href="{retry_url}" style="display:inline-block;background:#E8A33D;color:#1C1917;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;font-size:13px;">
        {cta}
      </a>
    """
    return subject, body_html


def build_welcome_email(user_name: str, role: str, lang: str = "en") -> tuple:
    subject = t_msg("emails.welcomeSubject", lang, name=user_name)
    home_url = f"{settings.FRONTEND_URL}/"
    if lang == "mr":
        heading = f"नमस्कार {user_name}, ArtistHub वर स्वागत आहे!"
        intro = "महाराष्ट्रातील रंगभूमी, चित्रपट, प्रशिक्षण व शूटिंग स्थळांच्या व्यासपीठावर तुमचे खाते तयार झाले आहे."
        cta = "तुमचा स्टुडिओ उघडा"
    elif lang == "hi":
        heading = f"नमस्ते {user_name}, ArtistHub में आपका स्वागत है!"
        intro = "महाराष्ट्र के रंगमंच, सिनेमा, प्रशिक्षण और शूटिंग लोकेशन्स के मंच पर आपका खाता बन गया है।"
        cta = "अपना स्टूडियो खोलें"
    else:
        heading = f"Welcome to ArtistHub, {user_name}!"
        intro = "Your account is active on Maharashtra's performing arts, casting, training, and production location network."
        cta = "Open Your Studio"

    body_html = f"""
      <h1 style="font-family:'Noto Serif Devanagari',Georgia,serif;font-size:24px;margin:0 0 12px;color:#1C1917;">{heading}</h1>
      <p style="font-size:14px;line-height:1.65;color:#6B6258;margin:0 0 20px;">{intro}</p>
      <a href="{home_url}" style="display:inline-block;background:#E8A33D;color:#1C1917;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;font-size:13px;">{cta}</a>
    """
    return subject, body_html
