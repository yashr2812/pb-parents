# PB Parents

A clickable product concept for buying health insurance for a parent who already has an illness.

I told Policybazaar that a father of 50 has diabetes. It showed 68 plans. The first price was ₹836 a month, with diabetes covered only after 3 years. Covering it from day 31 costs ₹1,086 a month, but that shows up later, as an add-on.

This prototype asks about the illness first. Then it shows three plans instead of 68, each with a reason.

| Ask about the illness | Three plans, early cover first | The exact policy line |
|---|---|---|
| ![Questions about his diabetes](images/questions.png) | ![Three plans for your father](images/plans.png) | ![An answer with the policy line and page](images/answer.png) |

## How it works

1. **Who:** who the plan is for, and their age.
2. **Illness:** a short pop-up asks since when, how it's treated and the last report. "Don't know" is always fine.
3. **Basics:** city, budget and any company cover.
4. **Plans:** three plans, ranked by simple rules, with the early cover price first and the lower price under it.
5. **Ask:** questions about the policy, answered with the exact line and its page number.

## How the AI answers

Typed questions go to Gemini with the policy text, page by page. It has to return the lines it relied on. The code then looks up each line in the policy. If a line isn't there, Gemini gets one more try. If it still isn't there, the page says so.

The ready questions don't use AI. I wrote those answers by hand and checked them against the policy documents.

| File | What it does |
|---|---|
| `app.py` | Shows the prototype and limits how many questions can be asked |
| `policy_ai.py` | Sends the question to Gemini and checks the quoted lines |
| `web/` | The screens, the plan rules and the text of the three policies |

## Run it on your computer

```
pip install -r requirements.txt
streamlit run app.py
```

It works without a key. To turn on typed questions, get a free key from [Google AI Studio](https://aistudio.google.com/apikey) and save it in `.streamlit/secrets.toml`:

```
GEMINI_API_KEY = "your key"
```

## Limits

- Prices are real quotes for one case: a father of 50 in Pune with diabetes on tablets, ₹10 lakh cover, 24 December 2026.
- It compares three plans, not the whole market.
- The two claims shown are samples, not real claims.
- The policy text comes from public documents by Care Health, Niva Bupa and HDFC ERGO, and belongs to them.

This is a concept by Yash Raut. It isn't a Policybazaar product, it isn't linked to Policybazaar or any insurer, and it isn't insurance advice.
