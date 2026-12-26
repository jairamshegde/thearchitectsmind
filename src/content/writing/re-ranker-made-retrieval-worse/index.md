---
title: My re-ranker made retrieval worse, and the eval caught it
description: I added a re-ranker to my policy search, and recall fell from 0.86 to 0.58. The model was fine. I had put the passages in the wrong field of the request.
date: 2026-12-26
tags:
  - rag
  - evals
  - debugging
cover: cover.png
series: measuring-rag
part: 2
draft: false
bodyImages:
  - before-after.png
  - laundry-scores.png
  - request-shape.png
---

A re-ranker has an easy job. Search finds 10 passages, and the re-ranker reads each one next to the question and moves the best to the top.

I added one to my policy search. Recall@5, the share of needed sections that reach the top 5, fell from 0.86 to 0.58.

That made no sense to me. The re-ranker sees more than the search does. It should at least not lose sections that the search had already found.

This follows my post about [testing each search step alone](writing/measuring-rag/hybrid-search-vs-re-ranking/). You need only one thing from it: I have 34 questions about an expense policy, and I know which sections answer each one.

## How bad it was

I ran the same 34 questions three times:

- **No re-ranker:** search results in their original order.
- **Re-ranker with the bug:** my first try. My request to the model had a mistake in it.
- **Re-ranker, fixed:** the same model, with the request corrected.

I'll get to the mistake below. First, the damage:

![Recall@5 and MRR. No re-ranker: 0.86 and 0.93. Re-ranker with the bug: 0.58 and 0.60. Re-ranker, fixed: 0.94 and 1.00](before-after.png)

> MRR shows how high the first right section is. 1.00 means always first.

With search alone, the top 5 always had at least one right section. After I added the re-ranker, 12 of the 34 questions had no right section in the top 5 at all.

A quick test by hand could have missed this. The re-ranker still put a right section first for 19 of the 34 questions. If I had tried two or three of those, everything would have looked fine.

## One question about laundry

I picked one failure: "Can I expense laundry on a 3-night trip?" The answer is in section 6.3, called Laundry. Vector search had it in first place.

After re-ranking, it was gone from the top 5. So I printed the raw scores. The laundry section got 0.39, the lowest of the ten. The other nine were between 0.47 and 0.50.

That didn't look like a model with a wrong opinion. It looked like a model that was guessing.

## The passages were in the wrong place

I used OpenAI's [Decisions API](https://developers.openai.com/api/docs/guides/decisions). A request has two parts:

- **`input`** is what the model reads. The guide calls it "shared evidence for the questions".
- **`questions`** is what the model answers about that input. Each one gets a probability back.

So the policy passages belong in `input`, because the model has to read them. Then each question can ask, "Does passage 3 help?"

I did it the other way. My `input` held only what the employee asked. I pasted each passage into its own entry in `questions`:

```python
# With the bug, shortened
input = f"Employee's question: {query}"
instructions = f"This passage contains information needed to answer the question.\n\n{passage}"

# Fixed, shortened
input = f"Employee's question: {query}\n\nPassages:\n\n{numbered_passages}"
instructions = f"Passage [{i}] contains information needed to answer the employee's question."
```

![With the bug, the input holds only what the employee asked, and each passage sits inside a question. After the fix, the input holds what the employee asked and all the passages, and the questions refer to them by number](request-shape.png)

The model answers each question from what is in `input`. In my version, there were no passages in it.

Nothing failed. There was no error or warning, and I got back ten tidy probabilities. Some of them were even confident. The best score per question ranged from 0.25 to 1.00.

## The same question after the fix

![Laundry scores. With the bug: the right section at 0.39 and the other nine between 0.47 and 0.50. After the fix: the right section at 1.00 and the others between 0.00 and 0.04](laundry-scores.png)

The model, the policy and the ten passages were the same. The laundry section went from 0.39 to 1.00, and nothing else scored above 0.04.

Over all 34 questions, recall went to 0.94, and a right section came first every time.

## What I do now

I check what each field *means*, not only what type it takes. Both versions of my request were valid.

When a new part makes things worse than having no part at all, I look at my own code first. "This model is bad at ranking" would have been an easy thing to write down. I would have removed a step that turned out to be the biggest gain in the pipeline.

And I print the raw scores for one failure before I change anything. Ten numbers told me more than the average did.

I found this only because I had labelled the right sections for 34 questions. Without them, I would have seen some odd answers and no reason to look at the request.

> [!NOTE]
> Setup: `text-embedding-3-small` for search, `gpt-6-luna` through the Decisions API, one chunk per policy section, one run per version, December 2026. The [fixed re-ranker](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/src/expense_compliance/retrieval/rerank.py) is in the repo.
