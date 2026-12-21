---
title: 'The rename is not the revision: what the NIST SI RMF 2.0 draft changes for AI delivery'
description: NIST kept the four Core functions and all 72 subcategory identifiers, then rewrote most of the wording beneath them. The SI RMF 2.0 draft moves AI governance from static documentation to authorization gates, override telemetry, supplier failover, and runtime controls for agents - and leaves agentic architecture largely to future guidance.
date: 2026-12-21
draft: false
cover: /images/uploads/what-the-nist-si-rmf-2.0-draft-changes-for-ai-delivery.png
coverAlt: Dark isometric 3D illustration of a rigid framework grid passing through a glowing cyan authorization gate into a runtime control plane with an agent identity tag, human override console, amber telemetry traces, and a protected kill switch, with dark space at left for the headline.
tags:
  - field-notes
  - ai-compliance
  - nist-ai-rmf
  - ai-governance
  - agentic-ai
  - privacy-engineering
---

The National Institute of Standards and Technology's initial public draft of the Super Intelligence Risk Management Framework 2.0 is easy to misread. Published on December 9, 2026 as NIST SP 2400-101 ipd, the 44-page document keeps the four Core functions and all 72 subcategory identifiers from AI RMF 1.0. The acronym changes from AI to SI, and the table of contents looks familiar.[^1]

That familiarity is the trap. Beneath the stable identifiers, the operational expectations have moved. i10x's line-by-line comparison found that 43 of the 72 subcategories retain less than half of their 2023 wording, and only three remain close to unchanged. All but one subcategory now open with a short action title. The word "documented" falls from 38 occurrences to 7, replaced by active tracking, communicating, and authorizing.[^3]

Read as an engineering document, the draft makes a specific demand: risk management is no longer a file you produce. It is a set of release gates, telemetry, inventories, and runtime controls you operate. This is an engineering reading of a consultation draft, not legal advice. The practical question is not whether NIST renamed AI, but which existing controls still produce the evidence the draft expects.

## What changed beneath the stable identifiers

NIST issued the draft in response to the July 2025 White House AI Action Plan and feedback gathered since AI RMF 1.0 was released on January 26, 2023. The rename follows Executive Order 14434, "Inaugurating the Era of Super Intelligence," issued September 29, 2026, which instructed executive agencies to replace "artificial intelligence" with "super intelligence" in official correspondence, public communications, websites, reports, policy documents, and other non-statutory documents.[^2][^7]

The scope of covered technology did not move with the label. The draft adapts the statutory definition of an "SI system" from the National AI Initiative Act of 2020, covering machine-based systems that make predictions, recommendations, or decisions influencing real or virtual environments. That replaces version 1.0's OECD- and ISO/IEC-derived wording; the Cloud Security Alliance reads the change as substantively similar, leaving the set of systems in scope effectively unchanged.[^4][^5]

Structurally, the draft preserves the skeleton of the 48-page 2023 framework: four Core functions and identical numbering across 72 subcategories, split into 19 Govern, 18 Map, 22 Measure, and 13 Manage. Existing profiles and crosswalks remain anchored to those identifiers. The companion AI RMF Playbook, however, will not be updated until after the framework is finalized. Public comments run through February 8, 2027, with a review including formal community input planned no later than 2028.[^1][^6]

That gap matters. Organizations can keep their AI RMF 1.0 mappings and ISO/IEC 42001 crosswalks as valid operational evidence, but the Playbook's current actions no longer reliably describe the rewritten subcategories. Treat the 2.0 draft as a tracked external governance change, not as a reason to discard the 1.0 baseline.

## Adoption gets a friendlier frame; accountability gets sharper

Version 1.0 framed risk management as a rights-preserving balance against societal harm. Version 2.0 says it has been updated to "accelerate enterprise adoption," maximize SI value, and drive sustained innovation while avoiding rigid compliance and regulatory fragmentation. It also cautions that trying to eliminate risk entirely can be counterproductive.[^4]

That framing reaches the culture clauses. Under GOVERN 3 and 3.1, the 1.0 priority on workforce diversity, equity, inclusion, and accessibility - expressed as "a diverse team" - is replaced by cross-functional expertise, accessibility requirements, broad SI actor input, technical skills, and an end-to-end lifecycle perspective. Under GOVERN 4.1, the cultural benchmark moves from a "critical thinking and safety-first mindset" to a "critical thinking and a risk-aware mindset."[^5]

