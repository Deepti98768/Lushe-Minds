"""
Seed data for LUSHE MINDS Phase 0.

Populates verticals, services (with full about + bullets + pricing matrix),
and therapists into MongoDB. Idempotent — only seeds if the collection is empty.
"""
from __future__ import annotations
from typing import Any


# Pricing matrices (all in INR)
PRICING_SET_A: dict[str, dict[str, int]] = {
    "15min": {"chat": 599, "voice": 999, "video": 1299},
    "30min": {"chat": 999, "voice": 1599, "video": 2199},
    "45min": {"chat": 1499, "voice": 1999, "video": 2399},
    "60min": {"chat": 1899, "voice": 2399, "video": 2799},
}

PRICING_SET_B: dict[str, dict[str, int]] = {
    "15min": {"chat": 799, "voice": 1199, "video": 1499},
    "30min": {"chat": 1299, "voice": 1999, "video": 2499},
    "45min": {"chat": 1899, "voice": 2599, "video": 2799},
    "60min": {"chat": 2199, "voice": 2499, "video": 3299},
}

PRICING_SET_C: dict[str, dict[str, int]] = {
    "15min": {"chat": 699,  "voice": 1099, "video": 1399},
    "30min": {"chat": 1149, "voice": 1749, "video": 2349},
    "45min": {"chat": 1649, "voice": 2149, "video": 2749},
    "60min": {"chat": 2099, "voice": 2749, "video": 3299},
}


VERTICALS: list[dict[str, Any]] = [
    {
        "id": "child_psychology_parenting",
        "name": "Child Psychology & Parenting",
        "tone": "mint",
        "emoji": "🌸",
        "order": 1,
    },
    {
        "id": "self_healing_emotional_balance",
        "name": "Self Healing & Emotional Balance",
        "tone": "blush",
        "emoji": "🌱",
        "order": 2,
    },
    {
        "id": "relational_wellness_counseling",
        "name": "Relational Wellness & Counseling",
        "tone": "lavender",
        "emoji": "💞",
        "order": 3,
    },
]


