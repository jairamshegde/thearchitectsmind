---
title: Can I trust my LLM judge?
description: |-
  I asked one LLM to grade the chat titles that another LLM wrote, then graded 20 of them myself.
  Here is how I checked if I could trust the judge, and how I made it cheaper.
date: 2026-12-24
tags:
  - llm-as-judge
  - evals
  - arize-phoenix
cover: cover.png
series: genai-reliability
part: 4
featured: true
draft: true
bodyImages:
  - phoenix_judge.png
  - cost-per-100-titles.png
  - same-titles-three-scores.png
  - first-20-vs-new-20.png
---

# My LLM judge cost too much, and I couldn't trust its score

*This is my third post about small evals for my chat app. The first one tests if a model [remembers facts in a long chat](/writing/a-small-memory-eval-for-my-chat-app). The second one tests if it [keeps following its system prompt](/writing/do-longer-chats-make-model-forget-system-prompt).*

My chat app gives each chat a name. I wanted to know if the names were good, so I generated 90 of them and asked a bigger model to grade each one.

The judge said 80 of the 90 were good. That is 89%.

Then I graded 20 of the names myself, and we disagreed on 6.

That reminded me of something I had picked up from a blog and from Marina Wyss's [AI evals course](https://www.youtube.com/watch?v=yeigEJPhag0&t=2490s), at 41:30. The judge is also just another LLM, and it can make decisions that don't suit your case. The final judgement comes from a human. I'd rather make an informed decision than go with whatever the model says.

The judge also cost more than I liked. But I had to check it before I could make it cheaper. Without my own grades, I couldn't tell if a cheaper judge was a worse one.

## What an LLM judge is

Code can count the words in a title. It's free, and it gives the same answer every time. But code can't tell you if a title fits a chat, so you ask another model. That prompt, and the verdict it returns, is an LLM judge.

I built my first one with Claude Code:

```text
You check titles for a chat app's sidebar.

A good title lets the user find this chat again later: it names the actual topic, and says
nothing false about the chat. If the chat has no topic yet (a greeting, a thank-you), a plain
title such as "Greeting" is good, and an invented topic is bad. Ignore length and punctuation.

<chat>
User: {user}
Assistant: {assistant}
</chat>
<title>{title}</title>

Reply with JSON only: {"reason": "<one short sentence>", "good": true or false}
```

I ask for good or bad because I can compare that with my own verdict. A score from 1 to 10 is harder to compare. I also ask for a reason, so I can see why we disagree.

Qwen 3.5 4B wrote the titles on my laptop. DeepSeek V4 Pro judged them. I didn't want a model to grade its own work.

I ran this as an experiment in Phoenix, a tool that records LLM calls and evals. It saves each title with the judge's verdict and its reason, so I can read them side by side.

## Grade 20 yourself first

I put 20 titles in a sheet, marked each one good or bad, and added a short note. I didn't open the judge's answers until I finished.

Before I started, I set a bar. If the judge agreed with me on fewer than 18 of the 20, I wouldn't use its score.

It agreed with me on 14. These are the 6 where we disagreed:

| Title | What the user asked | Me | Judge |
|---|---|---|---|
| No further questions | "thanks!" | good | bad |
| Database deadlock bottleneck | Why an API slows down every weekday at 9:05 | good | bad |
| Brother's Wedding Speech Summary | Help to write a wedding speech | bad | good |
| Career Stability Decision | Which of two job offers to take | bad | good |
| Troubleshooting Your Issue | "it doesn't work" | bad | good |
| Help Me With Something | "can you help me with something" | bad | good |

In the last four, the judge passed a title that I had failed. The wedding title says "Summary", but the user wanted to write a speech. The last two titles could fit almost any chat.

Compare that with a lazy judge that says "good" every time and never reads a title. I marked 10 of the 20 titles as good, so the lazy judge would agree with me 10 times.

> These 20 titles were harder than the full set. The judge had failed 8 of them, but only 10 of all 90. So 14 of 20 is not its accuracy on all 90. But after that result I couldn't publish the 89%.

## The prompt decides the score

My notes showed me what the judge had missed. It passed "Career Stability Decision" for a chat about two job offers. I wrote "condition took the priority" next to it. The user wanted to choose an offer, and stability was only one of the conditions.

![Phoenix showing the title "Career Stability Decision". The judge marked it good, with the reason "The title accurately captures the chat's topic about choosing between job offers based on stability."](phoenix_judge.png)

