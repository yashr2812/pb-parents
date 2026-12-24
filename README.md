# PB Parents

A clickable product concept for buying health insurance for a parent who already has an illness.

I told Policybazaar that a father of 50 has diabetes. It showed 68 plans. The first price was ₹836 a month, with diabetes covered only after 3 years. Covering it from day 31 costs ₹1,086 a month, but that shows up later, as an add-on.

This prototype asks about the illness first. Then it shows three plans instead of 68, each with a reason.

**[Try it live](https://pbparents.streamlit.app/)**

![The policy PDF, opened from a plan at the line about diabetes](images/pdf.png)

![Ask AI, with questions to pick from](images/ask.png)

| Tell it about him | Three plans, early cover first | Check the dates, then buy |
|---|---|---|
| ![Describing his health in plain words](images/illness.png) | ![Three plans for your father](images/plans.png) | ![When each thing is covered, and the full price](images/buy.png) |

## How it works

1. **Who:** who the plan is for, and their age.
2. **Illness:** describe him in English, Hindi or Hinglish and AI fills in the form, or tap the illness and answer a short pop-up. "Don't know" is always fine.
3. **Basics:** city, budget and any company cover.
4. **Plans:** three plans, ranked by simple rules, with the early cover price first and the lower price under it. Each plan has a PDF icon that opens its real policy, at the line that matters.
5. **Ask AI:** pick a question or type one. Each answer links to the exact line on its policy page.
6. **Buy:** the date each thing is covered from, the full yearly price, and a last check that no illness is left out. The demo stops before payment and saves nothing.

## What the AI does

| Job | How it stays honest |
|---|---|
| Fills in the form from the buyer's own words | It records only what they said. The buyer checks it before moving on. |
| Answers a question from the policy, then suggests what to ask next | It has to copy the policy lines it relied on. The code looks up each line in the policy. |
| Reads the whole policy and lists what could surprise them at claim time | Each point needs its own policy line. A point without one is left out. |

If a line isn't in the policy, Gemini gets one more try. If it still isn't there, the page says so.

AI doesn't pick the plans or set the prices. Those follow plain rules. The ready questions don't use AI either. I wrote those answers by hand and checked them against the policy documents.

| File | What it does |
|---|---|
| `app.py` | Shows the prototype and limits how much AI each visitor can use |
| `policy_ai.py` | The three AI jobs, and the check on every policy line |
| `web/` | The screens, the plan rules and the text of the three policies |
| `web/pdf/` | The three policy PDFs, and [PDF.js](https://mozilla.github.io/pdf.js/) to show them |

## Run it on your computer

```
pip install -r requirements.txt
streamlit run app.py
```

It works without a key. To turn on the AI, get a free key from [Google AI Studio](https://aistudio.google.com/apikey) and save it in `.streamlit/secrets.toml`:

```
GEMINI_API_KEY = "your key"
```

## Limits

- Prices are real quotes for one case: a father of 50 in Pune with diabetes on tablets, ₹10 lakh cover, 24 December 2026.
- It compares three plans, not the whole market.
- The two claims shown are samples, not real claims.
- The policy text and PDFs are public documents by Care Health, Niva Bupa and HDFC ERGO, and belong to them. PDF.js is by Mozilla, under the Apache 2.0 licence.

This is a concept by Yash Raut. It isn't a Policybazaar product, it isn't linked to Policybazaar or any insurer, and it isn't insurance advice.
