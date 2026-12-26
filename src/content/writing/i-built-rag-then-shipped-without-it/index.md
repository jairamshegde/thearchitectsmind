---
title: I built RAG, then shipped without it
description: I built a full retrieval pipeline for a company policy and compared it with pasting the whole policy into the prompt. The simple version cited the right sections 98% of the time, against 85%, and it was faster and cheaper.
date: 2026-12-26
tags:
  - rag
  - evals
  - prompt-caching
cover: cover.png
series: measuring-rag
part: 3
draft: false
bodyImages:
  - cost-crossover.png
  - missing-tier-table.png
  - results.png
  - two-setups.png
---

My expense assistant answers questions about a company policy. "Can I expense a beer with dinner?" "What's the hotel limit in Singapore?" It has to cite the section, or say that the policy doesn't cover it.

So I built RAG. I split the policy into sections, embedded them, added a re-ranker and tuned it until the search looked great. It found 97% of the sections it needed.

But I didn't want to assume that retrieval was the right choice. The policy is under 2,000 tokens, and that's nothing in a context window of a million. So I made the simplest option my baseline: paste the whole policy into every prompt.

The baseline won, and that's what runs in the [live app](https://expense-assistant-2rf0.onrender.com).

## The experiment

![Setup A sends the question with all 43 sections. Setup B rewrites follow-ups, searches, re-ranks and sends the top 5 sections](two-setups.png)

The policy has 43 sections and about 1,750 tokens. I asked both setups the same 62 questions:

- 47 that the policy answers. 13 of these are follow-ups such as "and in Boston?"
- 15 that it doesn't cover.

The model returns an answer, the section numbers it used, and whether the policy covers the question. Code checks the section numbers. A second model judges if the answer matches my reference answer.

I set the bar before the run. The right sections had to be cited at least 90% of the time, and every uncovered question had to get "not covered".

## The results

![Whole policy against retrieval. Cites the right sections: 98% and 85%. Judged correct: 96% and 83%. Answered at all: 98% and 85%](results.png)

> 47 questions that the policy answers, one run of each setup.

| | Whole policy | Retrieval |
| --- | --- | --- |
| Cites the right sections | 98% | 85% |
| Refused a question it should answer | 1 of 47 | 7 of 47 |
| Says "not covered" correctly | 15 of 15 | 15 of 15 |
| Median time | 1.5 s | 2.1 s |
| Cost of 1,000 answers | $0.09 | $0.39 |

Retrieval sends fewer tokens to the model, so you might expect it to be cheaper. But the policy is the same in every request, so OpenAI served 96% of the input from its prompt cache at a tenth of the price. Retrieval sends different sections each time, so nothing was cached. The re-ranker also reads ten passages for every question.

## How can 97% search give 85% answers?

This was the interesting part. I read all 7 questions that retrieval refused, and all 7 were about a city.

![The London client dinner question needs section 5.2 for the limits and section 2.3 for the city tiers. Search returned 5.2 but not 2.3](missing-tier-table.png)

> The five sections come from my search test, which uses the same settings.

The policy has one limit for Tier 1 cities and another for Tier 2. A table in section 2.3 says which city is in which tier. Search found the limit. It missed the table, because a list of cities doesn't look like a question about dinner.

The model did the right thing with what it had. It couldn't know London's tier, so it said "not covered".

My search score gave no hint of this. Recall was high on average, but an answer needs *all* of its sections. If one is missing, the answer is gone.

One question was worse. For a client dinner in Denver, search scored a perfect 1.0. The answer still failed: "The policy doesn't say which tier Denver is." I had forgotten to list the tier table as a needed section when I wrote the labels. The search test was happy because my label was wrong.

I found that only by checking the final answers.

## When I would use RAG

The cost of the simple version grows with the policy, because every request carries all of it. The cost of retrieval stays about the same. However long the policy gets, the re-ranker still reads 10 sections and the model still gets 5.

For 1,000 answers, retrieval cost $0.39 in my run:

| What I pay for | Tokens per answer | Cost of 1,000 answers |
| --- | --- | --- |
| Re-ranker reads 10 sections | 2,576 | $0.26 |
| Model writes the answer | 168 | $0.08 |
| Model reads the question and 5 sections | 522 | $0.05 |
| **Total** | | **$0.39** |

That total is the flat black line in this chart. The orange lines are the whole policy in the prompt:

![Cost of 1,000 answers by policy size. Retrieval stays at $0.39. The whole policy costs the same at about 25,000 tokens when cached, and at about 3,000 tokens when nothing is cached](cost-crossover.png)

> Calculated from the token counts in my run. I didn't test bigger policies.

Retrieval becomes cheaper where an orange line crosses the black one:

- **Policy cached:** at about 25,000 tokens. Each extra 1,000 tokens of policy adds only about 1 cent.
- **Nothing cached:** at about 3,000 tokens. Each extra 1,000 tokens adds 10 cents.

The cache empties after some quiet minutes, so an app with few visitors is closer to the second number.

That is only cost. For quality, I'd run the same questions again. If a bigger policy forced me to use retrieval, I would send the definitions, like that city table, with every request.

Anthropic gives similar advice. Their post on [contextual retrieval](https://www.anthropic.com/news/contextual-retrieval) says that you can put a knowledge base under 200,000 tokens straight into the prompt. My policy is less than 1% of that. Now I also have my own numbers for it.

If you're about to build RAG, set this baseline before you start. It gives you the score that RAG has to beat.

Retrieval is still in the code, behind a setting. If the policy grows, I'll run the test again.

## Before you trust these numbers

I ran each setup once, on one short document. I also wrote the questions and tuned the app on some of them, so a fresh set would probably score lower. And the judge is another LLM, which is [a story of its own](/writing/measuring-rag/who-checks-the-judge).

> [!NOTE]
> Setup: `gpt-6-luna` for answers, `text-embedding-3-small` for search, Decisions API for re-ranking, December 2026. Costs use OpenAI's list prices on 25 December 2026. The [decision record](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/docs/adr/0003-retrieval-design.md) shows higher costs because I wrote it with different prices. The order is the same. The company and its policy are fictional.
