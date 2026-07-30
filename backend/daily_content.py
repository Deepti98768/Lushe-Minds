"""Daily rotating content pools for LUSHE MINDS Home screen."""
from __future__ import annotations
from datetime import date, timedelta

PARENTING_INSIGHTS: list[str] = [
    "Children often act out when they don't yet have the words to express big emotions.",
    "Connection before correction — a calm parent calms the child.",
    "Boundaries are a form of love, not punishment.",
    "Your child is not giving you a hard time — they're having a hard time.",
    "How you speak to your child becomes their inner voice.",
    "Play is the language of childhood; listen through it.",
    "Repair matters more than perfection. Apologising models emotional courage.",
    "Every meltdown is data, not defiance.",
    "Kids notice how you handle your own stress far more than what you say.",
    "Consistency, not intensity, builds trust.",
    "Sleep, food, and connection solve more behaviour puzzles than lectures ever will.",
    "Praise the effort, not the outcome — that's where resilience grows.",
    "A short, warm hello after school does more than an hour of questioning.",
    "When you name a feeling out loud, you help your child tame it.",
    "'No' spoken with warmth is still a full sentence.",
    "The bedtime chat is often where the day's real story finally comes out.",
    "Your regulated nervous system is your child's classroom for calm.",
    "Siblings don't need equal — they need to feel individually seen.",
    "Screens are not the enemy; unmet needs are. Look underneath the request.",
    "A child who feels safe to fail becomes an adult unafraid to try.",
    "Talking about emotions is a skill — practise it in small, everyday moments.",
    "Rituals (breakfast hugs, walk-in stories) are anchors in a child's day.",
    "Discipline is teaching, not punishing. Ask: what do I want them to learn here?",
    "Your child needs your presence more than your solutions.",
    "Curiosity beats criticism when you don't understand a behaviour.",
    "Modelling emotional honesty is more powerful than any lecture.",
    "Children need one adult who is unshakeably on their side.",
    "The version of you your child remembers is the one you are most often, not most perfect.",
    "Attention is love spelled out in daily minutes.",
    "Parenting from a full cup is not selfish — it's the plan.",
]

MOTIVATIONS: list[str] = [
    "Small steps create meaningful change.",
    "You are allowed to rest — rest is not the opposite of progress.",
    "Growth happens quietly, on the days no one is watching.",
    "The way you show up today matters more than yesterday.",
    "You don't have to figure it all out today.",
    "Being gentle with yourself is a strength, not a weakness.",
    "Progress isn't a straight line — trust the curve.",
    "Your feelings are valid. Your response is your power.",
    "One breath, one moment, one step at a time.",
    "You are more capable than the version of you that started.",
    "Done is kinder than perfect.",
    "You are allowed to change your mind, your path, and your plan.",
    "A quiet day is still a day well lived.",
    "The bravest thing today might be beginning again.",
    "Trust the seeds you plant even when you can't see them growing.",
    "Comparison steals joy. Come back to your own lane.",
    "Kindness to yourself is contagious — start there.",
    "You have survived every hard day so far. Notice that.",
    "The point is not to be busy. The point is to be alive to your life.",
    "Discipline is choosing what you want most over what you want right now.",
    "Not every day has to be productive. Some days ask you only to be present.",
    "Your worth is not earned by output. It is a given.",
    "One good decision leads to the next one.",
    "Speak to yourself the way you speak to someone you love.",
    "You are becoming — and becoming takes time.",
    "The energy you bring today matters more than the plan you made yesterday.",
    "Boundaries protect your peace, not your image.",
    "You are allowed to want more without being ungrateful for what you have.",
    "Consistency, not intensity, changes lives.",
    "Trust the version of you that keeps showing up.",
]

