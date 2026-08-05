"""LUSHE MINDS — Legal pages (Privacy, T&C, Refund).

Public read; owner-admin (Deepthi) can update the content without a redeploy.
Content is seeded on first startup and NEVER overwritten by seed (idempotent).
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Callable, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin

logger = logging.getLogger(__name__)

LegalKey = Literal["privacy", "terms", "refund"]
VALID_KEYS = {"privacy", "terms", "refund"}


class LegalDoc(BaseModel):
    model_config = ConfigDict(extra="ignore")
    key: str
    title: str
    content: str
    updated_at: str


class LegalUpdateIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


PRIVACY_CONTENT = """Effective Date: August 5, 2026
Last Updated: August 5, 2026

At Lushe Minds ("we," "our," "us"), accessible via our website and application, we prioritize the privacy and security of our users ("you," "your"). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our platform, participate in our Parents Forum, utilize LM Consult, or make purchases through LM Store.

1. Information We Collect
We collect information that identifies, relates to, or describes you ("Personal Data"):
Account & Contact Data: Name, email address, phone number, and delivery address provided during registration, consultation booking, or store checkout.
LM Consult & Communication Data: Session notes, appointment preferences, and communications shared with specialists during consultations.
Forum & Community Data: Questions, posts, comments, or handles created on our Parents Forum.
Transaction & Payment Data: Order details and purchase history. All payment card numbers, UPI details, and bank credentials are processed directly and securely by our payment gateway partner, Razorpay. We do not store raw payment credentials on our servers.
Technical Data: IP address, browser type, device identifiers, and usage patterns collected via cookies and analytics.

2. How We Use Your Information
We use your data to:
Provide, maintain, and fulfill services across LM Consult, LM Store, and Parents Forum.
Process payments, issue invoices, and ship physical or digital products.
Facilitate 1-on-1 consultations with verified specialists.
Moderating and maintaining safety on our community forum.
Send transactional updates, order tracking, and administrative notifications.
Comply with legal and regulatory obligations in India.

3. Sharing & Disclosure of Information
We do not sell, rent, or trade your personal information to third parties. We share data only with:
Service Providers & Specialists: Verified consultants on LM Consult for fulfilling booked sessions, and delivery partners for shipping store orders.
Payment Processors: Razorpay Software Private Limited for safe processing of transactions.
Legal Authorities: When mandated by law, court orders, or governmental regulations under Indian jurisdiction.

4. Children's Privacy
Lushe Minds provides parenting tools, resources, and child psychology guidance to parents and legal guardians. We do not knowingly collect personal data directly from children under the age of 18 without explicit parental or guardian consent.

5. Data Security & Retention
We implement industry-standard encryption and administrative safeguards to protect your data. Your personal data is retained only as long as necessary to fulfill the purposes outlined in this policy or as required by applicable Indian tax and legal requirements.

6. Your Rights
Under applicable Indian data protection laws, you have the right to access, review, correct, or request the deletion of your personal data held by us. To exercise these rights, contact our Grievance team.

7. Grievance & Contact Information
In accordance with the Information Technology Act, 2000 and rules made thereunder, the contact details of raising the Grievance is provided below:
Title: Lushe Minds
Email: support@lusheminds.com"""


TERMS_CONTENT = """Effective Date: August 5, 2026

Welcome to Lushe Minds. By accessing or using our website, interactive tools, Parents Forum, LM Consult, or purchasing from LM Store, you agree to be bound by these Terms of Service.

1. Platform Overview & Eligibility
Lushe Minds provides informational parenting tools, child development insights, a community Q&A forum, digital/physical products, and access to independent specialists via LM Consult.
You must be at least 18 years of age or the age of majority in your jurisdiction to create an account or make transactions on this platform.

2. Emergency & Medical Disclaimer (Important)
Lushe Minds and LM Consult do NOT provide emergency medical, psychiatric, or crisis intervention services.
Content on this platform is for educational and guidance purposes only and is not a replacement for medical diagnosis or emergency clinical care.
If you or your child are experiencing a medical or psychological emergency, immediate self-harm thoughts, or danger, please contact local emergency services (112 in India) or visit the nearest medical facility immediately.

3. LM Consult Services
Consultations are conducted by independent accredited consultants/specialists.
Session schedules, durations, and fees are specified at the time of booking. Users are responsible for ensuring stable internet connectivity and attendance at scheduled times.