SERVICES: list[dict[str, Any]] = [
    # Vertical 1 — Child Psychology & Parenting (Pricing Set A)
    {
        "id": "quick_parenting_reality_check",
        "vertical_id": "child_psychology_parenting",
        "title": "💡 Quick Parenting Reality-Check",
        "tagline": "Swift, psychology backed advice for a single, specific parenting roadblock",
        "about": "Need quick expert feedback on a specific parenting dilemma? Whether you're wondering how to handle a sudden phase, transition to a new routine, or address a single behavioral concern, this focused 30-minute consultation gets right to the solution.",
        "bullets": [
            "🎯 Specific Issue Focus: Targeted guidance for a single developmental or behavioral question.",
            "⚡ Immediate Adjustments: Simple shifts you can implement at home today.",
            "🧘 Reassurance & Clarity: Grounded, professional reassurance to ease parenting doubt.",
        ],
        "tone": "mint",
        "pricing": PRICING_SET_A,
        "order": 1,
    },
    {
        "id": "mindful_parenting_child_behavior",
        "vertical_id": "child_psychology_parenting",
        "title": "🌿 Mindful Parenting & Child Behavior Guidance",
        "tagline": "Decode your child's behavior and build a calm, connected home.",
        "about": "Parenting doesn't come with a manual, but child psychology offers clear tools to understand what your child's behavior is trying to tell you. Whether you are dealing with frequent tantrums, screen time resistance, sibling conflict, or difficulty with routines, this session provides a non-judgmental space to decode your child's emotional needs. We focus on actionable, positive parenting strategies that foster cooperation without resorting to yelling or constant power struggles.",
        "bullets": [
            "🧩 Decoding Behavior: Understanding the psychological root behind tantrums, defiance, or withdrawal.",
            "💬 Effective Communication: Age-appropriate language and tools to set firm, loving boundaries.",
            "🧘‍♀️ Parental Emotional Regulation: Managing your own triggers and anxiety as a parent.",
            "🛠️ Custom Action Plan: Step-by-step strategies tailored to your child's age and personality.",
        ],
        "tone": "mint",
        "pricing": PRICING_SET_A,
        "order": 2,
    },
    {
        "id": "child_development_emotional_audit",
        "vertical_id": "child_psychology_parenting",
        "title": "🌱 Child Development & Emotional Health Audit",
        "tagline": "A whole-picture check-in for your child's emotional well-being.",
        "about": "As children grow, their emotional, cognitive, and social needs shift rapidly. This extended consultation is designed for parents navigating major developmental transitions - such as starting school, handling anxiety, emotional hypersensitivity, or major family shifts. We look at the whole picture: your child's temperament, developmental milestones, home environment, and emotional coping mechanisms to build a long-term roadmap for their mental well-being.",
        "bullets": [
            "📈 Developmental Milestone & Health Check: Assessing emotional regulation, social readiness, and coping mechanisms.",
            "💖 Parent-Child Attachment Audit: Strengthening mutual trust, emotional safety, and open communication.",
            "🏫 School & Social Adaptation: Addressing peer issues, separation anxiety, or academic stress.",
            "📘 Comprehensive Guidance: A structured psychological framework for your home environment.",
        ],
        "tone": "mint",
        "pricing": PRICING_SET_A,
        "order": 3,
    },
    # Vertical 2 — Relational Wellness & Counseling (Pricing Set B)
    {
        "id": "relationship_crossroad_clarity",
        "vertical_id": "relational_wellness_counseling",
        "title": "💡 Relationship Crossroad & Clarity Check",
        "tagline": "Fast, grounded clarity for a single relational dilemma.",
        "about": "Facing a sudden dilemma, a major decision point, or recovering from a recent fight and unsure how to move forward? This 30-minute high-focus consultation offers immediate clarity when you feel stuck or emotionally overwhelmed. Walk away with a grounded, objective perspective on your situation and a clean, step-by-step approach to handle your immediate next move.",
        "bullets": [
            "🎯 1 Specific Issue Focus: Deep dive into a single relational conflict, decision, or situation.",
            "🧘 Emotional Regulation: Easing confusion and anxiety around your choice.",
            "🛣️ Action Plan: Concrete language and action steps to navigate the conversation or choice ahead.",
        ],
        "tone": "lavender",
        "pricing": PRICING_SET_B,
        "order": 1,
    },
    {
        "id": "individual_relationship_attachment",
        "vertical_id": "relational_wellness_counseling",
        "title": "💬 Individual Relationship & Attachment Guidance",
        "tagline": "Understand your patterns and build secure, fulfilling connections.",
        "about": "You don't need to be in an active partnership to work on your relationships. This 1-on-1 session is designed for individuals who want to understand their inner relational patterns, stop attracting anxious/avoidant dynamics, or recover from past emotional exhaustion. We use evidence-based psychology to unpack your attachment style, re-frame subconscious triggers, and equip you with practical tools to cultivate secure, fulfilling connections.",
        "bullets": [
            "🧩 Attachment Style Mapping: Identifying anxious, avoidant, or secure triggers in love.",
            "🛡️ Boundary Frameworks: Learning to speak up, express needs, and set firm boundaries without guilt.",
            "🔄 Pattern Breakdowns: Understanding why you repeat specific dynamics and how to pivot.",
            "💡 Self-Worth Integration: Building internal emotional security independent of a partner.",
        ],
        "tone": "lavender",
        "pricing": PRICING_SET_B,
        "order": 2,
    },
    {
        "id": "couples_communication_conflict",
        "vertical_id": "relational_wellness_counseling",
        "title": "🤍 Couples Communication & Conflict Alignment",
        "tagline": "Turn recurring fights into deeper connection.",
        "about": "Even the strongest partnerships experience periods of emotional distance, repeated arguments, or communication friction. This 60-minute session provides a neutral, safe, and psychology-backed environment for couples to step out of 'attack-and-defend' mode. We focus on actionable relational tools—teaching you how to express core needs, listen without defensiveness, and turn recurring fights into opportunities for deeper connection.",
        "bullets": [
            "🗣️ Communication Reset: Replacing criticism and withdrawal with constructive expression.",
            "⚡ De-escalation Tools: Practical strategies to pause and regulate when arguments heat up.",
            "🤝 Shared Values & Goals: Realigning on long-term vision, roles, and emotional support.",
            "💖 Intimacy & Trust Rebuilding: Fostering emotional safety and mutual appreciation.",
        ],
        "tone": "lavender",
        "pricing": PRICING_SET_B,
        "order": 3,
    },
    # Vertical 3 — Self Healing & Emotional Balance (Pricing Set C)
    {
        "id": "quick_emotional_clarity_reset",
        "vertical_id": "self_healing_emotional_balance",
        "title": "💡 Quick Emotional Clarity & Mindset Reset",
        "tagline": "Swift, targeted psychological grounding for acute stress, overthinking, or sudden decision fatigue",
        "about": "Feeling overwhelmed by racing thoughts, work exhaustion, or a difficult life decision? This high-focus 1-on-1 consultation helps you unpack immediate emotional clutter, regain objective mental clarity, and build an actionable coping strategy for your week ahead. Designed for individuals needing fast-acting psychological perspective without committing to long-term therapy immediately, this session zeroes in on your most pressing stressor.",
        "bullets": [
            "🎯 Single Stressor Focus: De-construct immediate anxiety, overthinking, or decision paralysis.",
            "🧠 Rapid Grounding Micro-Tools: Practical CBT techniques to regulate an overactive nervous system.",
            "🛣️ Clear Action Plan: Step-by-step guidance for your next immediate life or work decision.",
        ],
        "tone": "blush",
        "pricing": PRICING_SET_C,
        "order": 1,
    },
    {
        "id": "stress_anxiety_inner_peace",
        "vertical_id": "self_healing_emotional_balance",
        "title": "🌱 Stress, Anxiety & Inner Peace Guidance",
        "tagline": "CBT-backed guidance to navigate chronic worry, low mood, emotional fatigue, and burnout recovery",
        "about": "Living with persistent anxiety, emotional heaviness, or constant overthinking can feel deeply draining. This structured session provides a safe, empathetic space to uncover negative thought loops, process emotional triggers, and master proven cognitive-behavioral tools to restore peace and inner equilibrium. Whether you are recovering from severe burnout or navigating daily worry, we help you quiet the mental noise and build sustainable emotional resilience.",
        "bullets": [
            "🧩 Cognitive Pattern Mapping: Identifying automatic negative thoughts and reframing anxiety triggers.",
            "🛡️ Emotional Regulation Tools: Evidence-based grounding, mindfulness, and mood-stabilizing practices.",
            "📈 Personal Resilience Roadmap: Tailored coping frameworks designed for your daily routine.",
            "🌿 Long-Term Wellbeing: Building lasting emotional strength against recurring burnout and stress.",
        ],
        "tone": "blush",
        "pricing": PRICING_SET_C,
        "order": 2,
    },
    {
        "id": "self_worth_boundaries_identity",
        "vertical_id": "self_healing_emotional_balance",
        "title": "🛡️ Self-Worth, Boundaries & Personal Identity Alignment",
        "tagline": "Build unshakable self-confidence, break people-pleasing loops, and establish healthy life boundaries",
        "about": "Struggling with imposter syndrome, difficulty saying \"no\", or feeling disconnected from your authentic self? This transformational counseling consultation equips you to overcome harsh self-criticism, rebuild self-esteem, and establish strong, loving boundaries without guilt. We explore the subconscious origins of people-pleasing behaviors and teach you practical communication tools to honor your needs in work, family, and romantic dynamics.",
        "bullets": [
            "💎 Self-Worth Integration: Shifting from toxic self-criticism to authentic self-compassion.",
            "🛑 Boundary Blueprint: Clear communication scripts to protect your time, energy, and mental peace.",
            "✨ Identity Realignment: Clarifying core values and overcoming people-pleasing tendencies.",
            "💪 Imposter Syndrome Overhaul: Reclaiming confidence in your personal and professional capabilities.",
        ],
        "tone": "blush",
        "pricing": PRICING_SET_C,
        "order": 3,
    },
]


