---
title: The one question which helps you come out of tutorial hell like never before
description: |-
  I rebuilt my RAG app four or five times, adding features no need or metric asked for, and never felt like I was learning.
  Here's the one question experienced engineers ask instead, and why building the worst version first gets you out of the spiral.
date: 2026-12-11
tags:
  - building
  - walking-skeleton
cover: walking-skeleton-cover-image.png
featured: true
draft: false
---

On my third attempt at a RAG app, the citations broke.

The app answered questions. Under each answer, it showed its sources. But the sources were raw chunks, not the original documents. A chunk might hold half the context, or less. Every citation also showed the same score. I tweaked it. The scores still weren't right.

I couldn't tell where the bug lived. By then the app had too many moving parts. Any one of them could have caused it.

## I need the reason, not the syntax

Copy-pasting syntax from the internet or from an LLM doesn't click for me. I need the reason behind a thing.

Here's a small example. A few months ago, I noticed something about for loops. No DSA tutorial had told me this. Say `n` is the number of elements. `range(n - 1)` lets you compare each element with the next one. You never hit an index error:

```python
for i in range(n - 1):
    print(nums[i], nums[i + 1])
```

And `range(1, n)` comes at it from the other side. It compares each element with the one before it:

```python
for i in range(1, n):
    print(nums[i - 1], nums[i])
```

That blew my mind. The tutorials jumped straight to the two-sum solution. They even showed the optimal one. But they skipped this. Once I knew the reason, I could use the pattern myself.

So I trust reasons. The trouble starts when I go looking for them.

## The spiral

I start one step. It fires a fork of thought. The fork sends me back to the basics. The basics aren't enough. So I learn another piece of basics. Later I find out the task never needed it.

RAG looked simple once I understood it. Extract text from a PDF, CSV, markdown or docx file. Split it into chunks. Embed the chunks and index them. At query time, embed the question the same way. Take the top 5 chunks. Hand them to the LLM.

Then I kept adding. Why was RAG invented? What are the different chunking techniques? Why is fixed-size chunking bad? Then contextual RAG. Then hybrid search. Then multi-tenancy. I couldn't even test some of it properly. I didn't have the documents to cover every case. Then a FastAPI endpoint. Then a frontend, to make it nicer for users. Then streaming broke. So I learned what streaming is. Then citations.

I'm guilty here. No need and no metric asked for any of those features. I added them for the sake of learning.

I ran that project four or five times. It did run end to end. But I stuffed it with complexity. Each attempt ended with the same feeling. I'm not learning anything. I'm not progressing. It was like perfecting one step at a time. My brain kept telling me I was doing something wrong.

## The counterintuitive advice

Experienced engineers do the opposite. They build the worst version possible, end to end, first. Then they ask one question:

> Does the input go through all the steps to the output?

That's the whole test. It doesn't ask whether the thing is good, fast or complete. It only asks whether the parts connect.

Alistair Cockburn calls this a walking skeleton: "a tiny implementation of the system that performs a small end-to-end function" ([source](https://bensguide.substack.com/p/walking-skeleton)).

If you can't answer that question for your project, you're in the spiral.

## Why it works

Here's the reason. That's what I need.

The connections break first. An extractor, a retriever, an API and a frontend can each work alone. They can still fail when they meet. A skeleton makes them meet on day one.

After that, every change is small. If the app worked before my change and broke after it, the bug is in my change.

Think about my citation bug. With a skeleton, citations would have been one small step on top of a working app. They'd have been the only new thing. I'd have seen the chunk-instead-of-document problem right away.

## The ladder I should have built

Here's what my RAG app should have looked like. Each version runs end to end before the next one starts. Each one adds one idea.

- **v0:** one .txt file. Split it by paragraph. Embed the chunks. Take the top 3 by cosine similarity. Send them to the LLM. Print the answer. One script.
- **v1:** five test questions with the answers I expect. Then I can see how many it gets right.
- **v2:** PDF extraction. The same five questions still pass.
- **v3:** citations. Each answer shows which document it came from.
- **v4:** a FastAPI endpoint, no streaming.
- **v5:** streaming.
- **v6:** a frontend.
- **Later:** better chunking, hybrid search, contextual RAG, multi-tenancy. Only when a test question fails for a reason one of them would fix.

v1 is the step I always skipped. Without test questions, every advanced technique looks necessary. I also can't tell whether one helped.

## When I feel the pull

I ask two questions:

1. Does the skeleton need this right now? If not, it goes on a later list.
2. Which step does this improve? If I can't name the step, I don't need it yet.

The later list matters. My curiosity doesn't go away. It just gets a place to wait.

## Where this fails

Without enough fundamentals and some real struggle, all advice fails. That includes this one.

I'm going to try this on the next thing I learn. I'll write up what actually happens in a separate post.