4. LM Store & Purchases
Product Descriptions: We make every effort to display the colors, features, and descriptions of physical books, comics, and digital kits accurately.
Pricing & Payments: All prices are listed in Indian Rupees (INR) unless specified otherwise. Payments are processed securely via Razorpay. We reserve the right to revise prices or discontinue products at any time.

6. Intellectual Property
All content, branding, logos, book illustrations, comics, tool designs, and original text published by Lushe Minds remain the exclusive intellectual property of Lushe Minds. Unauthorized duplication, reproduction, or commercial distribution is strictly prohibited.

7. Limitation of Liability
To the maximum extent permitted by Indian law, Lushe Minds shall not be liable for any indirect, incidental, or consequential damages arising from your use of the platform, forum advice, products, or consultation services.

8. Governing Law & Jurisdiction
These Terms are governed by and construed in accordance with the laws of India. Any disputes arising out of or in connection with these Terms shall be subject to the exclusive jurisdiction of the courts located in Chennai, Tamil Nadu, India."""


REFUND_CONTENT = """Effective Date: August 5, 2026

At Lushe Minds, we aim to ensure complete satisfaction with our services and products. This policy outlines the rules governing cancellations, returns, shipping, and refunds for LM Consult and LM Store.

1. LM Consult (Service Cancellations & Refunds)
Rescheduling / Cancellation by User:
24+ Hours Before Session: Full refund or free rescheduling if requested at least 24 hours prior to the scheduled consultation time.
Within 24 Hours of Session: Cancellations made within 24 hours of the scheduled start time are non-refundable due to reserved specialist time slots.
No-Show Policy: If a user fails to join the consultation within 15 minutes of the start time, the session will be marked as a "No-Show" and will not be eligible for a refund.
Cancellation by Lushe Minds: If any of our experts cancels an appointment due to unforeseen circumstances, the user will be offered a full refund or an immediate reschedule option.

2. LM Store (Product Returns, Refunds & Cancellations)
Digital Products (eBooks, Digital Comics, Printable Kits)
Due to the downloadable nature of digital products, all sales of digital files are final and non-refundable once the download link or access has been delivered.
If you experience technical issues receiving or downloading your digital file, contact us at support@lusheminds.com for immediate assistance.

3. Shipping & Delivery Timelines
Digital Products: Delivered instantly via email or direct download upon payment confirmation.

4. Refund Processing Timeline
Approved refunds will be processed back to the original payment method (Credit Card, Debit Card, Net Banking, UPI, or Wallet) via Razorpay.
Processing Duration: Refunds typically reflect in your account within 5 to 7 working days after approval, depending on your issuing bank's policies.

5. Contact Us for Refunds
For any questions or refund requests, please email our support team with your Order/Booking ID:
Email: support@lusheminds.com
Support Hours: Monday to Saturday, 9:00 AM – 6:00 PM IST"""


LEGAL_SEEDS: list[dict[str, str]] = [
    {"key": "privacy", "title": "Privacy Policy", "content": PRIVACY_CONTENT},
    {"key": "terms", "title": "Terms of Service", "content": TERMS_CONTENT},
    {"key": "refund", "title": "Refund & Cancellation Policy", "content": REFUND_CONTENT},
]


async def seed_legal_pages(db) -> list[str]:
    created: list[str] = []
    now = _now_iso()
    for spec in LEGAL_SEEDS:
        existing = await db.legal_pages.find_one({"key": spec["key"]}, {"_id": 0, "key": 1})
        if not existing:
            await db.legal_pages.insert_one(
                {**spec, "updated_at": now}
            )
            created.append(spec["key"])
    return created


def build_legal_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/legal", tags=["legal"])
    _db = db_getter

    @router.get("/{key}", response_model=LegalDoc)
    async def get_legal(key: str):
        if key not in VALID_KEYS:
            raise HTTPException(status_code=404, detail="Unknown legal key")
        doc = await _db().legal_pages.find_one({"key": key}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Legal doc not found")
        return doc

    @router.put("/{key}", response_model=LegalDoc)
    async def update_legal(
        key: str,
        payload: LegalUpdateIn,
        _admin: dict = Depends(require_owner_admin),
    ):
        if key not in VALID_KEYS:
            raise HTTPException(status_code=404, detail="Unknown legal key")
        now = _now_iso()
        await _db().legal_pages.update_one(
            {"key": key},
            {"$set": {"title": payload.title, "content": payload.content, "updated_at": now},
             "$setOnInsert": {"key": key}},
            upsert=True,
        )
        doc = await _db().legal_pages.find_one({"key": key}, {"_id": 0})
        return doc

    return router
