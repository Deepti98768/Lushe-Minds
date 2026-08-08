import { Mail, Clock, AlertTriangle } from 'lucide-react';
import SEO from '../components/SEO';

export default function Contact() {
  return (
    <>
      <SEO title="Contact Us — Lushe Minds" description="Get in touch with Lushe Minds support for help, refunds, or any questions." />
      <div className="mx-auto max-w-3xl px-5 py-16 animate-fade-up" data-testid="contact-page">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-navy mb-2" data-testid="contact-heading">Get in Touch</h1>
        <div className="h-1 w-16 bg-blush rounded-full mb-10" />

        <div className="space-y-6">
          <div className="bg-butter/30 rounded-card p-6 flex items-start gap-4" data-testid="contact-email">
            <div className="bg-butter w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0">
              <Mail className="w-5 h-5 text-navy" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Email Us</h2>
              <p className="mt-1 text-sm text-navy/60 leading-relaxed">
                For support, refunds, or any questions, email us at: <strong className="text-navy">support@lusheminds.com</strong>
              </p>
            </div>
          </div>

          <div className="bg-lavender/30 rounded-card p-6 flex items-start gap-4" data-testid="contact-hours">
            <div className="bg-lavender w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0">
              <Clock className="w-5 h-5 text-navy" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Support Hours</h2>
              <p className="mt-1 text-sm text-navy/60 leading-relaxed">
                Monday to Saturday, 9:00 AM – 6:00 PM IST
              </p>
            </div>
          </div>

          <div className="bg-blush/20 rounded-card p-6 flex items-start gap-4" data-testid="contact-emergency">
            <div className="bg-blush w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-navy" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Emergency Notice</h2>
              <p className="mt-1 text-sm text-navy/60 leading-relaxed">
                For medical emergencies, please contact <strong className="text-navy">112</strong> (India emergency services) immediately. Lushe Minds does not provide crisis intervention services.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
