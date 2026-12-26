---
title: Re-ranking is not part of hybrid search
description: I thought hybrid search and re-ranking were one thing, so I measured each step on its own. On my 43-section policy, hybrid search didn't help. Re-ranking put a right section first for every question.
date: 2026-12-26
tags:
  - rag
  - evals
  - retrieval
cover: cover.png
series: measuring-rag
part: 1
draft: true
bodyImages:
  - first-stage.png
  - fusion-lost-spotify.png
  - re-ranking.png
  - two-stages.png
---

For about a year, I thought hybrid search always needs re-ranking. I had read Anthropic's post on [contextual retrieval](https://www.anthropic.com/news/contextual-retrieval). They re-rank after they merge the search results, and that setup worked best.

That part is true. But I interpreted it wrong. I took re-ranking as a part of hybrid search, and I never questioned it.

Then I built search for an expense policy and tested each step alone. Hybrid search didn't beat plain vector search. Re-ranking did, and it didn't need hybrid search in front of it.

The answer was in Anthropic's numbers all along. They added one step at a time and measured how often search missed the right text:

| What they used | Searches that missed |
| --- | --- |
| Vector search | 5.7% |
| + a short context added to each chunk | 3.7% |
| + keyword search (this makes it hybrid) | 2.9% |
| + re-ranking | 1.9% |

Re-ranking has its own row, because it's a separate step.

## Two different jobs

![Stage 1 runs BM25 and vector search over 43 sections and fuses the lists. Stage 2 re-ranks the 10 candidates and keeps the top 5](two-stages.png)

**Hybrid search finds candidates.** It runs a keyword search (BM25) and a vector search, then merges the two lists. I merged them with reciprocal rank fusion, which looks only at each result's position in its list.

**Re-ranking sorts them.** It takes the 10 candidates and scores each one against the question. I kept the best 5.

You can use either one without the other.

## The test

My [expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy) answers questions about a company policy with 43 short sections. I wrote 34 questions and noted the sections that hold each answer.

I looked at two numbers:

- **Recall@5:** how many of the sections I needed are in the top 5.
- **MRR:** how high the first right section is. 1.00 means that it was always in first place.

## Hybrid search didn't help

![Recall@5 and MRR. BM25: 0.71 and 0.54. Vector: 0.86 and 0.93. Hybrid: 0.84 and 0.83](first-stage.png)

> One chunk per policy section, 34 questions, one run.

On recall, vector and hybrid are a tie. Hybrid did better on three questions and worse on three. The ranking is where it lost. Vector search put a right section first for 30 of 34 questions, and hybrid did it for 27.

One question shows why:

![For "Is a Spotify subscription reimbursable", vector search puts section 8.2 first. BM25 doesn't have it in the top 5. Hybrid loses it too](fusion-lost-spotify.png)

Vector search had the answer in first place. The policy talks about personal subscriptions and never says "Spotify", so BM25 had nothing to match and returned other sections. Fusion trusts both lists equally. The bad list pushed the right section out of the top 5.

But the result depends on chunk size. With chunks of up to 256 tokens, BM25 and hybrid both reached 0.99 recall, and vector search got 0.94. Those five chunks hold about 1,190 tokens, though. That is around two thirds of the whole policy, so finding the right part isn't hard anymore.

> I kept one chunk per section, because I wanted to cite exact sections.

## Re-ranking did

![Recall@5 and MRR. Vector: 0.86 and 0.93. With re-ranking: 0.94 and 1.00. Context with vector: 0.92 and 0.85. Context, vector and re-ranking: 0.97 and 0.97](re-ranking.png)

> "Context" means that an LLM wrote a short introduction for each chunk before I indexed it.

With re-ranking, a right section came first for all 34 questions. Putting the re-ranker after hybrid search gave the same recall (0.94) and a slightly lower MRR (0.97). So I left BM25 out.

Look at the third pair of bars. Anthropic's idea is to add context to every chunk before indexing. I tested that without a re-ranker first. It found more of the right sections, but it ranked them worse.

The chunks had started to look the same, because each one now opened with a similar sentence. Anthropic had a re-ranker after this step, so it wasn't fair to judge the context without one. I ran it again with the re-ranker. The order was repaired, and the two together gave the best recall.

>[!WARNING]
> This context isn't free. It needs one LLM call per chunk, and each call includes the whole document. So I made it a setting. For a bigger document, the eval has to show that it's worth the cost.

## The cheaper re-ranker was as good

My first re-ranker was a reasoning model that returned a sorted list. It scored just as well, but it added about 1.7 seconds to each question. Paying a reasoning model to sort ten passages made no sense to me.

So I switched to OpenAI's [Decisions API](https://developers.openai.com/api/docs/guides/decisions) a [system-1 model](/writing/what-is-a-system-1-model/post.md). You ask yes/no questions about a text, and it returns a probability for each one. I ask one question per passage, all in one request. That added about 0.2 seconds, and it costs about $0.21 for 1,000 searches.

## Would I skip hybrid search again?

For a small policy in plain language, yes. If your documents are full of product codes, error names or part numbers, test BM25 first. Exact words are what it's good at.

Anthropic tested on codebases, fiction and papers, with far more text than I have. My result doesn't disagree with theirs. It only says that a gain on a big mixed collection may not show up on 43 short sections. Thirty-four questions is also a small test, and one question moves recall by up to 3 points.

There is one thing I left out. The first version of this re-ranker made my search [much worse](/writing/measuring-rag/my-reranker-made-retrieval-worse), and the model wasn't to blame.

> [!NOTE]
> Setup: `text-embedding-3-small`, my own BM25, RRF with k = 60, `gpt-6-luna` for the Decisions API, December 2026. The [eval script](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/evals/retrieval.py) and the [full tables](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/docs/adr/0003-retrieval-design.md) are in the repo. The company and its policy are fictional.
