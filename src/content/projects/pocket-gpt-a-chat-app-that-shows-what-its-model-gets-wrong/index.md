---
title: 'Pocket GPT: a chat app that shows what its model gets wrong'
summary: A self-hosted chat app for local and cloud models. It traces every reply, so you can open the exact prompt behind a bad answer. Three small evals run on the app's own code and measure what the model forgets, ignores or gets wrong.
stack:
  - python
  - fastapi
  - arize-phoenix
  - opentelemetry
  - ollama
  - deepseek
  - postgresql
date: 2026-12-23
links:
  repo: https://github.com/jairamshegde/pocket-gpt
role: Solo project
problem: A chat app can look fine in a demo and still forget facts, ignore its instructions or make things up. You can't see any of that from the chat window.
cover: cover.png
featured: false
draft: false
bodyImages:
  - chat-to-trace.gif
  - architecture.svg
---

I said "hi" to my chat app, and it named the chat **Python Learning Help**.

Nobody had mentioned Python. My saved system prompt told the assistant to teach it, and the app sent that prompt along when it asked the model for a title. The same prompt had also spoiled a memory test that I was ready to believe.

One wrong title led me to both problems. I built Pocket GPT to make mistakes like these easy to find.

![Animation: a chat on the left and its Phoenix trace on the right, from sending a message to pressing Stop](chat-to-trace.gif)

## In short

- **What it does:** lets you chat with a local Ollama model, OpenAI, Anthropic or any OpenAI-compatible API. It records each reply as a trace in Arize Phoenix.
- **How it works:** a trace shows what happened in one chat. An eval asks the same kind of question many times and shows how often the answer is wrong.
- **What I found:** DeepSeek V4 Flash recalled 98% of facts from the end of a chat, but only 78% from the middle. A small local model kept all my rules in 60% of replies in an empty chat, and in 20% after a long one. The samples are small, so [read the limits](#results).
- **Status:** works on your own machine, for one user. It has no login, so don't put it on a public server.

## Why I built it

I spent 20 to 30 days on blogs, videos and experiments about evals and observability. I learned pieces of it. I knew what Phoenix was for, but I hadn't built one small thing that worked from start to finish.

So I took a chat app I had started in February and added the missing parts. A chat app is a good place to learn this, because everyone already knows what it should do. It should remember what you said and follow its instructions. Both are easy to say and easy to test.


## What happens when you send a message

![Architecture: the browser calls FastAPI and ChatService, which streams from an LLM provider and saves to PostgreSQL. Spans go to Phoenix and JSON logs go to stdout, linked by a trace id](architecture.svg)

Take the message from the animation: *Why should I trace LLM calls? Answer with three short bullet points.*

1. The app saves your message in Postgres. It then loads the whole chat and puts the system prompt in front. This is all the "memory" the model has.
2. The model streams its reply, and the browser shows the text as it arrives.
3. The app saves the reply with its token counts: 51 in, 118 out.
4. A few seconds later, the trace appears in Phoenix. The outer span, `chat_turn`, holds your message and the reply. The inner span holds the model call, with the full prompt, the tokens and the time it took.
5. The app asks the model for a title. That call gets its own trace, so a bad title is as easy to check as a bad reply.

The tracing setup is one call. This is a trimmed version of it, from `app/core/observability.py`:

```python
from phoenix.otel import register

register(
    project_name="pocket-gpt",
    endpoint="http://localhost:6006/v1/traces",
    batch=True,            # send spans in the background
    auto_instrument=True,  # trace the OpenAI and Anthropic SDKs
)
```

That covers the model calls to OpenAI and Anthropic. I wrote the `chat_turn` span and the Ollama span by hand. In my test, tracing added 2.7 ms to a turn.

## Three decisions that shaped the design

### The evals run the app's own code

I could have written a separate script that calls the model directly. That would test the model, but not my app. The evals call the same chat service and the same title function that the app uses. That's how the title bug showed up. The bug was in my code, and a separate script would have missed it.

The cost is that app settings can leak into a test. That happened to me, and it's the [bug below](#a-wrong-title-that-spoiled-a-different-test).

### Code gives the scores, not another LLM

Code can check if a reply contains the right locker number, or if it stays under 30 words. For titles I tried an LLM judge, because "good" is hard to check in code.

The judge passed 89% of 90 titles. Then I graded 20 of them myself, and we agreed on only 14. I changed its prompt, switched to a cheaper model, and tested again on 20 new titles. It agreed with me on 11 to 13. A judge that always says "good" would have scored 11.

So I dropped the judge's score. Code now checks what it can: the length of a title, and whether a chat with no topic stays "New Chat". Code can't tell me if a title is useful, so I still have to read some myself.

### Prompts go in traces, not in logs

To debug a bad reply, you need the full prompt. But a chat holds private text, and I don't want that in log files. So the text goes only to Phoenix, which runs on your own machine. The logs keep the model, tokens, time and a `trace_id`.

The cost is that you have two places to look. The `trace_id` takes you from a log line to the right trace.

## Results

Thinking was off for both models.

| What I measured | Qwen 3.5 4B, on my laptop | DeepSeek V4 Flash, API |
| --- | --- | --- |
| Recalls a fact from earlier in the chat | 101 of 150 | 251 of 300 |
| Keeps all six rules, empty chat | 12 of 20 | 17 of 20 |
| Keeps all six rules, after about 35,000 tokens | 8 of 40 | 35 of 40 |

I expected memory to get worse as the chat got longer. For DeepSeek, the position of the fact mattered more than the length:

| Where the fact was | DeepSeek recalled |
| --- | --- |
| Start | 57 of 60 |
| Middle | 47 of 60 |
| End | 59 of 60 |

With thinking on, DeepSeek got 149 of 150. The first word took about half a second longer. If your app depends on facts from earlier in a chat, I'd test that setting first.

The type of mistake matters too. When I asked Qwen for my locker code, it once gave me my brother's. A wrong code is worse than "I don't know", because nothing warns the user.

These are small checks, not benchmarks. I ran each question once. The long chats are padded with Python documentation, not real conversation. One of my rule questions was also unfair to DeepSeek, and it caused most of its failures there.

## A wrong title that spoiled a different test

My first fair-looking memory run agreed with my prediction. DeepSeek fell from 90% to 80% to 76% as the chat grew. I could have stopped there.

Then I ran the title eval and saw *Python Learning Help* on a chat that only said "hi". The title request included my saved system prompt. In that test, 15 of 90 titles were about Python for no reason. After I removed the prompt from the request, none were.

That made me check the memory eval. It had been sending the same "teach Python" prompt with every question. I switched it to "You are a helpful assistant" and ran everything again. The scores were now 88%, 81% and 82%. The steady drop was gone, but the weak spot in the middle was still there.

Now the evals ignore my saved system prompt. I also read the wrong answers before I trust a score, above all when the score agrees with me.

## Try it

You need Python 3.12, Docker and one model. That can be a local one from Ollama, or an API key.

```bash
git clone https://github.com/jairamshegde/pocket-gpt.git && cd pocket-gpt
pip install -r requirements.txt
docker compose up -d        # Postgres and Phoenix
uvicorn app.main:app --host 127.0.0.1
```

Open `127.0.0.1:8000`, choose a model in Settings and send a message. Then open `localhost:6006` and look at the trace. The [README](https://github.com/jairamshegde/pocket-gpt#evals) shows how to run a short eval next.

## What's next

- **Repeat the rules near the last message.** Qwen lost its rules in long chats, and the same eval can show if this helps.
- **Test on real conversation.** Python documentation is easy to generate, but nobody chats like that.
