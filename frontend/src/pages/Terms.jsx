import SEO from '../components/SEO';
import { LegalPage } from './Privacy';

const CONTENT = `Effective Date: August 5, 2026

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
These Terms are governed by and construed in accordance with the laws of India. Any disputes arising out of or in connection with these Terms shall be subject to the exclusive jurisdiction of the courts located in Chennai, Tamil Nadu, India.`;

export default function Terms() {
  return (
    <>
      <SEO title="Terms of Service — Lushe Minds" description="Lushe Minds Terms of Service. Rules governing use of our platform." />
      <LegalPage title="Terms of Service" content={CONTENT} />
    </>
  );
}
