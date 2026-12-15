---
title: Your Customer Is Now an Agent
description: "Four times in a year and a half we built for AI agents without knowing where it would lead. What it taught me: building is easy now, and knowing what to build is the work."
date: 2026-12-15
kind: essay
talk: "Talk at Alive AI 2026, Istanbul"
toc: true
image: /og/your-customer-is-now-an-agent.png
imageAlt: "Title card for the essay Your Customer Is Now an Agent. A boarding pass from Istanbul to Konya reads: found by her agent, approved by her, paid by her."
---

*Researched and drafted with Claude; views are my own.*

*This is the written form of my talk at Alive AI Istanbul. The
[slides](/talks/alive-ai-2026/) are online, narrated in English and Turkish.*

"Konya on Saturday after nine, for my mother-in-law."

That sentence used to be a small job. Open the website, choose the cities,
pick the date, filter dozens of options, compare, decide, fill in the form.
The traveler did all of it. Now she says one sentence to an assistant, and
the assistant does the searching.

It's early, but it can already be measured: in the 2025 holiday season, traffic
from AI assistants to travel sites was up
[539% on the year before](https://business.adobe.com/blog/ai-driven-traffic-surges-across-industries),
according to Adobe. The one who arrives at an airline's door is, more and
more often, someone the customer sent.

I lead the Digital Lab at Turkish Technology, and for a year and a half we
have been getting ready for that visitor. Here is what we did, and which
part of it was hard.

## Four times early

**An MCP server, May 2025.** MCP is a standard way for a company to offer
its systems to AI assistants as tools. It was six months old when we built
our first server, in about three weeks. With it, an assistant could search
our flights, check a booking and look up the baggage allowance. Nobody had
asked us for it, and we had no idea how it would be used. We built it anyway.

**ChatGPT and Claude.** Then came the app review. ChatGPT rejected our app
three times, and it took three to four months to go live. Claude took about
two weeks, and there we were
[the first airline in the directory](/blog/one-backend-every-ai-agent/). In
ChatGPT we were not first. Whoever got there before us had started with a
much smaller app; we already had a full server, so we submitted all of it.
That was our mistake. Building had been the short part.

**WebMCP, September 2026.** An agent on an ordinary website is a tourist
with a phrasebook: it looks, guesses, types and hopes. With
[WebMCP](/blog/tools-not-pages-webmcp/) the page hands it tools instead. It
has been live on turkishairlines.com, built by our Digital Channels team, and
on ajet.com since September. Then, with the AJet web team, we sent our own
voice assistant onto the AJet booking pages. The traveler talks and the page
moves: it runs the search, chooses the fare, fills in the passenger form and
picks a free window seat. At the payment page it stops. She enters her card
herself.

**The Personal Agent Protocol, October 2026.** MCP says what an agent can
do. This protocol, Poppy for short, answers a different question: who is
this agent, and who sent it? The first draft was published on 9 October. On
the 13th our first version was running in a test environment, and
[writing it had taken a day](/blog/personal-agent-protocol-turkish-airlines/).
A month later Sierra announced version 1.0 and
[named Turkish Airlines](https://sierra.ai/blog/releasing-poppy) among the
design partners going live.

<figure>
<div class="figure-frame">
<svg class="fig" viewBox="0 0 760 292" role="img" aria-labelledby="yca-steps-title yca-steps-desc" font-size="13">
<title id="yca-steps-title">Four early steps, each making the next one cheaper</title>
<desc id="yca-steps-desc">Four steps on a rising staircase. May 2025: an MCP server, built in three weeks. 2025 to 2026: ChatGPT and Claude, with three rejections in ChatGPT before going live. September 2026: WebMCP, where the page hands the agent tools. October 2026: the Personal Agent Protocol, whose first version took one day.</desc>
<text class="fig-title" x="24" y="34" font-size="15">Four early steps, each making the next one cheaper</text>
<line class="fig-grid" x1="24" y1="268" x2="736" y2="268"/>
<rect class="fig-box" x="24" y="186" width="172" height="82" rx="8" stroke-width="1.25"/>
<text class="mono fig-faint" x="38" y="208" font-size="10.5" letter-spacing="1">MAY 2025</text>
<text class="fig-ink" x="38" y="229" font-weight="600">MCP server</text>
<text class="fig-soft" x="38" y="249" font-size="11.5">built in three weeks</text>
<rect class="fig-box" x="204" y="150" width="172" height="118" rx="8" stroke-width="1.25"/>
<text class="mono fig-faint" x="218" y="172" font-size="10.5" letter-spacing="1">2025 TO 2026</text>
<text class="fig-ink" x="218" y="193" font-weight="600">ChatGPT and Claude</text>
<text class="fig-soft" x="218" y="213" font-size="11.5">three rejections in</text>
<text class="fig-soft" x="218" y="229" font-size="11.5">ChatGPT, then live</text>
<rect class="fig-box" x="384" y="114" width="172" height="154" rx="8" stroke-width="1.25"/>
<text class="mono fig-faint" x="398" y="136" font-size="10.5" letter-spacing="1">SEPTEMBER 2026</text>
<text class="fig-ink" x="398" y="157" font-weight="600">WebMCP</text>
<text class="fig-soft" x="398" y="177" font-size="11.5">the page hands the</text>
<text class="fig-soft" x="398" y="193" font-size="11.5">agent its tools</text>
<rect class="fig-accent-box" x="564" y="78" width="172" height="190" rx="8" stroke-width="2"/>
<text class="mono fig-faint" x="578" y="100" font-size="10.5" letter-spacing="1">OCTOBER 2026</text>
<text class="fig-ink" x="578" y="121" font-weight="600">Personal Agent</text>
<text class="fig-ink" x="578" y="138" font-weight="600">Protocol</text>
<text class="fig-soft" x="578" y="159" font-size="11.5">first version</text>
<text class="fig-soft" x="578" y="175" font-size="11.5">in one day</text>
</svg>
</div>
<figcaption>The first build took three weeks. The fourth time, a first version took one day, because we did not start from zero.</figcaption>
</figure>

Three weeks the first time, one day the fourth. Better coding agents are
part of that, but only part. The MCP server and the Miles&Smiles sign-in
were already there, and the protocol went on top of them. Every early step
makes the next one cheaper. That is the real gain of starting early.

## Building is easy now. Knowing what to build is not.

For the protocol, AI wrote the code. One agent wrote it, a second reviewed
it that same night, and the next day we tested it with another. The
decisions stayed with us: which sign-in to allow, which agents to list, and
which step needs a person's yes.

Three things were hard in this work, and none of them was code:

- **Seeing it early.** Looking at something nobody uses yet and asking what
  it could become.
- **Choosing where to invest.** When anything can be built in a week, the
  list of things to build never ends.
- **Getting a yes.** In a large company a new idea is hard to explain, and a
  working one is easy to show. Because building got cheap, you can build
  first and show after.

## How we choose

We look at three things: benefit, aesthetics and difference.

**Benefit.** There has been a lot of foam in AI this year. The foam is carried
away. What benefits people stays. So at every step we ask the same question:
can a traveler now do something she couldn't do before? If the answer is
yes, that work stays.

**Aesthetics.** To me that means doing the work well, with good manners. We
all know how to be a guest. Public places are open to everyone. At someone's
door, you knock and say who you are. Once inside, you ask before you take
anything. An agent that visits us meets the same rules.

<figure>
<div class="figure-frame">
<svg class="fig" viewBox="0 0 760 258" role="img" aria-labelledby="yca-manners-title yca-manners-desc" font-size="13">
<title id="yca-manners-title">Old manners for new guests</title>
<desc id="yca-manners-desc">Three rules of being a guest, each with what it means for an agent at Turkish Airlines. Public places are open to all: search, prices and flight status need no sign-in. At the door, you knock: the agent shows a signed identity and the member signs in on the airline's page, so the agent never sees the password. Inside, you ask first: the agent stops and shows the terms, and there is no charge without the traveler's yes.</desc>
<text class="fig-title" x="24" y="34" font-size="15">Old manners for new guests</text>
<rect class="fig-box" x="24" y="56" width="229" height="178" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="42" y="86" font-size="14" font-weight="600">Public places are open</text>
<line class="fig-grid" x1="42" y1="102" x2="235" y2="102"/>
<text class="fig-soft" x="42" y="128" font-size="12.5">Search, prices and flight</text>
<text class="fig-soft" x="42" y="146" font-size="12.5">status are for everyone.</text>
<text class="fig-ink" x="42" y="212" font-size="12.5" font-weight="600">No sign-in needed</text>
<rect class="fig-box" x="265" y="56" width="229" height="178" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="283" y="86" font-size="14" font-weight="600">At the door, you knock</text>
<line class="fig-grid" x1="283" y1="102" x2="476" y2="102"/>
<text class="fig-soft" x="283" y="128" font-size="12.5">The agent shows a signed</text>
<text class="fig-soft" x="283" y="146" font-size="12.5">identity. The member signs</text>
<text class="fig-soft" x="283" y="164" font-size="12.5">in on our page.</text>
<text class="fig-ink" x="283" y="212" font-size="12.5" font-weight="600">It never sees the password</text>
<rect class="fig-accent-box" x="506" y="56" width="229" height="178" rx="8" stroke-width="2"/>
<text class="fig-ink" x="524" y="86" font-size="14" font-weight="600">Inside, you ask first</text>
<line class="fig-grid" x1="524" y1="102" x2="717" y2="102"/>
<text class="fig-soft" x="524" y="128" font-size="12.5">For anything paid, the agent</text>
<text class="fig-soft" x="524" y="146" font-size="12.5">stops, shows the terms and</text>
<text class="fig-soft" x="524" y="164" font-size="12.5">waits for the traveler.</text>
<text class="fig-ink" x="524" y="212" font-size="12.5" font-weight="600">No charge without a yes</text>
</svg>
</div>
<figcaption>The Personal Agent Protocol writes these manners down as discovery, identity, sign-in and approval.</figcaption>
</figure>

**Difference.** Everyone works in their own way. In September,
[Amazon blocked Meta's agent, Muse](https://www.geekwire.com/2026/amazon-blocks-metas-muse-ai-assistant-in-new-standoff-over-agentic-shopping/),
from shopping on its site. One of its objections was that the agent didn't
say who it was. That is one way to answer. Ours is hospitality. We call a
passenger a guest, and an agent that comes on behalf of a guest is welcome
too, as long as it keeps the house rules. Another company will apply the
same protocol differently, and that is how it should be.

## What comes next

So far, the traveler's agent uses our services. The protocol has one more
path: her agent talking to ours. We made
[TKAssistant](/projects/tkassistant/) to talk with travelers, and the same
assistant can answer their agents. We have built this and not switched it on
yet.

The manners stay the same there. General questions need no sign-in. Her
agent can ask for a person when it needs one. Every message says whether a
human or an AI wrote it, and a sentence in the conversation never counts as
approval. An agent on both sides, and the decision still with a person.

## Three questions before you build

1. **Who benefits?** Name the person, and what they can do tomorrow that
   they cannot do today.
2. **Is it done well?** If it were your account, your money and your data,
   would you be at ease?
3. **Is it yours?** Would another team have built it the same way?

Start with the first one. When we built that MCP server, we didn't know how
it would be used, but we knew who it was for: the traveler who asks her own
assistant. Know who it is for. The rest you learn on the way.

Somewhere, right now, someone is writing the next draft, maybe in your
field, and nobody knows yet where it will lead. Knowing what to build is
hard. But with every hardship comes ease: today, building is easy. Start
with what is easy.
