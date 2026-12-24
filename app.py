"""PB Parents: a clickable product concept for buying health insurance for a parent.

The screens are a normal web page in the web folder. This file shows that page and
does the AI work with Gemini. Run it with:  streamlit run app.py
"""

from datetime import date
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components
from google import genai

from policy_ai import POLICIES, answer_question, fill_form, read_policy

REQUESTS_PER_VISITOR = 15
RULES = (Path(__file__).parent / "policy_ai.py").read_text(encoding="utf-8")  # a change here drops saved answers
REQUESTS_PER_DAY = 200  # one request can call Gemini twice, so this keeps free use in check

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
    """One count of today's AI requests, shared by all visitors."""
    return {"day": None, "asked": 0}


@st.cache_data(show_spinner=False, max_entries=300)
def get_answer(kind, plan, words, situation, facts, before, rules):
    """Repeated requests come from the cache and use no quota."""
    client = genai.Client(
        api_key=st.secrets["GEMINI_API_KEY"],
        http_options={"retry_options": {"attempts": 1}},  # policy_ai.py tries a second model instead
    )
    if kind == "fill":
        return fill_form(client, words)
    if kind == "read":
        return read_policy(client, plan, situation, facts)
    return answer_question(client, plan, words, situation, facts, before)


def reply_to(request):
    def text(name, longest):
        return str(request.get(name) or "").strip()[:longest]

    kind, plan, words = request.get("kind"), request.get("plan"), text("words", 400)
    allowed = {"ask": [*POLICIES, "all"], "read": list(POLICIES), "fill": [None]}
    if plan not in allowed.get(kind, []) or (kind != "read" and not words):
        return {"problem": "That didn’t come through. Please try again."}

    counter = day_counter()
    if counter["day"] != date.today():
        counter.update(day=date.today(), asked=0)
    asked = st.session_state.get("asked", 0)
    if asked >= REQUESTS_PER_VISITOR or counter["asked"] >= REQUESTS_PER_DAY:
        return {"problem": "The free AI limit has been reached for now."}
    counter["asked"] += 1
    st.session_state["asked"] = asked + 1

    try:
        return get_answer(kind, plan, words, text("situation", 500), text("facts", 2000), text("before", 1800), RULES)
    except Exception as problem:
        print("Gemini request failed:", type(problem).__name__, problem)  # visible only in the app's logs
        return {"problem": "The AI is busy right now. Please try again in a minute.", "error": type(problem).__name__}


st.set_page_config(page_title="PB Parents: a product concept", layout="wide")
st.html(FULL_SCREEN)

request = prototype(live=has_key(), reply=st.session_state.get("reply"), key="prototype", default=None)
if request and request["id"] != st.session_state.get("answered"):
    st.session_state["answered"] = request["id"]
    st.session_state["reply"] = {"id": request["id"], **reply_to(request)}
    st.rerun()  # sends the reply to the page