AFFIRMATIONS: list[str] = [
    "You don't have to be perfect to be a wonderful parent.",
    "I am doing my best, and my best is enough.",
    "I choose calm over chaos, today.",
    "I am worthy of softness and rest.",
    "I release what I cannot control.",
    "I meet my emotions with kindness.",
    "My presence is a gift to those I love.",
    "I am learning, and that is enough.",
    "I trust the timing of my own growth.",
    "I am building the parent, partner, and person I want to be.",
    "I am safe to slow down.",
    "My value is not measured by my productivity.",
    "I am allowed to take up space.",
    "I choose progress over perfection.",
    "I honour the pace my healing needs.",
    "I forgive myself for what I did not yet know.",
    "I am the calm in my own storm.",
    "I trust myself to handle whatever today brings.",
    "I am not behind. I am on my own timeline.",
    "I welcome help — it does not lessen me.",
    "I am worthy of love that feels safe.",
    "I speak to myself with warmth and truth.",
    "I let go of the version of me that was only surviving.",
    "I show up, imperfectly and fully.",
    "I choose to trust that things are working out for me.",
    "I set boundaries because I love myself.",
    "I am allowed to change and still be loved.",
    "I honour my feelings without letting them lead me.",
    "I am grounded, gentle, and growing.",
    "I am proud of who I am becoming.",
]

CONNECTION_PROMPTS: list[str] = [
    "What made you laugh today?",
    "If you had a superpower for just one day at school, what would it be?",
    "What's one thing you'd like more of in our home?",
    "If our family were a movie, what would it be called?",
    "What was the best part of your week?",
    "What's a silly rule you'd add to our house?",
    "If you could design your own dinner, what would we eat?",
    "What's something new you learned this week?",
    "Who made you smile today?",
    "If you could have any pet in the world, what would you pick?",
    "What's your favourite thing about our weekends?",
    "If we could take a family trip anywhere tomorrow, where would we go?",
    "What's one thing you're proud of yourself for this week?",
    "If you could invent something to make life easier, what would it be?",
    "What's a song that always puts you in a good mood?",
    "If you were the parent for a day, what would you do differently?",
    "What's a memory that always makes you happy when you think about it?",
    "What's something kind someone did for you recently?",
    "If our family had a mascot, what animal would it be and why?",
    "What's a tiny thing that made today feel good?",
    "If you could ask me any question and I had to answer honestly, what would you ask?",
    "What's something you'd like to try that you haven't yet?",
    "What's your favourite thing about being part of this family?",
    "If today had a colour, what colour would it be?",
    "What's one thing you'd like us to do together this week?",
]

EPOCH = date(1970, 1, 1)


def days_since_epoch(d: date) -> int:
    return (d - EPOCH).days


def pick_connection_card(d: date) -> dict[str, str]:
    n = days_since_epoch(d)
    return {
        "date": d.isoformat(),
        "prompt": CONNECTION_PROMPTS[(n + 17) % len(CONNECTION_PROMPTS)],
    }


def pick_for_date(d: date) -> dict[str, str]:
    n = days_since_epoch(d)
    return {
        "date": d.isoformat(),
        "parenting_insight": PARENTING_INSIGHTS[n % len(PARENTING_INSIGHTS)],
        "motivation": MOTIVATIONS[(n + 7) % len(MOTIVATIONS)],
        "affirmation": AFFIRMATIONS[(n + 13) % len(AFFIRMATIONS)],
    }


def resolve_local_date(date_str: str | None, tz_offset_minutes: int | None) -> date:
    if date_str:
        return date.fromisoformat(date_str)
    from datetime import datetime, timezone
    now_utc = datetime.now(timezone.utc)
    if tz_offset_minutes is not None:
        # tz_offset_minutes is JS-style: getTimezoneOffset returns minutes to ADD to local to get UTC.
        # If client sends `-330` (India, UTC+05:30), then local = UTC - (-330) minutes = UTC + 330 min.
        local = now_utc - timedelta(minutes=tz_offset_minutes)
        return local.date()
    return now_utc.date()
