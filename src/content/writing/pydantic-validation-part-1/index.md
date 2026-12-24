---
title: Three ways an LLM answer can go wrong, and how Pydantic catches them
description: An interview question about messy LLM output taught me to see Pydantic as a life cycle. Follow one answer from raw JSON to a Python object.
date: 2026-11-19
tags:
  - pydantic
  - python
  - structured-output
  - agent
cover: pydantic-cover.png
draft: false
bodyImages:
  - pydantic-life-cycle.png
  - pydantic-three-questions.png
  - pydantic-validation-order.png
  - pydantic-three-failures.png
---

# Three ways an LLM answer can go wrong, and how Pydantic catches them

A long time ago, an interviewer asked me to clean up a response from an LLM and raise the correct error when something was wrong with it. Three things could go wrong:

1. The JSON is broken.
2. The JSON is fine, but the data has the wrong shape.
3. The shape is fine, but the answer itself is wrong.

I don't have the code from that day. What stayed with me is a new way to look at Pydantic. Until then, I saw it as a type hinting library that works at run time. That question made me see a life cycle. Data arrives, Pydantic checks it, my code uses it, and it leaves again.

![A wall with a square hole. A blue square passes through into a room called your code and leaves as JSON. An orange triangle does not fit and becomes a ValidationError.](pydantic-life-cycle.png)

We hit this problem more often than we think. We also hand it to coding agents, so we stop seeing what happens inside. This post follows one LLM answer through each stage. I tested the code on Python 3.12 and Pydantic 2.14.4.

## The code that trusts too much

```python
def charge_user(amount: float):
    return amount * 1.18
```

Python does not check that type hint when the code runs. Pass `"hello"` and the function crashes. Pass `-500` and it returns a negative charge without a word.

The crash is the better failure. You notice a crash.

So watch for one moment: your code is about to trust data that something else produced. It could be an API request, an old database row, or an LLM response.

## Define: cut the hole

A model describes the data you accept. For each field, ask three questions. Must the sender include it? Can it be `None`? What happens if the sender leaves it out?

Think of an envelope. An empty envelope is not the same as no envelope.

![Four field declarations against three cases. name accepts only a value. nickname accepts a value or None, but not a missing field. role accepts a value, rejects None, and falls back to "user" when missing. bio accepts all three.](pydantic-three-questions.png)

Look at `nickname`. It accepts an empty envelope, but the envelope still has to arrive. Only a default makes a field optional.

Here is the model for our LLM answer:

```python
from typing import Self
from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

class Answer(BaseModel):
    answer: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)
    sources: list[str] = Field(default_factory=list)
    note: str | None = None

    @field_validator("confidence", mode="before")
    @classmethod
    def percent_to_fraction(cls, value):
        if isinstance(value, str) and value.strip().endswith("%"):
            return float(value.strip().removesuffix("%")) / 100
        return value

    @model_validator(mode="after")
    def confident_answers_need_sources(self) -> Self:
        if self.confidence > 0.8 and not self.sources:
            raise ValueError("a confident answer needs at least one source")
        return self
```

## Validate: the order matters

Pydantic runs these checks in a fixed order.

![Five steps in a row. Read parses the JSON and finds "92%". Clean turns it into 0.92. Convert checks the type. Limit checks the range from 0 to 1. Compare sees the whole object. If any of the first four steps fails, step 5 never runs.](pydantic-validation-order.png)

The order tells you where a rule belongs. Cleaning goes in a `before` validator, because `"92%"` would fail the type check. A plain limit goes in `Field`. A rule about two fields goes in the model validator, because no single field can see the other one.

## Fail: three problems, one exception

![Broken pieces above a hole, labelled BadJSON. A triangle too wide for a square hole, labelled WrongShape. A square with a question mark that fits the hole, labelled WrongAnswer.](pydantic-three-failures.png)

`model_validate_json` raises `ValidationError` for all three, even for broken JSON. To raise the correct error, look at the `type` and `loc` of the first problem. The `type` says what went wrong. The `loc` says where.

```python
class BadJSON(Exception): ...
class WrongShape(Exception): ...
class WrongAnswer(Exception): ...

def parse_answer(raw: str) -> Answer:
    try:
        return Answer.model_validate_json(raw)
    except ValidationError as e:
        first = e.errors()[0]
        if first["type"] == "json_invalid":
            raise BadJSON(str(e)) from e
        if first["type"] == "value_error" and first["loc"] == ():
            raise WrongAnswer(str(e)) from e
        raise WrongShape(str(e)) from e
```

Four bad responses, and what you get:

| Response | Error | Pydantic says |
|---|---|---|
| `{"answer": "Paris", "confidence": 0.92` | `BadJSON` | `Invalid JSON: EOF while parsing an object at line 1 column 38` |
| `{"answer": "Paris", "confidence": "high"}` | `WrongShape` | `Input should be a valid number, unable to parse string as a number` |
| `{"answer": "Paris", "confidence": "abc%"}` | `WrongShape` | `Value error, could not convert string to float: 'abc'` |
| `{"answer": "Paris", "confidence": 0.92}` | `WrongAnswer` | `Value error, a confident answer needs at least one source` |

The third row is why the code checks `loc`. A field validator and a model validator both give `value_error`. Only the model validator has an empty `loc`.

There is a catch. Pydantic collects every field error, but step 5 never runs when a field fails. If you send the errors back to the LLM for a retry, the second attempt can fail for a reason the first one never mentioned.

And `WrongAnswer` only means the answer broke a rule I wrote down. If the LLM says Lyon is the capital of France and cites a source, this code accepts it. Pydantic checks your rules. It does not check the truth.

## Leave: turn the object back into data

Now you have a normal Python object. When you finish with it, send it out again:

```python
result = Answer(answer="Paris", confidence=0.5)

print(result.model_dump_json())
print(result.model_dump(exclude_unset=True))
```

```text
{"answer":"Paris","confidence":0.5,"sources":[],"note":null}
{'answer': 'Paris', 'confidence': 0.5}
```

`exclude_unset=True` keeps only what the sender gave you. That is useful for a PATCH endpoint.

One warning. Pydantic does not check the object again when you change it. You can set `result.confidence = 40` and nothing complains. Set `validate_assignment=True` in `model_config` if you need that check.

## Three things my notes got wrong

- My notes said Pydantic raises an error if you forget `@classmethod` on a field validator. It does not. I keep the decorator because the docs use it and type checkers expect it.
- My notes said you cannot put `Field(default=5)` inside `Annotated`. You can.
- My notes said `str = None` does not make a field optional. That is half right. The sender can leave the field out, but Pydantic rejects a `None` that someone sends. Write `str | None = None` and both work.

## When to skip it

You do not need a model for everything. If your own code built the data two lines earlier, a plain function or dataclass is enough. Put the model at the border, where someone else's data comes in.