The wording is softer in places. Executive accountability moves the other way. The Govern section says senior leadership oversee overarching governance policies, Appendix A lists senior leadership and the Board of Directors among the actors performing governance and oversight tasks, and GOVERN 2.3 assigns executive leadership oversight and accountability for high-level SI risk decisions.[^1][^4]

The implication is not that safety, inclusion, or non-AI baselines stop mattering. It is that the framework no longer forces those choices. Teams that want to keep them have to state that intent internally and back it with evidence, especially where ISO/IEC 42001, sector regulation, or their own risk appetite still expects it.

## Five lifecycle stages, with TEVV wrapped around all of them

The draft condenses the six-stage lifecycle from version 1.0 into five: Plan and Design, Collect and Process Data, Build or Use, Deploy, and Operate and Monitor. Test, Evaluation, Verification, and Validation is removed as a discrete stage and repositioned as a continuous ring around all five. At the center, "People & Planet" is replaced by "impacts" as the primary driver of risk management activity.[^1]

NIST maps Core functions to lifecycle stages as non-mandatory guidance: Plan and Design aligns with MAP; Collect and Process Data with MAP and MEASURE; Build or Use with MEASURE and MANAGE; Deploy with MANAGE; and Operate and Monitor with MANAGE and MAP. GOVERN spans all five.[^9]

Appendix A separates responsibilities across development, deployment, operation and monitoring, third-party, and TEVV actors, noting that verification and validation actors should ideally be distinct from test and evaluation actors. GOVERN 3.2 adds a requirement to define explicit roles for "human-SI configurations."[^1]

The operating consequence is straightforward: deployment is no longer the point where testing ends. TEVV surrounds the lifecycle, which means evaluation evidence has to be tied to a running system version and deployment context, not filed once before launch.

## Fairness, accuracy, and privacy become separate test files

The draft expands the trustworthiness characteristics from seven to eight by splitting version 1.0's "Fair - with Harmful Bias Managed" pillar in two. Fair, under Section 3.7, now concerns consistent outputs that are "neutral and uninfluenced by favoritism or unlawful discrimination," with the Americans with Disabilities Act and the Equal Credit Opportunity Act as statutory anchors. The new eighth characteristic, Accurate with Systematic Error Managed under Section 3.8, moves statistical bias into a strict systematic-error definition under ISO 3534-1, dropping systemic and human-cognitive bias as explicit named categories.[^1][^5]

Privacy moves from principle to operational prescription. Section 3.6 references the NIST Privacy Framework and enumerates concrete practices: anonymizing direct and indirect identifiers, minimizing data collection, obtaining consent, honoring deletion and correction requests, offering opt-out or redress for automated decision-making, and limiting data retention.[^1][^6]

Those three changes should not be collapsed into one evaluation dashboard. Unlawful discrimination, statistical systematic error, and privacy compliance are different tests with different evidence, different owners, and different legal consequences. A single "bias" score hides exactly the distinction the draft creates.

## Twelve subcategory changes with immediate delivery impact

Most subcategory identifiers survived. The operational meaning beneath many of them did not. The table below condenses the shifts that carry immediate weight for engineering and audit teams.[^3][^4][^5][^9]

