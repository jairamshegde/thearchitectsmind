---
title: 'Case study: an expense assistant that starts from the policy, not the agent'
summary: I designed an AI expense assistant that checks each expense against the policy when the employee records it. This post covers the problem, the design and the decisions behind it, with real bugs and eval results.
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
role: Senior AI Engineer
timeline: Nov - Dec 2026
problem: |-
  At Plyvant, about one in five expenses breaks the expense policy. Finance spends hours on rejections.

  The policy has 43 sections, and employees don't read it. They record an expense without knowing the rules, and finance rejects it later. The employee learns the rule too late.

  So the main feature is a policy check that runs when the employee records the expense.
cover: cover.png
featured: true
draft: true
---

**You tell it what you spent. It records the expense, checks it against the company policy, and shows you the rule it used.**

## What happens when you add an expense

You type: *"Add 75 for dinner in London last night with a glass of wine."*

![]()
