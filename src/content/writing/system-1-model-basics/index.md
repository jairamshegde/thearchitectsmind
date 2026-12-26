---
title: What is a System 1 model? The Decisions API in simple words
description: Some AI models don't write anything. You ask a question, give them the allowed answers, and they pick one.
date: 2026-12-26
tags:
  - decisions-api
  - jev
  - llm-basics
  - openai
cover: cover.png
draft: false
bodyImages:
  - alcohol.png
  - write-or-pick.png
---

Quick, what's 2 + 2?

You didn't work that out, right? The 4 just showed up in your head.

Okay, now try 17 x 24. Yeah... not so quick this time. You have to slow down and actually do the math.

> Daniel Kahneman's book *Thinking, Fast and Slow* calls these two kinds of thinking System 1 and System 2. System 1 is fast and automatic. System 2 is slow and careful.

Some new AI models are built for the first kind of question. A company called TypeSafe describes its model Jev as a ["System One" model](https://www.firecrawl.dev/blog/openai-decisions-api-vs-jev). OpenAI has a similar tool, the [Decisions API](https://developers.openai.com/api/docs/guides/decisions). OpenAI doesn't use the name System 1, but the idea is close.

## It picks, it doesn't write

![A chat model writes an answer word by word and your code reads the text. A decision model picks from the answers you allow and returns a number](write-or-pick.png)

A chat model writes its answer piece by piece, even when you only want a yes or a no. Then your code has to read that text.

A decision model gets the question *and* the allowed answers. It returns how likely each answer is. There is no text to read.

That makes it fast. OpenAI says it's about 10 times faster than its normal API. You also don't pay for output, because there is none to write.

OpenAI hasn't published much about the inside. It runs on GPT-6 Luna, a normal model, limited to the answers you define.

## Three kinds of questions

I sent this message: "Dinner in London last night, 75, with a glass of wine". I asked three questions in one request.

| Type | What I asked | What came back |
| --- | --- | --- |
| `predicate` | Does this expense include alcohol? | 1.00 |
| `choice` | Meals, travel, lodging or other? | meals |
| `score` | How complete is it, from 0 to 2? | 1.47 |

- **Predicate** is for yes or no. You get a probability from 0 to 1.
- **Choice** is for picking one option from a list.
- **Score** is for levels that have an order, such as low, medium and high. It can land between two levels.

This is the code for the first two:

```python
from openai import OpenAI

client = OpenAI()
decision = client.decisions.create(
    model="gpt-6-luna",
    input="Dinner in London last night, 75, with a glass of wine",
    questions=[
        {"type": "predicate", "name": "alcohol",
         "instructions": "Does this expense include alcohol?"},
        {"type": "choice", "name": "category",
         "instructions": "Which category fits this expense?",
         "choices": [{"value": "meals"}, {"value": "travel"},
                     {"value": "lodging"}, {"value": "other"}]},
    ],
)
print(decision.answers[0].probability)  # 1.0
print(decision.answers[1].choice)       # meals
```

## The number is the useful part

I asked the alcohol question about two more messages:

![Does this expense include alcohol? Dinner with a glass of wine: 1.00. Dinner and drinks with the team: 0.73. Taxi to the airport: 0.00](alcohol.png)

Look at the one in the middle. "Drinks" could mean beer, or it could mean juice. The model leans towards alcohol, but it isn't sure, and the number tells you that.

So your code can do three things:

- Close to 1: treat it as alcohol.
- Close to 0: move on.
- In between: ask the user.

You choose where "close" starts. Test it on your own examples first, because 0.73 is only the model's estimate.

## Where I use it

My [expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy) uses it for search. It asks "does this passage help to answer the question?" for ten passages at once. That adds about 0.2 seconds. A reasoning model added 1.7 seconds for [the same quality](/writing/measuring-rag/hybrid-search-vs-re-ranking).

I also use it in my tests, to [judge if an answer is correct](/writing/genai-reliability/who-checks-the-llm-judge).

## When not to use it

- **You need an explanation.** It gives you a number, and no reason.
- **The question needs several steps.** That's a System 2 job, so use a reasoning model.
- **Code can check it.** Is 75 more than 60? Don't ask a model.

And it can be wrong. The answer always has the right *format*, but that doesn't make it true. In my first version I put the text in the [wrong field](/writing/measuring-rag/my-reranker-made-retrieval-worse/), and I still got neat numbers back.

> If you can write the question with all its possible answers, try a decision model. If you can't, you need a model that writes.

> [!NOTE]
> I ran each example once with `gpt-6-luna` on 25 December 2026. Each request used about 400 tokens. At $0.10 per million, 1,000 requests cost about 4 cents.