| Subcategory    | AI RMF 1.0 baseline                                                        | SI RMF 2.0 draft change                                                                                | Delivery and audit consequence                                                               |
| -------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| GOVERN 3 / 3.1 | Prioritizes workforce diversity, equity, inclusion, and accessibility      | Requires cross-functional expertise, accessibility requirements, broad SI actor input, and lifecycle view | Staffing evidence shifts from team composition to functional competence and lifecycle coverage |
| GOVERN 4.1     | Fosters a "critical thinking and safety-first mindset"                     | Fosters a "critical thinking and risk-aware mindset"                                                   | Drops the safety-first mandate; risk culture must be aligned with stated risk tolerance       |
| GOVERN 6.2     | Contingency processes for failures or incidents in third-party data or AI systems deemed high-risk | Ties contingency plans for critical third parties to failures or security incidents originating from third-party data or SI systems, as required | Incident-response and failover readiness for critical vendor breaches or outages becomes an explicit expectation |
| MAP 4.1        | General mapping of third-party components and risks                        | Names models, data, benchmarks, tools, third-party dependencies, and IP risks                          | Expands inventories beyond base models to benchmarks, agent tools, and MCP servers            |
| MAP 5.1        | General characterization of likelihood and magnitude                       | Points to a risk assessment matrix and NIST SP 800-30                                                 | Standardizes integration of SI risks into enterprise cybersecurity risk registers             |
| MEASURE 2.11   | Evaluates and documents "fairness and bias"                                | Broadens to "Measuring fairness and accuracy," including systematic error and legal adherence          | Demands separate evaluation tracks for ISO 3534-1 error and ADA/ECOA discrimination compliance |
| MEASURE 2.12   | Assesses "environmental impact and sustainability"                         | Evaluates internal "resource use and efficiency" such as energy and compute for cost-benefit analysis  | Converts external sustainability reporting into internal operating-cost and compute telemetry |
| MEASURE 3.3    | Feedback and appeal processes for "end users and impacted communities"     | Covers "external individuals and organizations" and adds: "Override of SI system outputs is tracked and measured" | Makes human-in-the-loop overrides an auditable production metric                     |
| MANAGE 1.1     | Determines whether development or deployment "should proceed"              | Reframed as "Authorizing the system," with explicit authorization or reauthorization decisions         | Establishes a formal Authorization-to-Operate gate before deployment or redeployment          |
| MANAGE 1.4     | Documents negative residual risks to downstream acquirers and end users     | Requires actively tracking and communicating residual risks to downstream acquirers and end users      | Creates bilateral disclosure expectations between model suppliers and enterprise deployers    |
| MANAGE 2.1     | Weighs resources alongside viable "non-AI alternative systems, approaches, or methods" | Removes non-AI alternatives; prioritizes resources strictly by risk magnitude or likelihood            | Eliminates the explicit framework prompt to evaluate deterministic or non-AI baselines       |
| MANAGE 2.4     | Mechanisms, with assigned responsibilities, to supersede, disengage, or deactivate systems inconsistent with intended use | Requires mechanisms to supersede, disengage, or deactivate systems that exceed risk tolerance or are inconsistent with intended use | Demands tested kill switches and fail-safe halts for systems exceeding risk tolerance         |

Three rows are release-blocking in practice. MANAGE 1.1 turns deployment into an explicit authorization decision. MEASURE 3.3 makes overrides a measured production outcome. MANAGE 2.4 requires a tested way to stop a system, not a paragraph promising one.

## The agentic gap is the draft's largest operational exposure

NIST's press release highlights a new focus on "evolving SI architectures, such as agentic and generative SI." The text is thinner than the announcement. Independent reviews find that "agentic" appears only twice in the 44-page draft. Section 3.3 notes briefly that agentic systems "may be designed with clear scope constraints, traceable logging, and comprehensive permission controls," and Appendix B says "additional guidelines may be needed" for generative and agentic systems. None of the 72 Core subcategories addresses agentic identity, delegated authority, tool invocation, or multi-agent failure modes.[^2][^3][^5]

Cross-references to NIST's security portfolio are uneven as well. Section 3.3 cites the Cybersecurity Framework 2.0, the NIST Risk Management Framework, NIST AI 100-2e2025, and NIST SP 800-218A. The draft omits NIST AI 600-1, NIST IR 8596, and the then-forthcoming SP 800-53 Control Overlays for Super Intelligence Systems, formerly COSAiS and now COSIS.[^5][^12] IR 8596 was issued as an initial preliminary draft in December 2025.[^11] COSIS already scopes dedicated control overlays for single-agent and multi-agent systems alongside generative and predictive workloads [^16]; as of October 2026 no final overlay content had been published.[^12] NIST then released initial public drafts of the first two volumes, IR 8605 and IR 8605A, on December 11, 2026, with comments due February 12, 2027.[^13] ISO/IEC 42001, by contrast, is cited three times and remains unchanged as a certifiable standard.[^1][^7]

The gap does not reduce exposure. SI RMF 2.0 is voluntary, but regulators, enterprise buyers, and insurers increasingly treat the NIST framework as a de facto standard of care. That pressure is reinforced by federal high-impact AI expectations under OMB memoranda M-25-21 and M-25-22 and state liability defenses such as Texas TRAIGA, which shields a defendant who discovers a violation through an internal review process conducted while substantially complying with the most recent NIST Generative AI Profile or another nationally or internationally recognized AI risk framework.[^4][^10][^14][^15]

