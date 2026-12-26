---
title: My demo's rate limit would have locked out the recruiters it was built for
description: I planned a careful daily limit for my public LLM demo. Then I noticed that all visitors share one account. Here is how I split the limits, so that one visitor can't use up everyone's turn.
date: 2026-12-26
tags:
  - llm-cost
  - rate-limiting
  - fastapi
cover: cover.png
draft: false
bodyImages:
  - layers.png
  - reset-loophole.png
  - shared-counter.png
---

I built an [expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy) and wanted recruiters to try it. They won't sign up for anything, so there is one shared demo account behind a "Try the demo" button.

Every message costs me money. So I wrote down some limits: 20 requests per session, and 200 requests and 200,000 tokens per day for each account.

It looked careful. But every visitor uses the *same* account. A limit per account was really a limit for everyone together.

## Two visitors could close the demo

Before launch, I estimated that one message uses 5,000 to 15,000 tokens. One message can mean several LLM calls: a router picks an agent, the agent calls its tools, and then it writes the reply.

At that rate, 200,000 tokens is 13 to 40 messages a day, for all visitors. Two curious people in the morning could use them up. The recruiter who opens my link after lunch gets "limit reached".

What would I have saved? At most ten cents a day.

![The first plan allows about 3 full visits a day for everyone. The new plan allows about 7](shared-counter.png)

> Based on 10,000 tokens per message, my estimate before launch. The measured number is further down.

## Raising the limit wasn't the answer

My first fix was 2,000,000 tokens a day. In the worst case that costs about $1 a day, and I don't want to pay that for a demo.

Then I thought about 3 sessions per login. But two strangers with the same login still share a counter. Every idea either locked people out or cost too much.

I was asking one number to do two jobs:

- **Cost:** I never want a surprise bill.
- **Fairness:** one visitor shouldn't use up everyone's turn.

These need different limits, in different places.

## One limit for each job

![Four limits. 7 messages per session and 3 logins per network a day are for fairness. 500,000 tokens a day is a backstop. $3 a month at the provider is for cost](layers.png)

**The provider handles cost.** The demo has its own OpenAI project and key, with a [hard spend limit](https://developers.openai.com/api/docs/guides/spend-limits) of $3 a month. When it's reached, requests fail. A bug in my code can't get past it. OpenAI says that enforcement isn't instant, so the bill can go slightly over.

**The app handles fairness.** Each session gets 7 messages. That's enough to add an expense, ask about the policy and approve a delete. Each network address gets 3 demo logins a day.

**The daily limit is now a backstop.** It's 500,000 tokens for all visitors, and it's there for a strange day or a bot. At today's prices, a full day costs about $0.06.

My own presenter account has a separate key and a separate budget. Visitors can't break the demo while I'm showing it in an interview.

## The reset button was a loophole

Visitors get a private copy of the sample data, and a button to reset it. My first design created a new session on reset. A new session has 7 new messages.

![If reset makes a new session, a visitor gets 7 more messages each time. If reset keeps the session, the count stays](reset-loophole.png)

Now a reset restores the data and keeps the session, so the count stays.

Logout has a similar trap. If logging out cancelled the account's tokens, one visitor would log out everybody. So it only clears that visitor's cookie.

I also cap each message at 200 tokens. That limits cost, and it's no protection against prompt injection. A nasty prompt fits in 200 tokens easily.

## Then I measured it

The app saves the token count of every message. Here are the demo's first two days online:

| | My estimate | Measured |
| --- | --- | --- |
| Tokens per message | 5,000 to 15,000 | 2,600 |
| Messages per visit | up to 7 | 2.75 on average, in my own tests |
| Full visits in 500,000 tokens | about 7 | about 27 |

My estimate was about four times too high. That's good news for the new limit, because it has much more room than I planned.

It also changes the story of my first plan. 200,000 tokens is about 77 messages, not 13 to 40. That plan allowed 20 messages per visitor, so four busy visitors could have closed the demo, not two. The number was wrong, but the problem was real.

This is a small sample: 33 messages from 12 visits, and they were my own tests. So the tokens per message are real, but 2.75 messages per visit only tells you how I test. I'll check again when other people have used it.

## It still isn't perfect

About 27 full visits a day is plenty for now. But the limit is still shared, so on a very busy day someone could still see "limit reached". If that happens, I can raise it without risking the bill.

An office can also share one network address. Three colleagues could use up the logins for a fourth.

If your users have real accounts, you don't need most of this. Give each user a budget. My problem came from a login that everyone shares.

> [!NOTE]
> Usage: the live demo, 21 and 22 December 2026. Prices: `gpt-6-luna` at $0.10 per million input tokens and $0.50 per million output tokens, checked on 25 December 2026. The limits are in the [authentication and tiers record](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/docs/adr/0007-authentication-and-tiers.md). You can [try the demo](https://expense-assistant-2rf0.onrender.com). It takes about a minute to wake up.
