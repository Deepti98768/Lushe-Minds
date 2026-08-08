import { Link } from 'react-router-dom';
import { Sparkles, Heart, Users, BookOpen, MessageCircle, ArrowRight } from 'lucide-react';
import SEO from '../components/SEO';

const FEATURES = [
  { icon: <Sparkles className="w-7 h-7" />, title: 'Self Care', color: 'bg-lavender', desc: 'Daily mood tracking, breathing tools, grounding exercises, and affirmations' },
  { icon: <Users className="w-7 h-7" />, title: 'Parenting Toolkit', color: 'bg-butter', desc: 'Age guides, milestone tracking, communication scripts, and expert insights' },
  { icon: <MessageCircle className="w-7 h-7" />, title: 'Community Forum', color: 'bg-mint', desc: 'Ask questions anonymously, get answers from parents and verified psychologists' },
  { icon: <BookOpen className="w-7 h-7" />, title: 'LM Store', color: 'bg-sky', desc: 'Guided meditations, ebooks, worksheets, and video courses to support your journey' },
];

const STEPS = [
  { num: '01', title: 'Sign Up', desc: 'Create your free account in under a minute — just your name and email.' },
  { num: '02', title: 'Explore Tools', desc: 'Track moods, practice breathing, read expert guides, and browse the store.' },
  { num: '03', title: 'Join Community', desc: 'Ask parenting questions, share experiences, and connect with professionals.' },
];

