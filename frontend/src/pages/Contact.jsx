import React from 'react';
import { Mail, Clock, AlertTriangle } from 'lucide-react';

export default function Contact() {
  return (
    <div className="max-w-2xl mx-auto anim-fade-up" data-testid="contact-page">
      <h1 className="font-display text-2xl font-bold mb-6">Get in Touch</h1>
      <div className="space-y-4">
        <div className="flex items-start gap-4 bg-butter-wash border border-butter-border rounded-card p-5" data-testid="contact-email">
          <div className="w-10 h-10 rounded-xl bg-butter-base flex items-center justify-center flex-shrink-0"><Mail className="w-5 h-5" /></div>
          <div><h2 className="font-bold text-sm">Email Us</h2><p className="text-sm text-mist mt-1">For support, refunds, or any questions: <strong className="text-ink">support@lusheminds.com</strong></p></div>
        </div>
        <div className="flex items-start gap-4 bg-lavender-wash border border-lavender-border rounded-card p-5" data-testid="contact-hours">
          <div className="w-10 h-10 rounded-xl bg-lavender-base flex items-center justify-center flex-shrink-0"><Clock className="w-5 h-5" /></div>
          <div><h2 className="font-bold text-sm">Support Hours</h2><p className="text-sm text-mist mt-1">Monday to Saturday, 9:00 AM – 6:00 PM IST</p></div>
        </div>
        <div className="flex items-start gap-4 bg-rose-wash border border-rose-border rounded-card p-5" data-testid="contact-emergency">
          <div className="w-10 h-10 rounded-xl bg-blush-base flex items-center justify-center flex-shrink-0"><AlertTriangle className="w-5 h-5" /></div>
          <div><h2 className="font-bold text-sm">Emergency</h2><p className="text-sm text-mist mt-1">For medical emergencies, contact <strong className="text-ink">112</strong> (India) immediately.</p></div>
        </div>
      </div>
    </div>
  );
}
