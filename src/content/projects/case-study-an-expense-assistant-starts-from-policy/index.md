---
title: An expense assistant that checks the policy before finance does
summary: |-
  An AI assistant that records expenses from plain words and checks each one against company policy on the spot.
  Code decides if a rule is broken, and the LLM explains it with the policy section. Tested with evals, and live to try.
stack:
  - langgraph
  - openai
  - fastapi
  - deepeval
  - arize-phoenix
  - deepseek
  - postgresql
date: 2026-11-20
links:
  repo: https://github.com/jairamshegde/expense-compliance-assistant
  demo: https://expense-assistant-2rf0.onrender.com
role: 'Solo project: design, build, deployment'
timeline: Nov - Dec 2026
problem: Employees learn the expense rules only when finance rejects their claim. About one in five expenses breaks the policy, and finance spends hours on rejections.
cover: architecture.png
featured: true
draft: false
bodyImages:
  - screenshot.png
  - flow.gif
---

A $75 dinner in London is within **Plyvant's** expense policy. Add a glass of wine and it isn't. Today, employees find that out when finance rejects the expense.

This assistant tells them while they record it, and shows the rule.

![The web app saves a $75 dinner in London and explains that section 3.5 doesn't pay for alcohol with a meal](screenshot.png)

## In short

- **What it does:** records expenses from plain words, checks each one against the policy, and answers policy questions with citations.
- **How it works:** a LangGraph router sends each message to an expense agent or a policy agent. Code decides if an expense breaks a rule, and the LLM explains why.
- **How well:** the check found all 33 problem expenses in 371 sample records, with no false alarms. Policy answers cited the right sections for 98% of 47 questions. I tuned on these same cases, so [read the limits](#results).
- **Status:** live. The first visit can take about a minute, because the free server goes to sleep.

> [!NOTE]
> Plyvant is a fictional client that I invented for this project. The code, the bugs and the eval results are real.

## Why I started from the policy

The brief was **an AI assistant for expenses**. That doesn't tell you what to build. So I looked at where the process breaks: an employee records an expense without knowing the rules, and learns the rule too late. The most useful feature is a policy check at the moment of recording.

That changed how I designed the data. I didn't ask "which fields does an expense have?" I went through the policy and asked which facts each rule needs.

| Policy rule | Facts it needs | Who fills them |
| --- | --- | --- |
| Dinner limit is $90 or $60 per person, by city | `meal`, `city`, `attendees` | LLM, from your words |
| No alcohol with a meal | `has_alcohol` | LLM, from your words |
| Receipt needed from $25 | `has_receipt` | LLM, after asking you |
| No payment after 60 days | `date`, `submitted_on` | LLM fills the first, code the second |

The agent came after this. Its job is to turn a sentence into these fields, and to ask when one is missing.

## What happens when you add an expense

Here is the same dinner, step by step. You type: *Add 75 for dinner in London last night with a glass of wine.*

![Animation: a $75 dinner with wine goes from the chat to the supervisor, the expense agent, the policy rules and Postgres, and the reply cites section 3.5](flow.gif)

1. The **supervisor** reads the message and sends it to the expense agent.
2. The **expense agent** turns the words into fields: amount, city, meal, alcohol. It asks if you have a receipt, because the policy needs one from $25.
3. **Code** checks the fields against the policy. $75 is under the $90 dinner limit for London, but the policy doesn't pay for alcohol with a meal.
4. The agent saves the expense, explains the problem and shows section 3.5.

Policy questions go to a separate **policy agent**, which answers with citations. A delete always stops and waits for your approval. That pause is saved in Postgres, so it survives a server restart.

## Three decisions that shaped the design

### Code decides, the LLM explains

The LLM is good at turning **food at 7am** into `meal: breakfast`. It shouldn't decide if `$75` is over a limit. Code does all the limit checks, totals and duplicate checks, so I can test them exactly.

The same rule covers safety. Delete approval is in code, not only in the prompt. The employee's identity comes from the login, so the LLM can't choose whose expenses it opens.

### A router, not a supervisor that calls agents as tools

I built both designs with the same expense agent and ran the same 38 routing cases on each.

| | Router | Agents as tools |
| --- | --- | --- |
| Correct routes | 37/38 | 37/38 |
| LLM calls for a simple add | 3 | 4 |

The scores were equal, so I chose the router. It makes one less LLM call, and the specialist's answer reaches the user unchanged. The router has one real limit: it plans before it sees any results. A task like "resolve my flagged claim" will need the other design.

### The whole policy in the prompt, not RAG

I built a retrieval pipeline with embeddings and re-ranking. Then I compared it with the simple option: put the whole policy in the prompt.

| | Whole policy | Retrieval |
| --- | --- | --- |
| Cites the right sections | 98% | 85% |
| Answerable questions it refused | 1 of 47 | 7 of 47 |

Retrieval often found the dinner limit but missed the table that says which tier a city is in. An answer needs both. The policy is only about 1,750 tokens, so the simple option won. For a much larger policy, I would test retrieval again.

## Results

| What I measured | Target | Result |
| --- | --- | --- |
| Policy check finds the real problems | 98% | 33 of 33 |
| Policy warnings that are correct | 90% | 33 of 33 |
| Agent fills the policy fields correctly | 95% | 140 of 140 |
| Policy answers cite the right sections | 90% | 98% of 47 |
| Says **not covered** when the policy has no answer | 100% | 15 of 15 |
| Supervisor picks the right agents | 95% | 37 of 38 |

These numbers are optimistic. I used the same cases to improve the prompts and rules, and most results come from one run. A separate test set that the system has never seen is on the roadmap.

## A bug that changed how I write prompts

In an early version, I typed `aprove` at the approval prompt. The code treated the typo as a rejection, which was correct. But the tool result told the LLM **do not retry**, and that text stayed in the conversation. When I asked for the delete again, the agent refused more than once. It read one old instruction as a permanent ban.

Now the terminal asks again after a typo, and the prompt says that a new request from the user is allowed. This is safe because the approval check in code still runs on every delete.



## What's next

- **Tracing on the live service.** Phoenix already records every agent, LLM and tool step on my machine. The deployed app doesn't send traces yet.
- **A separate test set**, with evals that run in CI.
- **Insights agent** for spending trends, and a **report agent** for monthly summaries. The cover image shows both as planned.
- **A separate test set**, with DeepEval running the evals in CI. Today's evals use my own scripts.

The [design doc](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/docs/design-doc.md) and [decision records](https://github.com/jairamshegde/expense-compliance-assistant/tree/main/docs/adr) have the details.
