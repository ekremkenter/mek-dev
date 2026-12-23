---
title: "Who Sent This Agent? The Personal Agent Protocol on the Turkish Airlines MCP Server"
description: Personal agents are about to act for people at companies. What the new Personal Agent Protocol asks of a company, what we built on the Turkish Airlines MCP server, and the decisions that mattered.
date: 2026-10-14
updated: 2026-12-23
kind: essay
toc: true
image: /og/personal-agent-protocol-turkish-airlines.png
imageAlt: "The Turkish Airlines MCP server checks three questions about an incoming personal agent: which agent is this, who sent it, and what it may do."
---

*Researched and drafted with Claude; views are my own.*

**Updated on 23 December 2026.** I first wrote this in October, days after
the first draft of the protocol came out. The protocol has since reached 1.0
and our server has moved with it, so I've rewritten the parts that changed.
Where the first version taught us something, I've kept it and said so.

Today, when ChatGPT or Claude talks to the Turkish Airlines MCP server, it
arrives as an ordinary client. A passenger connects the app, signs in to
Miles&Smiles if they want their bookings, and the assistant calls tools on
their behalf. That works because the person is right there, in the
conversation, every time.

Personal agents change the shape of that. An assistant that knows you,
remembers your trips and acts for you while you're doing something else
needs to answer three questions a normal client never has to: **which agent
is this, who sent it, and what is it allowed to do?** Without good answers,
a company has two bad options: refuse agents, or trust a name the agent
reports about itself.

