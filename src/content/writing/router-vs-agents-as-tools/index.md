---
title: Router or agents as tools? I built both
description: 'There are two common ways to connect several agents: a router that hands over, or a supervisor that calls agents as tools.'
date: 2026-12-26
tags:
  - langgraph
  - multi-agent
  - evals
cover: cover.png
draft: false
bodyImages:
  - one-add.png
  - scores.png
  - which-one.png
---

My [expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy) has more than one agent. One records expenses, and another answers policy questions. Something has to decide who gets each message.

There are two common designs. I built both, with the same expense agent and the same routing rules, and tested them on the same messages.

## What happens when you add a lunch

![For "Add 18 for lunch today", the router design makes 3 LLM calls and the expense agent replies to the user. The tools design makes 4, and the supervisor writes the reply](one-add.png)

**Router.** One LLM call reads the message and returns a plan, such as `["expense_agent"]`. Code runs that plan. The expense agent answers the user itself.

**Agents as tools.** A supervisor LLM sees each agent as a tool. It calls one, reads the result, and decides what to do next. When it's done, it writes the reply.

The router makes 3 calls for this message, and the supervisor makes 4. The extra call is the supervisor repeating what the expense agent has already said.

## The scores tied

I had 38 test messages, and I knew which agents each one should reach. 13 of them are follow-ups in a longer chat.

![Router 37 of 38. Tools, first call only, 34 of 38. Tools, full path, 37 of 38](scores.png)

> `gpt-6-luna`, one run of each design.

I scored the supervisor in two ways. If I count only its first decision, it gets 34. That looks like a clear win for the router.

But take this message: "Add 30 for lunch and tell me if wine is allowed with dinner". It needs two agents. The router has to name both at once. The supervisor can call the expense agent, wait, and *then* call the policy agent. A test that stops after the first step marks that as a failure.

So I also gave it fake results and let it continue for up to 4 calls. It scored 37, the same as the router.

> If an agent works in steps, score the whole path. The first step alone makes it look worse than it is.

Both designs failed the same message. The expense agent offers to record something as "other" and asks "Do you want me to?", and the user says "nah". The router passed that one in two other runs on the same day, so I treat it as noise.

## Why I chose the router

With equal scores, I looked at everything else.

**Speed.** One less LLM call on every message.

**The user's own words.** The supervisor writes its own request for each agent, and small things change on the way. In one run, "Add 18 for lunch" became "Add an $18 USD lunch". The expense agent then told the user that it had assumed US dollars. The user had never mentioned a currency.

**The agent's own reply.** Policy answers cite exact sections. I don't want another model to reword them. In the run I measured, the supervisor passed the reply on unchanged. In earlier runs by hand it sometimes reworded, and once it dropped the city that the agent had assumed. I haven't measured how often that happens.

**Steps that can't be skipped.** Every new expense gets a policy check, and every delete waits for approval. I put both in code inside the expense agent, so they run with either design. If you build only one thing from this post, make it that. Don't leave a safety step to the model that routes.

## Where the router can't follow

The router plans before it sees any result. For most messages that's fine.

![If you can plan the whole request before you see a result, use a router. If the next step depends on a result, use agents as tools](which-one.png)

"My October claim was flagged. Sort it out." You can't plan that one. If the claim is a duplicate, delete the copy. If the receipt is missing, write a declaration. You have to know the cause first, and only then can you pick the next step.

I plan to support that later. I won't replace the router for it. The supervisor will be one more agent that the router can choose, and only those messages will pay for the extra calls.

## My advice

Start with the router if you can list what your users ask for. Move to agents as tools when you can name a real request that needs a result before the next step. I could name one, and it's still on the roadmap.

One warning about my numbers: I tuned the routing rules on these same 38 messages. The tie between the designs is fair, because both used the same rules. The 37 itself is probably too high.

> [!NOTE]
> Setup: LangGraph, `gpt-6-luna`, 8 December 2026. The [experiment](https://github.com/jairamshegde/expense-compliance-assistant/tree/main/experiments/subagents_as_tools) and the [decision record](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/docs/adr/0001-supervisor-router-over-subgraphs.md) are in the repo. Run it with `python -m experiments.subagents_as_tools.eval`. It calls the real model, so it costs a little.
