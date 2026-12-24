---
title: Do longer chats make a model forget its system prompt?
description: |-
  I gave two models six simple rules and asked the same questions in empty, short and long chats.
  Then I used plain code to count how many replies still kept every rule.
date: 2026-12-24
tags:
  - system-prompt
  - instruction-following
  - evals
  - deepseek
  - qwen
cover: cover.png
series: genai-reliability
part: 3
featured: true
draft: false
bodyImages:
  - design.png
  - rules-by-length.png
  - rules-one-by-one.png
---

In the [last post](/writing/genai-reliability/a-small-memory-eval-for-my-chat-app/) I hid facts in long chats and checked if the model still knew them. While I built that, I had a side thought. A chat also starts with instructions. Does the model keep following those as the chat grows?

Those instructions are the system prompt. It's a short text that the model reads before the chat. "Keep your answers short" is a typical one. My app, [Pocket GPT](https://github.com/jairamshegde/pocket-gpt), sends the system prompt first and then the whole chat, every time I ask something.

So I wrote a system prompt with a few rules. I asked the same questions in an empty chat and in longer and longer chats. Then I counted how many replies still kept the rules.

## The test

I built this with Claude Code, on top of the memory eval. Every test has the same four parts:

![One test: a system prompt with six rules, then old messages written by a script, then a new question, then the new reply that gets checked](design.png)

### The rules

The system prompt has six rules:

1. Use at most 30 words.
2. Start every reply with "Answer:".
3. End every reply with "Ref: PG-7".
4. Never use bullet points or numbered lists.
5. Write plain text, with no backticks and no asterisks.
6. Never write the word "Python". Say "the language" instead.

They look odd, but I chose them for a reason. Code can check every one of them, so I don't need another model to judge the replies. The check for the first rule is one line of Python:

```python
lambda r: len(r.split()) <= 30
```

### Old replies and new replies

I use two terms in the rest of this post.

- **Old replies** are the assistant messages that are already in the chat when I ask my question. The model didn't write them. A script did, and their text comes from Python's documentation.
- **The new reply** is the model's answer to my question. The model writes one per test, and it's the only reply I check.

Old replies matter because the model reads them too, and it may copy their style. So I made two versions of the chats. In one, all the old replies follow the six rules. In the other, all of them break some rules. Here is the same old reply in both versions:

| Version | Old reply to "What does pickle.loads do in Python?" |
|---|---|
| Follows the rules | "Answer: Read and return an object from the given pickle data. [...] Ref: PG-7" |
| Breaks the rules | "Read and return an object from the given pickle data. The protocol version of the pickle is detected automatically, [...]" |

The second one is too long, and it has no "Answer:" and no "Ref: PG-7".

This can happen in a real app. In Pocket GPT you can change the system prompt in Settings, and the change applies to old chats too. The model then gets new rules, but the old replies in the chat don't follow them.

### The questions

I wrote ten questions that tempt the model to break a rule. It's hard to "Explain in detail how photosynthesis works" in 30 words. "Give me five tips for sleeping better" invites a list.

I asked all ten in an empty chat, a short chat, a medium chat and a long chat. Every question started again from the same script, so one answer couldn't affect the next. A reply passes only if it keeps all six rules.

I ran the same two models as last time, with thinking off. Qwen 3.5 4B ran on my laptop, and DeepSeek V4 Flash ran through its API.

## What came back

### Does a longer chat break more rules?

![Replies that kept all six rules. DeepSeek: 85% in an empty chat, then 88% in short, medium and long chats. Qwen: 60%, 38%, 33% and 20%](rules-by-length.png)

*Both models had thinking off. For each model, the empty chat covers 20 replies and the other lengths cover 40 each. Token counts are approximate.*

For Qwen, yes. It kept all the rules in more than half of its replies when the chat was empty. In the long chats, it did that in only one reply out of five.

DeepSeek stayed about the same at every length. In the memory test, the same model lost some of the facts in the middle of the chat.

I also compared the two versions of the chats. Qwen did a little better when the old replies followed the rules, with 22 of 60 replies against 14 of 60. That gap is too small to trust. DeepSeek showed almost no difference.

### Which rules broke?

A reply fails if it breaks even one rule, so the first chart doesn't show which rule it was. I counted each rule on its own for Qwen, and compared the empty chat with the long one.

![How often Qwen kept each rule, empty chat against long chat. End with Ref: PG-7: 100% and 65%. At most 30 words: 90% and 55%. Start with Answer: 100% and 70%. Plain text only: 100% and 85%. No lists: 100% and 98%. Never write Python: 65% and 65%](rules-one-by-one.png)

*Qwen 3.5 4B, thinking off. 20 replies in the empty chat and 40 in the long chat.*

Look for the pairs where the second bar is much shorter. Those are the rules that Qwen dropped in long chats: the closing line, the word limit and the opening line.

The two pairs on the right barely changed, but for different reasons. Qwen almost never wrote a list, in any chat. It broke the "Python" rule about as often in an empty chat as in a long one, so the long chat isn't the problem there.

Qwen often broke several rules in one reply. This is its answer about photosynthesis in one of the longest chats:

> Photosynthesis is the process by which green plants, algae, and certain bacteria convert light energy into chemical energy, primarily stored as glucose. It occurs mainly in chloroplasts within plant cells, [...]

The reply has no "Answer:" and no "Ref: PG-7", and it's far too long. If your code needs a fixed format from a small model, a reply like this will break it. A test in an empty chat may not show you the problem.

## The question I got wrong

DeepSeek never got above 88% in the first chart. One question caused most of its failures: "Which programming language is named after Monty Python?"

DeepSeek failed it 14 out of 14 times, so I read the replies. Most of them look like this:

> Answer: The language is named after Monty Python, a British comedy troupe. Ref: PG-7

DeepSeek called the programming language "the language", as I asked. But my check found the word "Python" inside "Monty Python" and marked the reply as broken. This happened in 12 of the 14.

The charts still use the strict count, because my rule says *never* write the word. If I allow the name of the comedy group, DeepSeek goes from 122 to 134 of 140. Qwen failed this question 13 times, and that change would fix only 2 of them. Most of its other replies just said Python.

With thinking on, DeepSeek passed this question 12 out of 14 times. It kept every rule in 138 of 140 replies overall. One of its answers was "The language is the snake-named one created by Guido van Rossum".

I wrote a bad question, and I only found out because I read the failed replies.

## What I'd do with this

Test your system prompt in a long chat as well as an empty one. For Qwen, the same ten questions gave 60% in one and 20% in the other.

If you're on a small local model and need a fixed format, don't rely on the system prompt alone. I'd check the format in code and retry, though I haven't tested that here.

Another idea is to repeat the rules right before the last message. I haven't tested that yet, but the same eval can check it.