THERAPISTS: list[dict[str, Any]] = [
    {
        "id": "deepthi_santosh",
        "name": "Deepthi Santosh",
        "title": "Child & Adolescent Psychologist, Child Behavior Therapist, Parenting & Relational Counselor",
        "experience": "6+ Years",
        "languages": ["English", "Hindi", "Telugu", "Tamil"],
        "specialities": [
            "Child Development",
            "Child Behavior",
            "Relationship Counseling",
            "Couples Guidance",
            "Parenting",
        ],
        "bio": "I offer a safe, non-judgmental space to help children, families, individuals, and couples navigate emotional, behavioural, and relationship challenges. Together, we work toward meaningful growth, stronger connections, and emotional well-being.",
        "emoji_avatar": "🌸",
        "tone": "blush",
        "order": 1,
    },
    {
        "id": "dr_p_anuradha",
        "name": "Dr. P. Anuradha",
        "title": "Counselor",
        "experience": "32+ Years",
        "languages": ["English"],
        "specialities": [
            "Student Counseling",
            "Individual Counseling",
            "Relationship Counseling",
            "Parenting Coach",
        ],
        "bio": "For over 30 years, I have guided students, individuals, parents, and families toward emotional well-being, personal growth, and stronger relationships. Through counselling, coaching, and motivational guidance, I strive to empower every individual to discover their strengths and lead a more fulfilling life.",
        "emoji_avatar": "🌷",
        "tone": "blush",
        "order": 2,
    },
]