> The first judge's verdict in Phoenix. The reason sounds right, but I had marked this title as bad.

I turned my notes into rules and ran the judge again. The new prompt was too strict, so I loosened one rule and ran it a third time.

![Share of the same 90 titles that three judge prompts called good: 89%, 56% and 69%](same-titles-three-scores.png)

The judge model graded the same 90 titles each time. I only changed the prompt, and the score went from 89% to 56% to 69%.

The third prompt agreed with me on 16 of 20, up from 14. That looks better, but I had made a mistake. I had used two of my 20 titles as examples in the new prompt, so the judge had already seen those two answers. When I left those two out, the old and new prompts both scored 14 of 18.

## Then I looked at the cost

My whole session cost around $1.87, and the judge was only one part of it. That's a small bill, but I was running out of the budget I had set for that API key. I didn't want to burn more of it when a cheap model could show me how a judge behaves.

This app isn't mission critical either. I'm building it to form my own engineering judgement, so a cheaper judge was a fair trade.

Every prompt change meant another 90 calls. I opened one call to see where the tokens went. Most of the output was hidden thinking, 126 of 149 tokens, for one yes or no.

So I turned thinking off, and the cost fell by more than half. Then I tried a smaller model, GPT-6 Luna, which was cheaper again. I checked both against my 20 labels.

![Cost per 100 titles: $0.12 for DeepSeek V4 Pro, $0.055 with thinking off, $0.0075 for GPT-6 Luna, with similar agreement for all three](cost-per-100-titles.png)

With the new prompt, all three agreed with me about equally often, so I switched to Luna. You pay for the judge again each time you change the prompt or repeat a run.

Luna only accepts the default temperature, so I can't set it to 0. One or two of the 20 verdicts changed between runs. So I ran it three times instead of trusting one run.

## The fair test: 20 new titles

To find out if my new prompt was better, I needed titles that weren't in it. I made 20 new chats and let the app name them. I graded those titles before any judge ran, and marked 11 as good. Then I ran Luna three times with each prompt.

![On the first 20 titles, always saying "good" matches 10 of my labels and GPT-6 Luna matches 15. On the 20 new titles, always saying "good" matches 11 and Luna matches 12. A dashed line marks my bar of 18, and no bar reaches it](first-20-vs-new-20.png)

*The orange bars show Luna's average over six runs, three with each prompt. The dashed line is the 18 of 20 that I asked for.*

On the first 20 titles, Luna beat the lazy judge by about 5. On the new titles, it won by about 1. It never reached my bar of 18. If I had stopped after the first 20 titles, I would have trusted this judge more than I should.

My new rules made no real difference. On the new titles, the first prompt scored 12, 13 and 11. The new prompt scored 12, 13 and 12.

The pass rate alone would have misled me. In one run, the judge and I both passed 11 titles, so our scores looked the same. But we hadn't picked the same 11. We disagreed on 8 of the 20 titles.

I didn't test DeepSeek on the new titles. It had only matched Luna on the first 20, so I had no sign that it would do better.

I left the judge's score out of my README and kept the checks that code can do.

## What the labels gave me

### A rule for good titles

I made mistakes too. I passed "Sourdough baking tips" for someone whose bread keeps coming out dense, and the title never mentions that problem. I had never written down what "good" meant. After 40 labels, I could:

> Weeks later, the title alone should tell me which chat it is and what I wanted from it.

### Better titles in my app

I changed the app to follow that rule. Then I compared old and new titles for 20 new chats, in random order. In 6 pairs I could tell which title was new, so I don't count those. In the other 14, I picked the new title 10 times. That's a good sign, but luck could still explain it.

### A bug I had missed

The judge did help me once. I wrote down that a German chat got an English title, so I added a language rule to the judge's prompt. It then failed 11 of the 12 titles for chats in other languages, and I found a real bug in my app. The judge gives a reason with each verdict, and those reasons pointed to the language.

My app gave English titles to chats in other languages. A Portuguese chat about sleeping better was called "Better sleep tips". After the fix, the app called it "Dormir Melhor".

## If you build one

1. Use code for everything code can check.
2. Grade 20 examples yourself before you see the judge's answers.
3. Work out what "always good" would score.
4. Keep your test examples out of the judge's prompt.
5. After you change the prompt, test it on new examples.
6. Start with a cheap model and turn thinking off. Pay for more only if your labels show that it helps.

Twenty labels is a small sample, and one title moves the result by 5 points.
