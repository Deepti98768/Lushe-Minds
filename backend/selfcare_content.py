"""Self-care rotating content pools for LUSHE MINDS."""
from __future__ import annotations
import random
from datetime import date

from daily_content import days_since_epoch


KINDNESS_PROMPTS: list[str] = [
    "Send a warm text to someone you haven't spoken to in a while.",
    "Give a genuine compliment to the next person you speak with.",
    "Hold the door open for someone today.",
    "Let someone go ahead of you in line.",
    "Write a thank-you note (paper or digital) to a colleague or friend.",
    "Smile warmly at three strangers today.",
    "Call a family member just to say hello — no other agenda.",
    "Offer to help someone at home without being asked.",
    "Leave a kind review for a small local business.",
    "Tell someone specifically what you appreciate about them.",
    "Listen — really listen — to someone without planning your reply.",
    "Cook or prepare something warm for someone at home.",
    "Send a voice note instead of a text — hearing you matters.",
    "Let a driver merge in front of you without frustration.",
    "Notice someone's effort out loud today, however small.",
    "Ask an older relative to tell you a story from their youth.",
    "Share a favourite book, podcast, or song with someone who'd love it.",
    "Water a neighbour's plant or help with a small chore.",
    "Forgive yourself for one thing you've been carrying.",
    "Pause a scroll to actually reply thoughtfully to one message.",
    "Compliment a stranger on something they chose (a colour, a scarf, a book).",
    "Send a memory or old photo to the person in it.",
    "Sit with someone in silence — presence is a gift.",
    "Ask a colleague how they're doing and mean it.",
    "Tip a little more, if it's within your comfort.",
    "Say sorry, unprompted, for something small you've been sitting on.",
    "Introduce two people you think would enjoy each other.",
    "Reach out to a friend you sense might be having a hard week.",
    "Reply to that one message you've been meaning to reply to.",
    "Say 'thank you' twice today — once out loud, once in your head.",
]