On 6 October, Sierra and Meta announced the
[Personal Agent Protocol](https://sierra.ai/blog/introducing-personal-agent-protocol),
known as Poppy, and a first draft followed that week. Version 1.0 of the
[specification](https://personalagentprotocol.org/docs/1.0/spec) came out in
mid-November. Around a hundred
[design partners](https://personalagentprotocol.org/docs/introduction) are
listed by now. They include OpenAI and Meta on the agent side; Visa,
Mastercard, Stripe, Shopify and Okta among the technology providers; and,
among the companies, PayPal, Delta, United and Turkish Airlines.

On 13 October we built most of the first draft into the Turkish Airlines MCP
server, in a test environment. Today the server speaks 1.0, to the agents we
have listed.

## What the protocol asks of a company

Four ideas carry most of the weight, and discovery ties them together: a
company publishes what it supports at `/.well-known/poppy.json`, and an
agent reads that before anything else.

**The agent proves who it is with keys.** An agent's identity is a URL that
publishes its name, logo and public keys, and a company decides which agents
it accepts by that URL, not by a name in a header. Every request then
carries a `Poppy-Session` header: a small token, signed for that one
request, that says which agent is calling, for which of its users and in
which session. There is nothing to set up first. The first request with a
new session ID starts the session.

This closed the gap that mattered most for an MCP server. In the first draft, an
agent called an MCP server with a plain Bearer token, and anyone holding a
copy could use it. Now our server refuses an agent's token unless the signed
header comes with it, so a token copied out of a log is useless without the
agent's key.

**The person signs in on the company's page.** With Direct Sign-In, the
agent opens the company's own sign-in page and the person approves access
there, as with any OAuth app. With Device Sign-In, for agents without a
browser, the agent shows a short code and the person enters it on the
company's page from any device. Either way, the agent never sees a password.

**Access comes as scoped, revocable tokens.** Account access is plain OAuth:
a short-lived access token for what the person granted, and a refresh token
that keeps the connection until it expires or someone revokes it. The
session is separate. An agent can search flights without anyone signing in,
and signing out ends its access to the account, not the session.

**Anything with consequences needs an approval.** In the
[Operations extension](https://personalagentprotocol.org/docs/1.0/extensions/operations),
an agent asks for something (a change, a cancellation, a purchase) and the
company refuses, with the exact terms and usually a plain-language summary.
The agent gets an approval for those terms and sends the same request again,
this time carrying it. The company acts only on terms that were approved,
and performs each operation at most once.

<figure>
<div class="figure-frame">
<svg class="fig" viewBox="0 0 760 566" role="img" aria-labelledby="pap-flow-title pap-flow-desc" font-size="13">
<title id="pap-flow-title">A personal agent at a company, step by step</title>
<desc id="pap-flow-desc">Three lanes: the member, the personal agent and the company. The agent reads the company's poppy.json, then sends its first request with a signed session header, and the company answers or says that sign-in is needed. The agent sends the member to sign in on the company's page; the member types the password and approves access, and the company gives the agent an access token. Every MCP call then carries the signed header together with the access token. When a call has consequences, the company refuses it with the exact terms, the agent shows them to the member, the member approves, and the agent sends the same call again with the approval. The company returns a result describing every change made.</desc>
<defs><marker id="pap-flow-key" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fig-accent-fill"/></marker><marker id="pap-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fig-muted-fill"/></marker></defs>
<text class="fig-title" x="24" y="34" font-size="15">A personal agent at a company, step by step</text>
<rect class="fig-box" x="15" y="54" width="160" height="36" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="95" y="77" text-anchor="middle" font-weight="600">Member</text>
<path class="fig-grid" d="M95 90V504" stroke-dasharray="3 4"/>
<rect class="fig-box" x="260" y="54" width="160" height="36" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="340" y="77" text-anchor="middle" font-weight="600">Personal agent</text>
<path class="fig-grid" d="M340 90V504" stroke-dasharray="3 4"/>
<rect class="fig-box" x="570" y="54" width="160" height="36" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="650" y="77" text-anchor="middle" font-weight="600">Company (MCP server)</text>
<path class="fig-grid" d="M650 90V504" stroke-dasharray="3 4"/>
<path class="fig-line" d="M344 134H646" stroke-width="1.25" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="495" y="127" font-size="12" text-anchor="middle">Read /.well-known/poppy.json</text>
<path class="fig-accent-line" d="M344 166H646" stroke-width="2" marker-end="url(#pap-flow-key)"/>
<text class="fig-ink" x="495" y="159" font-size="12" text-anchor="middle" font-weight="600">First request, with a signed header</text>
<path class="fig-line" d="M646 198H344" stroke-width="1.25" stroke-dasharray="5 4" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="495" y="191" font-size="12" text-anchor="middle">Answer, or “sign-in needed”</text>
<path class="fig-line" d="M336 230H99" stroke-width="1.25" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="217" y="223" font-size="12" text-anchor="middle">Sign in on the company’s page</text>
<path class="fig-line" d="M99 262H646" stroke-width="1.25" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="109" y="255" font-size="12">Types the password, approves access</text>
<path class="fig-line" d="M646 294H344" stroke-width="1.25" stroke-dasharray="5 4" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="495" y="287" font-size="12" text-anchor="middle">Access token</text>
<path class="fig-accent-line" d="M344 326H646" stroke-width="2" marker-end="url(#pap-flow-key)"/>
<text class="fig-ink" x="495" y="319" font-size="12" text-anchor="middle" font-weight="600">MCP calls: signed header + access token</text>
<path class="fig-line" d="M646 358H344" stroke-width="1.25" stroke-dasharray="5 4" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="495" y="351" font-size="12" text-anchor="middle">Refused, with the exact terms</text>
<path class="fig-line" d="M336 390H99" stroke-width="1.25" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="217" y="383" font-size="12" text-anchor="middle">Shows the terms</text>
<path class="fig-line" d="M99 422H336" stroke-width="1.25" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="217" y="415" font-size="12" text-anchor="middle">Approves</text>
<path class="fig-accent-line" d="M344 454H646" stroke-width="2" marker-end="url(#pap-flow-key)"/>
<text class="fig-ink" x="495" y="447" font-size="12" text-anchor="middle" font-weight="600">Same call again, with the approval</text>
<path class="fig-line" d="M646 486H344" stroke-width="1.25" stroke-dasharray="5 4" marker-end="url(#pap-flow-arrow)"/>
<text class="fig-soft" x="495" y="479" font-size="12" text-anchor="middle">Result: every change made</text>
<path class="fig-accent-line" d="M24 536H56" stroke-width="2"/><text class="fig-soft" x="64" y="540" font-size="12">Signed for that one request</text>
<path class="fig-line" d="M300 536H332" stroke-width="1.25"/><text class="fig-soft" x="340" y="540" font-size="12">Request</text>
<path class="fig-line" d="M420 536H452" stroke-width="1.25" stroke-dasharray="5 4"/><text class="fig-soft" x="460" y="540" font-size="12">Response</text>
</svg>
</div>
<figcaption>The member signs in on the company’s page once. After that the agent works on its own until something has consequences, and then the member decides. Every request to the MCP server is signed by the agent, so an access token is no use on its own.</figcaption>
</figure>

## What we built

On the MCP server behind Turkish Airlines' apps in ChatGPT and Claude
(flight search, flight status, booking lookup, baggage cases, paid upgrades
and Miles&Smiles sign-in), we added:

- **Discovery** at `/.well-known/poppy.json`, on the MCP server and on
  turkishairlines.com.
- **Signed sessions**, checked on every request, with each signed header
  accepted once.
- **Direct Sign-In and Device Sign-In.**
- **Operations**, for the one action that needs an approval.
- **A "Connected apps" page** where a member sees every app and agent
  connected to their account and can disconnect any of them.
- **A [developer guide](https://mcp.turkishtechlab.com/personal-agents)**
  whose endpoints, limits and durations come from the live configuration, so
  they can't drift from what the server does.

The first version took a day with Claude Code. An adversarial review and its
fixes followed the same night, before anyone outside the team used it. The
speed says less about us than about the spec: it is mostly well-understood
standards (OAuth, signed JWTs) put together carefully, and an MCP server
that already does OAuth is most of the way there. What came after was
following a moving draft. Between October and 1.0, both sessions and
operations were redesigned.

## Five decisions that mattered

### Telling an agent apart from an ordinary client

The first problem was the least expected. ChatGPT's client metadata already
names key-based authentication as its preferred method, so "supports keys"
doesn't mean "is a personal agent". We treat a client as a personal agent
only when its metadata doesn't also offer the ordinary public-client method,
and only if it is on our list. A personal agent we don't list is refused;
everything else keeps working as an ordinary client.

With 1.0 this is easier once the agent is talking to us, because only a
personal agent sends the signed session header. At sign-in we still have to
infer it.

### No Mediated Sign-In

The first draft had a third sign-in method,
[Mediated Sign-In](https://personalagentprotocol.org/docs/1.0/extensions/mediated-sign-in),
in which the agent collects the person's username and password and sends
them to the company. We left it out on purpose. Miles&Smiles accounts hold
miles that members spend like money, and an agent holding those credentials
would also skip the bot check and the consent screen that protect them.
Nothing an agent does should require it to know a member's password. The
protocol has since moved the same way: Mediated Sign-In is now an optional
extension, planned for removal on 17 March 2027.

That choice moves the risk rather than removing it. Anyone can start a
sign-in and send the link or the code to someone else with a convincing
story, and the page they land on is genuine. So the approval page has to do
real work. It names the agent by its web address, not by the name it gives
itself, and tells the member to continue only if they asked that agent to do
this just now. It says when the request was made, and that Turkish Airlines
never sends codes or links to approve. And approving a personal agent always
needs the password typed in the last five minutes, even in a browser that's
already signed in.

### An approval is for exact terms

Only one action is an operation so far: the paid upgrade checkout. Once
approved, it registers the upgrade with Turkish Airlines and prepares the
checkout; nothing is charged until the member pays on turkishairlines.com.
Before anything is registered, the server checks that the price, the flights
and the passengers are still what the member approved. If any of them
changed, nothing happens and the agent gets the new terms to show: the
approval was for the old ones.

In October this was a proposal waiting on our side for a separate
confirmation. Now it's the same request sent twice, the second time with the
approval. Sending that approval again returns the first answer, so a retry
can't register the upgrade twice.

Version 1.0 also lets an agent approve by itself, on an instruction the
person gave it earlier, and lets each company decide whether to accept that.
We decline it for every operation. An agent that was told "upgrade me if
it's cheap" still has to come back to the member with the price.

That means the member approves twice: once in their agent, for the exact
upgrade and price, and again when they pay on our site. It sounds redundant,
but the two approvals do different jobs. The first stops an agent from
committing the member to something they didn't see; the second is where the
money actually moves. Until the protocol has payments, which it lists as an
open topic, I'd rather keep that second step on our page.

<figure>
<div class="figure-frame">
<svg class="fig" viewBox="0 0 772 312" role="img" aria-labelledby="pap-approve-title pap-approve-desc" font-size="13">
<title id="pap-approve-title">Two approvals, two different jobs</title>
<desc id="pap-approve-desc">The server answers an upgrade request with its exact terms: the flights, passengers and price. Approval 1: the member approves those terms in their own agent. The server re-checks every term before anything happens; if any changed, nothing is registered and the agent gets new terms to show. If they are the same, the upgrade is registered and a checkout prepared, with nothing charged. Approval 2: the member pays on turkishairlines.com, where the money moves.</desc>
<defs><marker id="pap-approve-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fig-muted-fill"/></marker></defs>
<text class="fig-title" x="16" y="34" font-size="15">Two approvals, two different jobs</text>
<rect class="fig-box" x="16" y="70" width="124" height="84" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="78" y="100" text-anchor="middle" font-weight="600">Exact terms</text>
<text class="fig-soft" x="78" y="120" font-size="11.5" text-anchor="middle">the upgrade, flights,</text>
<text class="fig-soft" x="78" y="136" font-size="11.5" text-anchor="middle">passengers and price</text>
<path class="fig-line" d="M143 112H167" stroke-width="1.25" marker-end="url(#pap-approve-arrow)"/>
<rect class="fig-accent-box" x="170" y="70" width="124" height="84" rx="8" stroke-width="2"/>
<text class="fig-ink" x="232" y="100" text-anchor="middle" font-weight="600">Approval 1</text>
<text class="fig-soft" x="232" y="120" font-size="11.5" text-anchor="middle">the member, in</text>
<text class="fig-soft" x="232" y="136" font-size="11.5" text-anchor="middle">their own agent</text>
<path class="fig-line" d="M297 112H321" stroke-width="1.25" marker-end="url(#pap-approve-arrow)"/>
<rect class="fig-box" x="324" y="70" width="124" height="84" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="386" y="100" text-anchor="middle" font-weight="600">Server re-checks</text>
<text class="fig-soft" x="386" y="120" font-size="11.5" text-anchor="middle">every term before</text>
<text class="fig-soft" x="386" y="136" font-size="11.5" text-anchor="middle">anything happens</text>
<path class="fig-line" d="M451 112H475" stroke-width="1.25" marker-end="url(#pap-approve-arrow)"/>
<rect class="fig-box" x="478" y="70" width="124" height="84" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="540" y="100" text-anchor="middle" font-weight="600">Registered</text>
<text class="fig-soft" x="540" y="120" font-size="11.5" text-anchor="middle">same terms: checkout</text>
<text class="fig-soft" x="540" y="136" font-size="11.5" text-anchor="middle">prepared, no charge</text>
<path class="fig-line" d="M605 112H629" stroke-width="1.25" marker-end="url(#pap-approve-arrow)"/>
<rect class="fig-accent-box" x="632" y="70" width="124" height="84" rx="8" stroke-width="2"/>
<text class="fig-ink" x="694" y="100" text-anchor="middle" font-weight="600">Approval 2</text>
<text class="fig-soft" x="694" y="120" font-size="11.5" text-anchor="middle">the member pays on</text>
<text class="fig-soft" x="694" y="136" font-size="11.5" text-anchor="middle">turkishairlines.com</text>
<text class="fig-ink" x="232" y="178" font-size="12" text-anchor="middle">commits to exact terms</text>
<text class="fig-ink" x="694" y="178" font-size="12" text-anchor="middle">where the money moves</text>
<path class="fig-line" d="M386 157V207" stroke-width="1.25" marker-end="url(#pap-approve-arrow)"/>
<text class="fig-soft" x="394" y="184" font-size="11.5">any term changed</text>
<rect class="fig-tint" x="324" y="210" width="124" height="64" rx="8" stroke-width="1.25"/>
<text class="fig-ink" x="386" y="236" text-anchor="middle" font-weight="600">New terms</text>
<text class="fig-soft" x="386" y="255" font-size="11.5" text-anchor="middle">nothing registered</text>
</svg>
</div>
<figcaption>The first approval commits the member to exact terms, and the server checks them again before registering anything. The second, on turkishairlines.com, is where the money moves.</figcaption>
</figure>

### An outcome has to be true

The spec is strict about outcomes: a company may not report that something
failed while it doesn't know whether it happened, and the result has to
describe every change it made. The review found that our first version
could break the second rule in an unglamorous way. If the server restarted,
or a database write failed, after Turkish Airlines had registered the
upgrade but before we recorded it, the operation would later read "nothing
was prepared".

Now the write is retried, and a restart gives running actions time to
finish. Our first fix still reported the operation as failed when an outcome
couldn't be recorded, on the argument that no checkout link had reached the
member. That argued around the rule rather than following it. Today, when we
can't tell whether Turkish Airlines registered the upgrade, the operation
stays in progress, and the agent is told to check back later without asking
the member again. It reports failed only when we know nothing was
registered.

### A place to revoke, on day one

If agents can connect to a member's account, members need one place to see
them and cut them off. "Connected apps" was built with the protocol, not
after it. Revocation that only exists in an API isn't revocation a person
can use. It also has to be complete: every sign-in creates a new grant, so
an agent that signed in twice holds two, and the page lists it once and
disconnects all of it.

## Testing was the gap

In October there was no official test agent, and a server can pass its own
tests and still disagree with every agent it meets. The community moved
first:

- [PAP Checker](https://papchecker.com) checks a domain's public discovery
  documents.
- [pi-poppy](https://github.com/richardanaya/pi-poppy) is an agent-side
  implementation of the first draft, with its own conformance tests.
- [datalayer/personal-agent-protocol](https://github.com/datalayer/personal-agent-protocol)
  is an SDK for Python and TypeScript.

We ran pi-poppy against our test environment, and it found a real
disagreement within minutes. When an agent signs a token request, the
signature has to name who it's meant for, and the first draft didn't say
what that name should be. pi-poppy named whichever endpoint it was calling,
while we accepted only the token endpoint or our own issuer URL, so Device
Sign-In and sign-out failed.
Neither side was wrong. The next draft settled it: the name is the company's
issuer, and anything else is rejected.

Now there is an official
[implementation kit](https://personalagentprotocol.org/kit/company) for
companies. Its validator acts as a test agent against your server, and every
check quotes the requirement it tests. If you're starting today, start
there.

The protocol still makes testing hard on purpose. A company has to fetch an
agent's identity over public HTTPS, so an agent on localhost won't do, and a
company that lists the agents it accepts, as it should, shuts out a
throwaway test agent too. So we built an inspector, something like MCP
Inspector for the company side: a hosted test agent with one fixed identity
a company can list. It shows every request and answer, with signed tokens
decoded and credentials hidden. Because it holds a listed identity and signs
in a real member, it stays private to the team. The
[discovery check](https://poppy-inspector.app.turkishtechlab.com/), which
needs no identity, is public.

## What's still open

On our side:

- **Which agents to allow, and on what terms.** The protocol deliberately
  leaves this to each company. We list them one at a time.
- **Telling members when an agent connects.** They can see it on the
  "Connected apps" page, but we don't send them a message yet.

And in the spec:

1. **Proof that the person approved.** An approval names exact terms, but
   the company still takes the agent's word that the person saw them. Signed
   approvals are first on the protocol's roadmap.
2. **Payments.** Until an approval can carry one, the member pays on our
   site.
3. **An explicit marker for personal agents** in client metadata, so a
   company doesn't have to infer one from authentication methods. I asked
   for this in October, and I'd still like it.

## Why it matters

The question for companies is shifting from "can an agent use our site?" to
"who sent this agent, and what did the person actually agree to?". The
protocol's answers are the right ones: identity by keys, sign-in on the
company's own page, and an approval of exact terms before anything with
consequences. We add one rule of our own: that approval comes from the
person. It's the same rule I've argued for
[on websites with WebMCP](/blog/tools-not-pages-webmcp/) and
[in chat apps](/blog/one-backend-every-ai-agent/): agents can find, compare
and prepare, and the consequential step stays with the person.

When an agent talks to another agent instead of calling a tool, the same
questions come back in a new form. I wrote about that in
[Nobody Is Typing](/blog/nobody-is-typing/).
