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
draft: true
bodyImages:
  - design.png
  - phoenix-experiment.png
---

I spent 20 to 30 days learning about LLM evals and observability. I read blogs, watched video tutorials, ran my own experiments and chatted with LLMs. I picked up some pieces. I knew what Arize Phoenix was for, and I knew the basics of evals. I also knew that you have to be careful with old metrics like recall and precision when a model writes free text. But I hadn't built one small thing that worked from start to finish.

Then I watched one more video, ["The Subtle Art Of Winning In Tech"](https://www.youtube.com/watch?v=_iw7UgH1iFk). It was about the coder mindset. After that I stopped watching and built something with Claude Code. It's an eval of about 300 lines of Python, and it asks one question about memory.

Memory is one of the first tricky parts you hit when you build with LLMs. Your app's "memory" is just the old messages that you send back to the model each time. They are part of the context, and the model interprets them.

**If I tell my chat app something, does it still know it 30,000 tokens later?**

I expected worse recall with longer chats.

## The test

The app is [Pocket GPT](https://github.com/jairamshegde/pocket-gpt), a small self-hosted chat app I'm building. It sends the whole chat history to the model every time.

I borrowed two known ideas. [Needle in a haystack](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) hides one fact in a long text and asks for it. [Lost in the middle](https://arxiv.org/abs/2307.03172) is the finding that models use the start and end of a long input better than the middle. I changed both the chat length and the position of the fact, so one eval tests both ideas.

![A test chat with five facts at five positions, five lookalikes and unrelated filler, followed by a question](design.png)

Each chat has five facts about me, placed at the start, 25%, the middle, 75% and the end. The rest of the chat is filler. It has questions about Python functions, and Python's own docstrings answer them. The filler costs nothing, and it never mentions my locker.

Every fact also gets a lookalike. One message says "My locker code at the climbing gym is 7319." Another message says "My brother's locker code at the pool is 4482." The question uses different words: "I'm about to go climbing. What number opens my locker?"

A model could find a single locker code by searching for it. With two codes in the chat, it has to know whose locker I mean.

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

![Heatmaps of facts recalled by chat length and position for Qwen 3.5 4B and DeepSeek V4 Flash](heatmaps.png)

I ran two models: Qwen 3.5 4B on my laptop, and DeepSeek V4 Flash through its API.

Length mattered less than I expected. DeepSeek with thinking off got 88% right at 2.3k tokens and 82% at 32k. Qwen got 76%, then 60%, then 66%. I only had 50 to 100 questions per length, so I can't call either one a steady decline.

Position mattered a lot for DeepSeek:

| Where the fact was | Recalled (of 60) |
|---|---|
| Start | 57 |
| 25% | 45 |
| Middle | 47 |
| 75% | 43 |
| End | 59 |

That is lost in the middle, on a 2026 model. DeepSeek already showed it in the 2.3k chat. Qwen also did best at the start, with 25 of 30, but it did no better at the end than in the middle.

Thinking fixed nearly all of this for DeepSeek. It got 149 of 150 right, and the first word took about half a second longer.

## Two runs I had to throw away

The first comparison was unfair. Our first DeepSeek run scored 149 out of 150, far ahead of Qwen. But DeepSeek thinks by default, and I had turned thinking off for Qwen because it's too slow on my laptop. When I turned thinking off for both, DeepSeek dropped from 99% to 82%.

The second run agreed with my prediction. With thinking off, DeepSeek fell from 90% to 80% to 76% as the chat grew. Then I ran a different eval on chat titles. The app named a chat *Python Learning Help*, and that chat only said "hi". My app has a saved system prompt that tells the assistant to teach Python. The memory eval had sent that prompt with every question.

We changed the eval's prompt to "You are a helpful assistant" and ran everything again. The steady drop disappeared, but DeepSeek still missed more facts in the middle. If I had stopped at the result I expected, I would have reported a drop that the fair run didn't show.

## One number wasn't enough

Qwen got 67% overall. That number doesn't tell you how it fails, so I split the wrong answers by type:

![Share of correct, mixed-up and missing answers by chat length for both models](outcomes.png)

All three of these replies score zero:

| Question | Reply | What happened |
|---|---|---|
| Which floor is my car on? | "I don't know where you park your car; [...]" | It lost the fact and said so |
| Which food must a restaurant keep off my plate? | "Shellfish and cashews (and the pepper if you associate them with your neighbor's dog)." | My allergy, my flatmate's, and a dog called Pepper |
| What number opens my locker? | "4482" | That's my brother's locker |

With the first reply, the user knows that something went wrong. The last reply gives them the wrong code with no warning. One in five of Qwen's answers included the lookalike. For DeepSeek with thinking off, it was one in twelve.

Recall alone hides this difference. Don't just create numbers and present them. Read the wrong answers first, then decide what to count.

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