async def seed_if_empty(db) -> dict[str, int]:
    """Idempotent seed. Returns count of inserted docs per collection.
    Per-item upserts so newly-added verticals/services get picked up on
    restart without wiping user data. Existing docs are refreshed with the
    latest copy (name / pricing / bullets / order).
    """
    inserted = {"verticals": 0, "services": 0, "therapists": 0}

    for v in VERTICALS:
        res = await db.verticals.update_one({"id": v["id"]}, {"$set": dict(v)}, upsert=True)
        if res.upserted_id is not None:
            inserted["verticals"] += 1

    for s in SERVICES:
        res = await db.services.update_one({"id": s["id"]}, {"$set": dict(s)}, upsert=True)
        if res.upserted_id is not None:
            inserted["services"] += 1

    if await db.therapists.count_documents({}) == 0:
        await db.therapists.insert_many([dict(t) for t in THERAPISTS])
        inserted["therapists"] = len(THERAPISTS)

    # Idempotent backfill of platform_fee_percentage. Deepthi is the platform
    # owner (0% fee). Anuradha (and any future third-party therapist) → 30%.
    PLATFORM_FEE_DEFAULTS = {
        "deepthi_santosh": 0.0,
        "dr_p_anuradha": 30.0,
    }
    for tid, fee in PLATFORM_FEE_DEFAULTS.items():
        await db.therapists.update_one(
            {"id": tid, "platform_fee_percentage": {"$exists": False}},
            {"$set": {"platform_fee_percentage": fee}},
        )
    # Any therapist added later without a fee → default to 30.
    await db.therapists.update_many(
        {"platform_fee_percentage": {"$exists": False}},
        {"$set": {"platform_fee_percentage": 30.0}},
    )

    return inserted
