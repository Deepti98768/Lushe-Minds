import SEO from '../components/SEO';
import { LegalPage } from './Privacy';

const CONTENT = `Effective Date: August 5, 2026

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
Support Hours: Monday to Saturday, 9:00 AM – 6:00 PM IST`;

export default function Refund() {
  return (
    <>
      <SEO title="Refund & Cancellation Policy — Lushe Minds" description="Lushe Minds refund and cancellation policy for LM Consult and LM Store." />
      <LegalPage title="Refund & Cancellation Policy" content={CONTENT} />
    </>
  );
}
