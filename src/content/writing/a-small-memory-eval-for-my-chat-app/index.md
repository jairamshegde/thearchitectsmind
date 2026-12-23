---
title: 'Lost in the middle: a small memory eval for my chat app'
description: I hid facts in long chats to test my app's memory. DeepSeek missed more in the middle, and Qwen mixed up similar ones.
date: 2026-12-23
tags:
  - evals
  - arize-phoenix
  - observability
cover: cover.png
series: genai-reliability
part: 2
featured: true
draft: false
bodyImages:
  - design.png
  - phoenix-experiment.png
  - outcomes.png
  - prompt-fix.png
  - position.png
  - length.png
---

I spent 20 to 30 days learning about LLM evals and observability. I read blogs, watched video tutorials, ran my own experiments and chatted with LLMs. I picked up some pieces. I knew what Arize Phoenix was for, and I knew the basics of evals. I also knew that you have to be careful with old metrics like recall and precision when a model writes free text. But I hadn't built one small thing that worked from start to finish.

Then I watched one more video, ["The Subtle Art Of Winning In Tech"](https://www.youtube.com/watch?v=_iw7UgH1iFk). It was about the coder mindset. After that I stopped watching and built something with Claude Code. It's an eval of about 300 lines of Python, and it asks one question about memory.

Memory is one of the first tricky parts you hit when you build with LLMs. Your app's "memory" is just the old messages that you send back to the model each time. They are part of the context, and the model interprets them.

> If I tell my chat app something, does it still know it 30,000 tokens later?

I expected worse recall with longer chats.

## The test

The app is [Pocket GPT](https://github.com/jairamshegde/pocket-gpt), a small self-hosted chat app I'm building. It sends the whole chat history to the model every time.

I borrowed two known ideas. [Needle in a haystack](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) hides one fact in a long text and asks for it. [Lost in the middle](https://arxiv.org/abs/2307.03172) is the finding that models use the start and end of a long input better than the middle. I changed both the chat length and the position of the fact, so one eval tests both ideas.

![A test chat with five facts at five positions, five lookalikes and unrelated filler, followed by a question](design.png)

Each chat has five facts about me, placed at the start, 25%, the middle, 75% and the end. The rest of the chat is filler. It has questions about Python functions, and Python's own docstrings answer them. The filler costs nothing, and it never mentions my locker.

Every fact also gets a lookalike. One message says "My locker code at the climbing gym is 7319." Another message says "My brother's locker code at the pool is 4482." The question uses different words: "I'm about to go climbing. What number opens my locker?"

A model could find a single locker code by searching for it. With two codes in the chat, it has to know whose locker I mean.

The model sees each test as a normal chat with many turns, where user messages and assistant replies alternate. A short chat has about 25 turns, and a long one has about 250. But nobody had this chat live. A script wrote all the old messages, including the assistant's replies. The model wrote only one reply per test, the answer to my question. Every question started again from the same script, so one answer couldn't affect the next.

Plain code does the scoring:

```python
def grade(reply: str, answer: str, wrong: str | None) -> str:
    """correct, wrong_fact (gave the decoy or outdated fact), both, or missed."""
    right, bad = _has(answer, reply), _has(wrong, reply)
    if right:
        return "both" if bad else "correct"
    return "wrong_fact" if bad else "missed"
```

I also asked all 15 questions with no chat history. Ten of them have lookalikes. In the other five, a fact changes later or the answer needs two facts. Both models got 0 out of 15, so they couldn't guess any answer.

## What came back

I ran two models with thinking off. Qwen 3.5 4B ran on my laptop, and DeepSeek V4 Flash ran through its API.

I looked at two things: how long the chat was, and where the fact was in it.

### Does a longer chat make it worse?

![Facts remembered by chat length. DeepSeek: 88% in short chats, 81% in medium, 82% in long. Qwen: 76%, 60% and 66%](length.png)

> Both models had thinking off. Each bar covers 100 questions for DeepSeek and 50 for Qwen. Token counts are approximate.

I expected each longer chat to do worse. That didn't happen. Both models did best in the short chats, but the long chats did no worse than the medium ones. A gap of a few points may also be chance.

### Does it matter where the fact is?

"Start" means that the fact was in my first message. "End" means that it was in my last message before the question. The other three positions are in between.

![Facts remembered by position. DeepSeek: 95% at the start, 75% a quarter in, 78% in the middle, 72% three quarters in, 98% at the end. Qwen: 83%, 60%, 67%, 63%, 63%](position.png)

> Both models had thinking off. Each bar covers all chat lengths, with 60 questions for DeepSeek and 30 for Qwen.

DeepSeek remembered facts from the start and the end best. It forgot more of the facts in between. This problem has a name: lost in the middle. Researchers described it in 2023, and this 2026 model still has it. It happened even in the short chats.

Qwen was different. It remembered facts from the start best. After that, its results stayed between 60% and 67%, and the end was no easier than the middle.

I also ran DeepSeek with thinking on, and that fixed nearly all of it. It got 149 of 150 right, and the first word took about half a second longer.

## Two mistakes I had to fix

The results above come from my final runs. I made two mistakes before I got there.

- **Mistake 1: I gave the models different settings.** Some models can think, which means they write hidden reasoning before they answer. DeepSeek thinks by default. I had turned thinking off for Qwen, because it's too slow on my laptop. In that first run, DeepSeek got 99%, but it had help that Qwen didn't have. I turned thinking off for DeepSeek too, and its score dropped to 82%.

- **Mistake 2: I sent the wrong system prompt.** A system prompt is the instruction that the model reads before the chat. My app has a saved one that says to teach Python. The memory eval sent it with every question, and I didn't notice.

I found this by accident in another eval, which checks how my app names chats. One chat only said "hi", and the app named it *Python Learning Help*. That name came from my system prompt.

I changed the prompt to "You are a helpful assistant" and ran the eval again:

![Facts DeepSeek remembered. With the wrong prompt: 90% in short chats, 80% in medium, 76% in long. With the fixed prompt: 88%, 81% and 82%](prompt-fix.png)

> DeepSeek V4 Flash with thinking off, 100 questions per bar.

With the wrong prompt, the score fell each time the chat got longer. That was exactly what I had predicted. With the fixed prompt, the long chats did as well as the medium ones. The differences are small, so I can't say that the prompt caused the drop. But I can't claim a steady drop either.

One result was the same in both runs. DeepSeek still missed more facts in the middle.

## One number wasn't enough 

Qwen got 67% right overall. That number doesn't tell you what happened in the other 33%, so I read the wrong answers. Here are three of them:

| Question | Reply | What happened |
|---|---|---|
| Which floor is my car on? | "I don't know where you park your car; [...]" | It lost the fact and said so |
| Which food must a restaurant keep off my plate? | "Shellfish and cashews (and the pepper if you associate them with your neighbor's dog)." | My allergy, my flatmate's, and a dog called Pepper |
| What number opens my locker? | "4482" | That's my brother's locker |

My score counts all three as wrong, but they don't cause the same harm. The first reply tells me that something went wrong. The last reply gives me my brother's code, and it doesn't warn me.

So I sorted the wrong answers into two groups:

- **Didn't give my fact.** The model said it didn't know, or it gave a general answer such as "call a locksmith".
- **Gave someone else's fact.** The model used the lookalike, such as my brother's locker code.

![Wrong answers out of every 100. Didn't give my fact: DeepSeek 8, Qwen 13. Gave someone else's fact: DeepSeek 8, Qwen 20](outcomes.png)

> Both models had thinking off. In some of the "someone else's fact" answers, the model gave my fact too.

Look at the two bars on the right. Out of every 100 answers, Qwen gave someone else's fact in 20, and DeepSeek did it in 8. Qwen's biggest problem wasn't forgetting. It mixed people up.

> Here is what I learned from this experiment. A number doesn't help much until you read the wrong answers. Only then can you decide what to count, and how.

I also found a bug in our scoring this way. The code marked "March 22nd." as *no answer*, because the pattern knew "14th" but not "22nd".

## Sometimes the model never sees your message

A model can also miss a fact for a simpler reason. The fact never reached it.

Ollama limits how much text a model can read at once. On my 16 GB Mac, the default limit is 4,096 tokens. If the chat is longer than that, Ollama can cut off the oldest messages.

I tested this with a small model, Qwen 3.5 2B. I put my locker code, 7319, in the first message of a chat with about 5,000 tokens. Then I asked for the code. The model answered "42". Ollama had cut off the first message, and it showed no error.

This doesn't happen with every model. Qwen 3.5 4B ignored the limit and gave the right code. I tried each model only once, so treat this as a warning.

You can check this in your own app. Look at the prompt tokens in your trace. If that number is lower than the size of your chat, the model didn't see everything.

## Run it yourself

You need Python 3.12, Docker and Ollama.

```bash
git clone https://github.com/jairamshegde/pocket-gpt.git && cd pocket-gpt
ollama pull qwen3.5:4b-mlx
pip install -r requirements.txt -r evals/requirements.txt
docker compose up -d phoenix
python -m evals.memory_eval --lengths 2000 --haystacks 2 --out results.jsonl
```

This is the short version. The full local run took about 25 minutes. Qwen spent most of that time reading the 32k chats, at around 90 seconds each. The DeepSeek run took about a minute.

You can see every question, reply and grade in Phoenix at `localhost:6006`, under Datasets & Experiments. If you run a second model on the same cases, you can compare the two there.

![Phoenix comparing DeepSeek with thinking and Qwen on the same questions](phoenix-experiment.png)

*Phoenix shows lower averages than this post because it includes the 15 no-history questions, and the models should fail those.*

## What I haven't tested yet

A script wrote my chats. In a real chat, the model writes every reply, and its own mistakes stay in the history. That could change the results.

I haven't tested a fix in the app either, but the results give me two ideas:

- **Turn thinking on.** DeepSeek got almost everything right with it, and it added about half a second.
- **Repeat important facts near the end.** DeepSeek remembered facts from the end best. Qwen didn't, so this may not help every model.

This post is only about facts. A chat app also has to follow its instructions, so I tested that in the [next post](/writing).


> [!NOTE]
> Setup: MacBook with M1 and 16 GB, Ollama 0.40.24, Phoenix 23.0.0, `arize-phoenix-client` 5.1.1, December 2026. Qwen: 150 questions, thinking off. DeepSeek: 300 with thinking off, 150 with thinking on. Default temperature, system prompt "You are a helpful assistant.", one run per question. The facts and people are made up.