An annual compliance review cannot keep pace with an agent that gains tools, credentials, and delegated authority between releases. The missing Core controls have to be supplied by engineering now.

## What to build now

The draft's operational requirements can be built while the text is still open for comment. Six control surfaces carry most of the weight.

### Turn authorization into a release gate

MANAGE 1.1's shift from "should proceed" to "Authorizing the system" is the clearest break from version 1.0. MAP 5.1 connects the decision to a risk assessment matrix. MANAGE 1.3 covers residual-risk acceptance, and GOVERN 1.7 ties decommissioning to the same risk-tolerance lifecycle.[^1]

Release pipelines should enforce an explicit go/no-go step before initial deployment and before any redeployment. The record should be dated and machine-verifiable, capturing the named approver, the likelihood-and-impact matrix score, validation evidence, approved operating conditions, and explicit reauthorization triggers such as model updates, vendor changes, or a shift in deployment context.[^3][^4][^9]

Accepted residual risks belong in the enterprise risk register with an assigned owner and an expiry date that forces re-review. Decommissioning should be a repeatable operational runbook that can take a system offline without breaching organizational risk tolerance. An authorization that never expires is an approval, not a control.

```text
change: model, data, prompt, tool, vendor, or context
                         |
                         v
       scope + risk score + validation evidence
                         |
                         v
          [ signed authorization record? ] -- no --> blocked
                         |
                        yes
                         v
  deploy -> runtime telemetry -> reauthorization event
```

### Instrument overrides with reason codes and watch both tails

MEASURE 3.3 turns human oversight into a measurement obligation: overrides of SI outputs must be tracked and measured. GOVERN 3.2 points the same way by asking organizations to define roles for human-SI configurations, and MANAGE 4.1 anchors the ongoing monitoring loop.[^1][^5]

Counting overrides is not enough. Each rejection or modification should record the system version, operator identity, timestamp, and a mandatory structured reason code. Monitoring should alert on both tails. Elevated override rates point to model degradation or poor operational fit; near-zero rates often point to rubber-stamping or reviewers without real authority. Periodic independent re-review of sampled non-overridden decisions catches errors the override log never sees.[^5][^8][^9]

An override log without reason codes is an incident count. With reason codes, it becomes a diagnostic.

### Split accuracy and fairness into separate suites

Sections 3.7 and 3.8 split what version 1.0 bundled as fairness and bias. Fair now concerns output consistency and unlawful discrimination, with the ADA and ECOA as statutory anchors. Accurate carries systematic statistical error under ISO 3534-1. MEASURE 2.11 ties both to legal and policy adherence.[^1][^4][^5]

Run separate test suites. The accuracy pipeline should distinguish random error from systematic error across production-representative and edge-case slices. The fairness pipeline should measure output consistency and disparate impact against protected classes under the relevant statutory standard. Keep an intake check for deterministic or non-AI baselines, and keep broader systemic and cognitive bias tests where ISO/IEC 42001 or sector regulation still expects them. MANAGE 2.1 drops the explicit prompt for non-AI alternatives, but that does not make them irrelevant.[^4][^5]

One "bias" metric recreates the ambiguity the draft removed. Separate pipelines preserve the distinction.

### Expand the registry to benchmarks, tools, and MCP servers

MAP 4.1 widens inventory scope from base models to data, benchmarks, tools, third-party dependencies, and intellectual property risk. GOVERN 1.6 registries should therefore catalog evaluation benchmarks, retrieval datasets, third-party APIs, agent tools, and Model Context Protocol servers alongside the model artifact.[^3][^5]

GOVERN 6.2 and MANAGE 1.4 turn supplier management into resilience evidence. Procurement and engineering teams should require contractual residual-risk disclosures from model suppliers and track attestation versions alongside model-change notifications. They should not rely on vendor benchmarks alone: run a local evaluation harness against organizational data before promoting third-party updates. For critical suppliers, rehearse failover with simulated outage drills, measure switchover time, and repair broken tool integrations before a live incident.[^4][^9]