export default function Landing() {
  return (
    <>
      <SEO
        title="Lushe Minds — Mindful Parenting & Emotional Wellness"
        description="A gentle, psychology-backed companion for parents navigating child development, big emotions, and everyday parenting moments."
      />

      {/* ───── Hero ───── */}
      <section className="relative overflow-hidden" data-testid="hero-section">
        <div className="absolute inset-0">
          <img src="/rainbow_watercolor.jpg" alt="" className="w-full h-full object-cover opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-b from-cream/60 via-cream/80 to-cream" />
        </div>
        <div className="relative mx-auto max-w-3xl text-center px-5 pt-20 pb-24 md:pt-28 md:pb-32">
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-navy leading-tight animate-fade-up" data-testid="hero-heading">
            LUSHE MINDS
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-navy/70 font-display italic animate-fade-up" style={{ animationDelay: '0.1s' }}>
            Mindful parenting &amp; emotional wellness in one place.
          </p>
          <p className="mt-6 text-base sm:text-lg text-navy/60 leading-relaxed max-w-2xl mx-auto animate-fade-up" style={{ animationDelay: '0.2s' }}>
            A gentle, psychology-backed companion for parents navigating child development, big emotions, and everyday parenting moments. Track moods, join a community of parents, learn from experts, and access curated wellness tools.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-up" style={{ animationDelay: '0.3s' }}>
            <a
              href="#coming-soon"
              data-testid="hero-cta"
              className="inline-flex items-center gap-3 bg-navy text-white rounded-full px-7 py-3.5 font-semibold text-sm shadow-lg hover:shadow-xl hover:scale-[1.03] transition-all focus:outline-none focus:ring-2 focus:ring-blush focus:ring-offset-2"
            >
              <PlayStoreIcon />
              Download on Google Play
            </a>
          </div>
          <p className="mt-4 text-xs text-navy/40 animate-fade-up" style={{ animationDelay: '0.4s' }}>
            Coming to Google Play Store soon. Available now via Expo Go — join our beta list.
          </p>
        </div>
      </section>

      {/* ───── Feature Grid ───── */}
      <section className="mx-auto max-w-5xl px-5 -mt-8 relative z-10 pb-20" data-testid="features-section">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`${f.color}/40 rounded-card p-6 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all animate-fade-up`}
              style={{ animationDelay: `${0.1 * i}s` }}
              data-testid={`feature-card-${i}`}
            >
              <div className={`${f.color} w-12 h-12 rounded-2xl flex items-center justify-center text-navy mb-4`}>
                {f.icon}
              </div>
              <h3 className="font-display font-bold text-lg text-navy">{f.title}</h3>
              <p className="mt-2 text-sm text-navy/60 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───── How It Works ───── */}
      <section className="bg-white/60 py-20" data-testid="how-it-works-section">
        <div className="mx-auto max-w-4xl px-5">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-center text-navy">How It Works</h2>
          <p className="text-center text-navy/50 mt-3 mb-12 text-lg">Three simple steps to a calmer parenting journey.</p>
          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map((s, i) => (
              <div key={s.num} className="text-center animate-fade-up" style={{ animationDelay: `${0.1 * i}s` }} data-testid={`step-${i}`}>
                <span className="inline-block text-5xl font-display font-bold text-blush/50">{s.num}</span>
                <h3 className="font-display text-xl font-bold text-navy mt-2">{s.title}</h3>
                <p className="mt-2 text-sm text-navy/55 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───── LM Plus ───── */}
      <section className="py-20 px-5" data-testid="lm-plus-section">
        <div className="mx-auto max-w-3xl bg-gradient-to-br from-lavender/40 via-sky/30 to-butter/30 rounded-card p-8 md:p-12 text-center shadow-sm">
          <span className="inline-block bg-lavender/60 text-navy font-bold text-xs uppercase tracking-widest px-4 py-1.5 rounded-full mb-5">LM Plus</span>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-navy">Unlock the Full Experience</h2>
          <p className="mt-3 text-navy/60 text-lg">
            <span className="font-display text-2xl font-bold text-navy">₹399</span><span className="text-sm">/month</span>
          </p>
          <ul className="mt-6 space-y-2 text-sm text-navy/70 max-w-md mx-auto text-left">
            {['15% off everything in LM Store', 'Exclusive content library (guides, meditations, worksheets)', 'Early access to new features & tools', 'Community badge & priority support'].map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <Heart className="w-4 h-4 text-blush mt-0.5 flex-shrink-0 fill-blush" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───── Meet the Expert ───── */}
      <section className="bg-white/60 py-20 px-5" data-testid="expert-section">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-navy">Meet the Expert</h2>
          <div className="mt-8 inline-block bg-mint/30 rounded-card p-8 md:p-10 shadow-sm max-w-lg">
            <div className="w-20 h-20 rounded-full bg-lavender/50 mx-auto mb-4 flex items-center justify-center">
              <span className="text-3xl">👩‍⚕️</span>
            </div>
            <h3 className="font-display text-xl font-bold text-navy">Deepthi Santosh</h3>
            <p className="text-sm text-blush font-semibold mt-1">Child &amp; Adolescent Psychologist</p>
            <p className="mt-3 text-sm text-navy/60 leading-relaxed">
              With over 6 years of experience in child psychology and family counselling, Deepthi brings evidence-based, compassionate guidance to every tool and resource on Lushe Minds. Her mission is to make expert mental health support accessible to every parent.
            </p>
          </div>
        </div>
      </section>

      {/* ───── CTA ───── */}
      <section className="py-20 px-5 text-center" data-testid="cta-section">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-navy">Ready to Start?</h2>
        <p className="mt-3 text-navy/50 text-lg max-w-lg mx-auto">Join thousands of parents building calmer, more connected families.</p>
        <a
          href="#coming-soon"
          data-testid="cta-download"
          className="mt-8 inline-flex items-center gap-2 bg-navy text-white rounded-full px-8 py-4 font-semibold shadow-lg hover:shadow-xl hover:scale-[1.03] transition-all focus:outline-none focus:ring-2 focus:ring-blush focus:ring-offset-2"
        >
          Get Early Access <ArrowRight className="w-4 h-4" />
        </a>
      </section>
    </>
  );
}

function PlayStoreIcon() {
  return (
    <svg width="20" height="22" viewBox="0 0 20 22" fill="none">
      <path d="M1 1.6v18.8a1 1 0 001.5.87l15-9.4a1 1 0 000-1.74l-15-9.4A1 1 0 001 1.6z" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}