LEARNING_NUGGETS: list[dict[str, str]] = [
    {
        "title": "The 90-second emotion rule",
        "body": "A single emotion — anger, sadness, anxiety — physically moves through the body in about 90 seconds. What extends it is the story we tell ourselves about it. Notice the wave and let it pass.",
    },
    {
        "title": "Why to-do lists feel so good",
        "body": "Your brain releases a small dose of dopamine every time you complete a task — even a tiny one. Break big goals into small wins and let your brain reward you along the way.",
    },
    {
        "title": "Name it to tame it",
        "body": "Simply labeling an emotion — 'I feel anxious', 'I feel disappointed' — reduces amygdala activity and calms the nervous system. Naming is the first step to regulating.",
    },
    {
        "title": "The 20-minute walk effect",
        "body": "Twenty minutes of walking has been shown to lift mood as effectively as a low-dose antidepressant in mild cases. Movement is medicine.",
    },
    {
        "title": "Micro-connections matter",
        "body": "Even brief warm interactions with strangers — the cashier, a neighbor — meaningfully boost daily happiness. Loneliness eases when we treat every hello as real.",
    },
    {
        "title": "The physiological sigh",
        "body": "Two short inhales through the nose followed by one long exhale through the mouth is the fastest known way to calm your nervous system in real time. Try it before a hard conversation.",
    },
    {
        "title": "Sleep is emotional glue",
        "body": "REM sleep processes and softens emotional memories overnight. A bad night doesn't just make you tired — it makes yesterday's stress feel bigger.",
    },
    {
        "title": "Attachment is learned, not fixed",
        "body": "Anxious or avoidant attachment styles were shaped early — but neuroscience shows they can be re-patterned in adulthood through safe, consistent relationships and awareness.",
    },
    {
        "title": "The parent your child needs",
        "body": "Children don't need perfect parents — they need 'good enough' parents who repair after ruptures. Repair teaches them that love survives conflict.",
    },
    {
        "title": "Your inner critic isn't you",
        "body": "The harsh inner voice is often the internalized voice of someone from your past. You can observe it without obeying it. That's the beginning of self-compassion.",
    },
    {
        "title": "Feelings aren't facts",
        "body": "'I feel like a failure' is not the same as 'I am a failure.' Feelings are weather; identity is climate. Notice the weather without moving house.",
    },
    {
        "title": "The power of a five-minute start",
        "body": "The hardest part of any task is starting. Committing to just five minutes bypasses the resistance — and once you begin, momentum usually carries you further.",
    },
    {
        "title": "Curiosity beats criticism",
        "body": "When you catch yourself judging (yourself or someone else), swap the sentence 'What's wrong with them?' for 'What might they be carrying?' It changes everything.",
    },
    {
        "title": "Sunlight resets your day",
        "body": "Ten minutes of morning sunlight — even overcast — sets your circadian rhythm, improves sleep that night, and steadies mood throughout the day.",
    },
    {
        "title": "Boundaries are love in action",
        "body": "A boundary isn't a wall — it's a fence with a gate you control. It keeps resentment out and healthy connection in.",
    },
    {
        "title": "The 'and' of adult life",
        "body": "You can love someone AND feel hurt by them. You can be tired AND grateful. Emotional maturity is holding two truths at once without forcing a winner.",
    },
    {
        "title": "Digital rest is real rest",
        "body": "Scrolling isn't downtime — your brain keeps processing at high load. A 15-minute screen-free pause restores attention more than an hour of passive scrolling.",
    },
    {
        "title": "Regulate before you relate",
        "body": "When emotions are high, the thinking brain goes offline. Before hard conversations, breathe, walk, drink water. Regulate first, then talk.",
    },
    {
        "title": "The window of tolerance",
        "body": "Every person has a window in which they can think clearly. Beyond it — either hyper (panic) or hypo (numb) — logic doesn't land. Widen the window with rest, breath, and connection.",
    },
    {
        "title": "Praise the effort, not the label",
        "body": "'You worked hard on that' builds a growth mindset; 'You're so smart' builds a fear of failing. This works on children — and on yourself.",
    },
    {
        "title": "You are not your thoughts",
        "body": "You're the one noticing them. Thoughts pass through you like clouds through a sky. The sky doesn't change colour with the clouds.",
    },
    {
        "title": "The rupture-repair cycle",
        "body": "Every close relationship has ruptures. What predicts long-term closeness isn't fewer fights — it's the quality of the repair afterward.",
    },
    {
        "title": "Anxiety loves certainty",
        "body": "Anxiety is often the brain trying to solve an unsolvable prediction. Practising 'I don't know, and I'll be okay anyway' is one of the most freeing skills.",
    },
    {
        "title": "Small joys count double",
        "body": "Savouring a small pleasure for 20 seconds — really letting it land — literally rewires the brain toward positivity. Slow the good moments down.",
    },
    {
        "title": "Vulnerability is a strength",
        "body": "The courage to say 'I'm struggling' is not weakness — it's the beginning of every deep connection and every real change.",
    },
    {
        "title": "Journaling changes the brain",
        "body": "Writing about difficult experiences for even 15 minutes a few times a week improves immune function and reduces rumination. Paper is a nervous system tool.",
    },
    {
        "title": "The pause before the yes",
        "body": "Give yourself 24 hours before agreeing to anything you don't need to answer immediately. Automatic yes-es are how burnout begins.",
    },
    {
        "title": "Comparison is a thief",
        "body": "Social media shows other people's highlight reels next to your behind-the-scenes. The comparison is never fair. Come back to your own lane.",
    },
    {
        "title": "Rest is productive",
        "body": "The brain does its most creative consolidation during downtime. Doing nothing is often when the best ideas — and healing — happen.",
    },
    {
        "title": "You've survived every hard day",
        "body": "Notice this fact today. Your success rate at getting through impossible days so far is 100%. That's data, not luck.",
    },
]


def pick_kindness(d: date) -> str:
    n = days_since_epoch(d)
    return KINDNESS_PROMPTS[n % len(KINDNESS_PROMPTS)]


def pick_learning(d: date) -> dict[str, str]:
    n = days_since_epoch(d)
    return LEARNING_NUGGETS[(n + 5) % len(LEARNING_NUGGETS)]


def random_kindness() -> str:
    return random.choice(KINDNESS_PROMPTS)


def random_learning() -> dict[str, str]:
    return random.choice(LEARNING_NUGGETS)
