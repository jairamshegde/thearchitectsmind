---
title: Who checks the judge? Mine agreed with me and was still wrong
description: My LLM judge agreed with 15 of my 16 labels, so I used it. Then it failed answers that were right. I fixed it twice, and the first fix made it pass an answer that was wrong.
date: 2026-12-26
tags:
  - llm-as-judge
  - rag
  - evals
cover: cover.png
series: genai-reliability
part: 5
draft: false
bodyImages:
  - three-scores.png
  - verdicts.png
  - what-each-judge-sees.png
---

Can I trust my LLM judge? In my [last post](/writing/genai-reliability/can-i-trust-my-llm-judge), the answer was no. I graded chat titles from [Pocket GPT](/projects/pocket-gpt-a-chat-app-that-shows-what-its-model-gets-wrong), my chat app, by hand. The judge disagreed with me too often, and I didn't use its score.

This post looks at the same question from the other side. What if the judge *does* agree with you?

This judge grades answers from my expense assistant. It agreed with 15 of my 16 labels, so I trusted it. Then it graded real answers, and it marked good ones as wrong.

## A different judge

My [expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy) answers questions about a company policy. I had two versions to compare. One gets the [whole policy in its prompt](/writing/measuring-rag/i-built-rag-then-shipped-without-it), and the other is a RAG pipeline.

I wrote a reference answer for each question. The judge reads the question, my reference and the app's answer, and returns the probability that the answer is correct. 0.50 or more is a pass.

Before I used it, I checked it. I wrote 16 answers, some right and some wrong on purpose, such as an old limit or an invented rule. A lazy judge that always says "correct" would match 7 of them. Mine matched 15.

## The same answers, three scores

I ended up with three judges. All three use the same model and the same 0.50 pass mark. They differ in what they see and in the rule they follow:

![What each judge sees. Judge 1: question, reference and answer. Judge 2 adds the policy sections. Judge 3 gets the full question](what-each-judge-sees.png)

| Judge | What it sees | Its rule for extra detail in an answer |
| --- | --- | --- |
| 1 | Question, reference, answer | Not allowed, unless the reference has it too |
| 2 | The same, plus the policy sections | Allowed, if the policy supports it |
| 3 | The same as judge 2, but follow-up questions are written out in full | Same as judge 2 |

I ran the test like this:

1. Each version of the app answered the same 47 questions once, and I saved the answers.
2. Judge 1 graded the saved answers. If the app refused to answer, that counted as wrong.
3. I read what the judge got wrong, changed the judge, and graded the same saved answers again. I did that twice.

The score is the share of the 47 answers that passed.

![Three judges on the same saved answers. Whole policy: 85%, 98% and 96%. Retrieval: 74%, 83% and 83%](three-scores.png)

> The app's answers are identical in all three runs, so every change in the score comes from the judge.

The first judge gave the whole-policy version 85%. The citation check, which is plain code, gave it 98%. So I read the answers that the judge had failed.

There were seven. I agreed with the judge on three of them. The other four were right.

Here is one. The question was "I forgot to submit an expense from 45 days ago. Can I still submit it?"

- **My reference:** Yes, but your manager must add a written justification.
- **The app, shortened:** Yes, your manager must add a written justification. Expenses submitted after more than 60 days are not reimbursed.

The second sentence is true. It's in the policy. The judge gave the answer 0.34.

That was my fault. My prompt said that the answer must add "no limit or condition that the reference answer lacks". I wrote that to catch invented rules. But the judge couldn't tell an invented rule from a real one, because it had never seen the policy.

And none of my 16 labels had an answer with true extra detail. My check couldn't find a problem that it didn't contain.

## The fix that made something else worse

I gave the judge the policy sections, and changed the rule: anything extra must be supported by the policy. I also added five labels, four with true extra detail and one with an invented limit.

![Five answers with my verdict and the probability from each judge. Judge 1 fails three right answers. Judge 2 passes them but also passes two wrong ones. Judge 3 catches one of the two](verdicts.png)

The good answers went to 1.00. The invented limit got 0.01. The score went up to 98%.

Look at the fourth row, though. A user had asked about a trip to Tokyo and some hotel rules, and then: "What's my dinner limit there?" The app answered that it's $90 or $60, depending on the city. That isn't an answer. Tokyo is Tier 1, so it's $90.

The first judge had failed it. The second one gave it 0.96.

The judge saw only the last message. It didn't know what "there" was. With the policy in front of it, "90 or 60, depending on the city" looked perfectly true.

## Judge 3 gets the full question

For follow-ups, I now send the judge a full version of the question: "What's the dinner limit in Tokyo?" The Tokyo answer dropped to 0.02.

The score went *down*, from 98% to 96%. That was the better judge.

It still isn't perfect. The Chicago row is the same kind of mistake, and it got exactly 0.50, so it passes. A third answer of this kind, from the retrieval version, also passes. The judge also still accepts an answer that leaves out a required approval.

I stopped there. I could have reworded the prompt until every label matched. But then I'd have a judge that knows my 21 examples, and I'd learn nothing about answer 22.

## So who checks the judge?

I do, but labels alone weren't enough. Three things found the problems:

- **A second score from plain code.** Code said 98% and the judge said 85%. A gap like that means that one of them is wrong.
- **Reading the answers that the judge failed.** There were only seven.
- **Re-grading the old answers after each change.** I had saved them, so every difference came from the judge.

That third step is the one I'd miss most. Without it, I'd have seen 85% become 98% and thought that my app got better.

Both fixes were the same fix, really. I didn't need a smarter judge. Before you change the judge's prompt or pick a bigger model, ask if *you* could grade this answer with only what the judge can see. I couldn't have.

In this project the judge only reports a number. Code decides pass or fail, by checking the cited sections. The winner was the same under all three judges, and that's the part I trust.

> [!NOTE]
> Setup: `gpt-6-luna` through OpenAI's Decisions API, 47 answers from each version, one run per judge, December 2026. The final judge agrees with 20 of 21 labels, but I took four of those from its own earlier mistakes, so 20 of 21 flatters it. The [judge](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/evals/judge.py) and the [labels](https://github.com/jairamshegde/expense-compliance-assistant/blob/main/evals/datasets/judge_check.jsonl) are in the repo.