Residual risk that stays in a supplier file never reaches the deployer who needs it. MANAGE 1.4 makes the disclosure path part of the control.

### Put runtime guardrails around agents before the Core catches up

The Core has no dedicated agentic subcategory, but production agents still need controls. Section 3.3's brief guidance, MAP 2.2's scope and human-in-the-loop boundary, MANAGE 2.4's deactivation duty, and parallel work in IR 8596 and COSIS point to four foundational runtime controls.[^4][^5][^11][^12]

1. **Give each agent a distinct non-human identity.** Bind credentials and tool permissions to a written MAP 2.2 scope, knowledge boundary, and least-privilege register so access is limited to intended tasks.
2. **Put deterministic policy gates at tool and network boundaries.** Inline checks should inspect commands, block unauthorized actions, and require named human approval before high-impact operations execute.
3. **Log actions, not just prompts.** Capture tamper-evident tool-call logs with identity context, plus auditable reasoning text where a decision matters. Prompt logs do not reconstruct agent behavior.
4. **Test the circuit breakers.** MEASURE 2.6 and MANAGE 2.4 should support revoking agent tokens and halting out-of-tolerance execution. Keep halting authority structurally independent from the system's business sponsor.[^8][^9]

The absence of Core requirements is a gap in guidance, not a gap in exposure.

### Make privacy and compute visible in the pipeline

Section 3.6 moves privacy from principle to pipeline behavior: anonymize direct and indirect identifiers, minimize collection, track consent, honor deletion and correction requests across training and production stores, limit retention, and provide opt-out or redress channels for automated decision-making.[^1][^6]

MEASURE 2.12 feeds MAP 3.2's cost-benefit analysis, alongside MAP 1.4's business-value tracking. Instrument energy, compute, and per-unit resource consumption by workload so cost-benefit analysis and risk allocation use the same telemetry. External sustainability reporting does not substitute for internal operating data.[^1][^5][^6]

Privacy controls that stop at ingestion fail once retrieval indexes, caches, and production stores keep copies. Compute controls that stop at the invoice cannot inform deployment risk.

## A pre-finalization roadmap

Public comments close on February 8, 2027, and the updated Playbook will not arrive until after final publication. That argues for a targeted transition sequence, not a governance rebuild.[^2][^6]

1. **Keep the crosswalks and log the draft as an external change.** Current AI RMF 1.0 and ISO/IEC 42001 mappings remain valid operational evidence. Record the 2.0 draft as a tracked governance change pending finalization.[^7]
2. **Run a semantic delta audit on five live systems.** Check MANAGE 1.1 authorization records, MEASURE 3.3 override logs, MAP 4.1 tool and MCP inventories, MANAGE 1.4 residual-risk communication, and GOVERN 6.2 critical-supplier contingency tests.[^9]
3. **Instrument override and agent telemetry now.** Deploy structured reason codes and action-level tool-call logging in production so continuous evidence accumulates ahead of final adoption.[^5]
4. **Find the unversioned NIST references.** Audit customer attestations, vendor agreements, and internal policies that cite "the NIST AI RMF" without a version. Rewritten fairness, accuracy, and residual-risk expectations will propagate on finalization.[^5]
5. **Brief the board and risk committee.** Align oversight with GOVERN 2.3 and decide explicitly which safeguards to retain despite softer draft wording, including non-AI intake checks and broader safety or bias criteria.[^4]
6. **Submit technical comments before February 8, 2027.** Send feedback to [SIframework@nist.gov](mailto:SIframework@nist.gov). Recommend anchoring agentic scope, permissioning, and action-logging controls in the Core or committing to a dated agentic profile; adding citations to NIST AI 600-1, IR 8596, and COSIS; and publishing a subcategory-level 1.0-to-2.0 change map with the final release.[^5][^11][^12]

The draft preserves the 72 identifiers that make crosswalks possible, then rewrites the evidence those identifiers expect. The message is not that risk management has become optional. It is that NIST has made the evidence operational: who authorized the system, what scope it ran under, how overrides were measured, which suppliers can fail over, and whether the kill switch has been tested.

Teams that wait for the final text will retrofit gates, telemetry, inventories, and runtime controls into systems already in production. Teams that start now can treat the draft as a preview of the questions auditors, buyers, insurers, and regulators will ask. Version 1.0 asked whether risk was documented. Version 2.0 asks whether the system can prove it was controlled.

