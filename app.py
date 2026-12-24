"""PB Parents: a clickable product concept for buying health insurance for a parent.

The screens are a normal web page in the web folder. This file shows that page and
answers typed questions with Gemini. Run it with:  streamlit run app.py
"""

from datetime import date
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components
from google import genai

from policy_ai import POLICIES, answer_question

QUESTIONS_PER_VISITOR = 10
QUESTIONS_PER_DAY = 200  # a question can use two requests, so this stays inside the free tier

prototype = components.declare_component("pb_parents", path=str(Path(__file__).parent / "web"))

FULL_SCREEN = """<style>
[data-testid="stHeader"], [data-testid="stDecoration"] { display: none; }
iframe[title$="pb_parents"] { position: fixed; inset: 0; width: 100vw !important; height: 100vh !important; height: 100dvh !important; border: 0; }
</style>"""


def has_key():
    try:
        return bool(st.secrets.get("GEMINI_API_KEY"))
    except FileNotFoundError:  # no secrets file on this computer
        return False


@st.cache_resource
def day_counter():
    """One count of today's questions, shared by all visitors."""
    return {"day": None, "asked": 0}


@st.cache_data(show_spinner=False, max_entries=300)
def get_answer(plan, question, situation, facts, before):
    """Repeated questions come from the cache and use no quota."""
    client = genai.Client(api_key=st.secrets["GEMINI_API_KEY"])
    return answer_question(client, plan, question, situation, facts, before)


def reply_to(request):
    def text(name, longest):
        return str(request.get(name) or "").strip()[:longest]

    plan, question = request.get("plan"), text("question", 400)
    if not question or (plan != "all" and plan not in POLICIES):
        return {"problem": "That question didn’t come through. Please try again."}

    counter = day_counter()
    if counter["day"] != date.today():
        counter.update(day=date.today(), asked=0)
    asked = st.session_state.get("asked", 0)
    if asked >= QUESTIONS_PER_VISITOR or counter["asked"] >= QUESTIONS_PER_DAY:
        return {"problem": "The free question limit has been reached for now."}
    counter["asked"] += 1
    st.session_state["asked"] = asked + 1

    try:
        return get_answer(plan, question, text("situation", 500), text("facts", 2000), text("before", 800))
    except Exception as problem:
        print("Gemini request failed:", type(problem).__name__, problem)  # visible only in the app's logs
        return {"problem": "The AI is busy right now. Please try again in a minute."}


st.set_page_config(page_title="PB Parents: a product concept", layout="wide")
st.html(FULL_SCREEN)

request = prototype(live=has_key(), reply=st.session_state.get("reply"), key="prototype", default=None)
if request and request["id"] != st.session_state.get("answered"):
    st.session_state["answered"] = request["id"]
    st.session_state["reply"] = {"id": request["id"], **reply_to(request)}
    st.rerun()  # sends the reply to the page
