---
title: 'Mingraph: a small LLM workflow and agent framework, built from scratch'
summary: A small framework for LLM workflows and agents in about 1,000 lines of plain Python. I built it to learn what LangChain and LangGraph do underneath, and to practise object-oriented design on a problem I knew.
stack:
  - Python
  - LangChain
  - LangGraph
  - Ollama
  - OpenAI
date: 2026-10-11
links:
  repo: https://github.com/jairamshegde/mingraph
problem: I knew LangChain and LangGraph from their documentation, but not how they worked inside. I could also define every OOP term, and still froze when I had to design something myself.
lessons: To learn object-oriented design and design patterns in Python.
cover: Building Blocks of an AI System.png
featured: true
draft: false
bodyImages:
  - architecture.svg
  - agent-steps.gif
---

I gave a small agent two tools and asked for the temperature in Paris, in Fahrenheit. The weather tool returned `18`, and the model told me Paris was 18°F.

I was ready to blame the model. The trace showed that **my tool never said the number was in Celsius**. I found that because the agent records every step it takes.

## In short

- **What it does:** runs chains of steps, calls tools, searches documents and runs a single agent. It works with OpenAI, Anthropic and local Ollama models.
- **How it works:** a pipeline or an agent talks to the model through one interface, `BaseLLM`. Changing the model doesn't change the rest of the code.
- **What I found:** adding `°C` to one tool's result took a small model from 0 of 8 correct answers to 6 of 8. The sample is small, so [read the limits](#results).
- **Status:** a learning project, not a production library. Anthropic works for chat, but not for tool calling yet.


## Why I rebuilt it

I wanted to learn object-oriented design, and building another calculator from a tutorial wasn't working. So I chose `LangChain` and `LangGraph` as my reference. I knew what they did, but not how. I rebuilt one part at a time, and used a design pattern only when that part needed one.

## What happens when you ask the agent a question
![System diagram: your code calls a pipeline or an agent, and both reach OpenAI, Anthropic or Ollama through one BaseLLM interface](architecture.svg)

> You ask: *What's the temperature in Paris and in Tokyo, in Fahrenheit?*

![Animation: the agent sends the question to the model, runs get_weather and to_fahrenheit when the model asks for them, and stops when the model answers that Paris is 64°F and Tokyo is 75°F](agent-steps.gif)

1. The **agent** adds your question to its memory and sends the conversation to the model, with a list of tools.
2. The **model** replies with a request: call `get_weather` for Paris and Tokyo.
3. The **tool registry** finds the function, checks the arguments and runs it. The results go back to the model.
4. The model asks for `to_fahrenheit`, and the same thing happens again.
5. The model stops asking for tools and gives an answer, so the agent stops. If that never happens, a step limit ends the run with an error.

The model decides what to do, and the code does it.

## Three decisions that shaped the design

### When a tool fails, ask who can fix it

If the model sends bad arguments, the error goes back to the model, because it can correct them. If the tool itself breaks, the run stops. A model that hears "the service is down" may answer anyway, as if nothing happened.

The cost is that one network failure ends the whole run.

### Trim memory by turns, not messages

A long chat has to be cut before it goes to the model. Keeping the last few messages looks simple, but the cut can separate a tool call from its result, and providers reject that.

So I cut by turns. A turn is a user message and everything after it, up to the next user message. A tool call and its result always stay together. The cost is that one long turn can still be large.

### Repeated code isn't always shared code

All three model adapters have the line `self._model = model`. The usual advice is to move it to the base class. I left it where it was, because each adapter stores a different company's model name. The lines match, but they don't have the same reason to change.

The cost is one repeated line in each adapter.


## Results

**Units in tool results.** Same agent, same prompt, `qwen3.5:0.8b` on Ollama, 8 runs each:

| The weather tool returned | Correct answers |
| --- | --- |
| `18` | 0 of 8 |
| `18°C` | 6 of 8 |

**Memory.** One chat of four questions on `gpt-4o-mini`. The last question needs a fact from the first:

| What the model sees | Input tokens, last call | Remembered? |
| --- | --- | --- |
| The whole chat | 148 | Yes |
| A summary and the latest turns | 97 | Yes |
| Only the last turn | 36 | No |

These are small checks, not benchmarks. The first uses one very small model, and the second is a single run.


## A bug that taught me what "done" means

Sometimes the agent reported that it had answered, but the answer was empty. In the trace, the model had written the answer in its private thinking and then sent a blank reply.

My agent only checked one thing: did the model ask for a tool? If not, it assumed there was an answer. Now a blank reply doesn't count, and the agent asks again within the step limit. When I repeated the same final call 42 times, 2 replies were blank. Asking again worked both times.

## What's next

**Permission checks.** The agent should ask before it runs a risky tool. Today it runs every tool the model asks for.

I wrote about each part as I built it, including the wrong turns, in the [mingraph series](/writing/mingraph/). 

To see me use LangGraph itself, read about [my expense assistant](/projects/case-study-an-expense-assistant-starts-from-policy/).