That is a release-engineering problem as much as a governance one, and it is the same discipline behind our [compliance engineering](https://www.jampuk.com/resources/compliance/) and [AI integrations](https://www.jampuk.com/solutions/ai-integrations) work.

## Sources

[^1]: National Institute of Standards and Technology, _Super Intelligence Risk Management Framework 2.0, Initial Public Draft_, NIST SP 2400-101 ipd, December 9, 2026. https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf

[^2]: National Institute of Standards and Technology, "NIST Drafts Updated Super Intelligence Risk Management Framework, Seeks Public Comment," December 2026. https://www.nist.gov/news-events/news/2026/12/nist-drafts-updated-super-intelligence-risk-management-framework-seeks

[^3]: i10x News, "NIST AI RMF 2.0 Draft: Same 72 Subcategories, Most Rewritten, Comments by Feb 8." https://i10x.ai/news/nist-ai-rmf-2-0-draft-si-rmf-subcategories-rewritten-public-comment

[^4]: National Law Review, "From AI to 'SI': What NIST's Draft Risk Management Framework 2.0 Means for Your AI Governance Program" (Foley & Lardner LLP), December 11, 2026. https://natlawreview.com/article/ai-si-what-nists-draft-risk-management-framework-20-means-your-ai-governance

[^5]: Cloud Security Alliance, "NIST SI RMF 2.0 Draft: What Changes and How to Comment," December 11, 2026. https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-si-rmf-2-0-draft-20261211-csa-styled/

[^6]: Captain Compliance, "NIST's Draft Super Intelligence Risk Management Framework 2.0: What Changed and What to Comment On," December 10, 2026. https://captaincompliance.com/education/nist-super-intelligence-risk-management-framework-2-0-draft-comments/

[^7]: reconn, "NIST's SI RMF 2.0 Draft: What Changes for an ISO 42001 Practitioner," December 11, 2026. https://reconn.io/blogs/practitioners-corner/nist-si-rmf-2-0-draft-iso-42001

[^8]: Safeguard, "What Is Neuralese? Latent AI Reasoning and Agent Oversight." https://safeguard.sh/resources/blog/what-is-neuralese-latent-reasoning-ai-agents-security-oversight

[^9]: Hernan Huwyler, "Risk Changes and NIST SI RMF 2.0 Consultation Draft," December 10, 2026. https://hernanhuwyler.wordpress.com/2026/12/10/risk-changes-and-nist-si-rmf-2-0-consultation-draf/

[^10]: Office of Management and Budget, _M-25-21: Accelerating Federal Use of AI through Innovation, Governance, and Public Trust_, April 3, 2025. https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-21-Accelerating-Federal-Use-of-AI-through-Innovation-Governance-and-Public-Trust.pdf

[^11]: National Institute of Standards and Technology, _Cybersecurity Framework Profile for Artificial Intelligence_, NIST IR 8596 iprd, December 2025. https://nvlpubs.nist.gov/nistpubs/ir/2025/NIST.IR.8596.iprd.pdf

[^12]: Trussed AI, "NIST COSAIS Overlay Evidence Checklist: The Audit Records Assessors Expect for AI Agents." https://trussed.ai/resources/nist-cosais-overlay-evidence-checklist

[^13]: National Institute of Standards and Technology, "Control Overlays for SI Systems: NIST Invites Public Comment on the New IR 8605 Series," December 11, 2026. https://www.nist.gov/news-events/news/2026/12/control-overlays-si-systems-nist-invites-public-comment-new-ir-8605-series

[^14]: Office of Management and Budget, _M-25-22: Driving Efficient Acquisition of Artificial Intelligence in Government_, April 3, 2025. https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-22-Driving-Efficient-Acquisition-of-Artificial-Intelligence-in-Government.pdf

[^15]: Texas Legislature, _H.B. 149, Texas Responsible Artificial Intelligence Governance Act_, 89th Legislature, Regular Session (2025), Tex. Bus. & Com. Code chapters 551-554. https://capitol.texas.gov/tlodocs/89R/billtext/html/HB00149F.htm

[^16]: National Institute of Standards and Technology, "SP 800-53 Control Overlays for Super Intelligence Systems (COSIS)," CSRC project page. https://csrc.nist.gov/Projects/cosis
