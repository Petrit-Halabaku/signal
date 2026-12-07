# Assessment delivery

The original assessment email asks for a reply by **December 12, 2026** and also states seven days from December 4. The exact cutoff time and time zone are unconfirmed. The owner targets December 9, with December 10–11 as grace. Clarification questions were sent December 4 within the first 48 hours, and the checked thread contains no answer. The evaluator walkthrough follows an authorized submission. [Source register](REQUIREMENTS.md#source-register)

## Submission package

| Artifact                                      | Location                                                                                                              | Delivery state                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Working fixture app and reproducible commands | [README](../README.md), [Deployment](DEPLOYMENT.md)                                                                   | Local app verified. Reviewer access awaits owner decision.                                                  |
| Project state and exact gates                 | [Handoff](../HANDOFF.md)                                                                                              | Tracks verified preparation and open approvals.                                                             |
| One-page technical write-up                   | `.local/delivery/SIGNAL-technical-write-up.pdf`                                                                       | Refined local review copy. Candidate identification, author metadata and single-page A4 rendering verified. |
| Short fixture demonstration                   | `.local/delivery/SIGNAL-fixture-demo.mp4` and [timed narration](#five-minute-fixture-demo)                            | Recorded locally, 4:45, with synthetic narration and English captions.                                      |
| Full Git history                              | Existing SIGNAL repository                                                                                            | Verify an authorized reviewer’s access before delivery. Git keeps the code and evidence records.            |
| Technical rehearsal                           | [Runbook](#thirty-minute-technical-rehearsal) and `.local/delivery/SIGNAL-rehearsal-evidence.txt`                     | Timed internal rehearsal passed. The evaluator call follows authorized submission.                          |
| Fresh-clone evidence                          | [Verification below](#fresh-clone-evidence) and [development log](AI-DEVELOPMENT-LOG.md#p2-08-submission-preparation) | Full local fixture verification.                                                                            |

### Artifact currency

The accepted artifacts were not regenerated. On December 6, 2026, after the M1 and L6 changes, and twice on December 7, after the L6 evidence-reference follow-up and after the local model pilot, both files matched their recorded hashes. The write-up has SHA-256 `a0fb2b20e0ff594a625ed5de49354dc9524081d602ddff907f7568b83005b476` (3825 bytes). The recording has SHA-256 `f97cfd2e50c0d03433c03d665c92382d1e714d0e637368768ea712b84f6c91fe` (5560576 bytes).

- **Write-up.** “With one additional month” presents strengthening content-policy enforcement (M1) and generalizing model validation (L6) as future work. The identified M1 gaps are now remediated by `draft-policy-v2` (D-29). L6 is complete for the validation and approval contract with mocked verification only (D-30), and real-model verification is still future work. The write-up's test totals and CI reference (94 unit, 33 integration, 11 Chromium; run 47676061006) predate both changes. L6 itself passed CI run 47717384669 at `a94b06e`, and the follow-up adds tests, so use the totals of the latest verified run when refreshing. After the real-model decision, refresh that paragraph, the totals and the run reference. Keep the no-send and fixture statements.
- **Recording.** The 03:12 review scene shows the Review screen before the automated-check limits note was added. L6 changes no label in the default fixture configuration. Settings shows **Disabled · Approval required** for draft generation only when the configuration gate refuses it, and the recording does not show that state. The approval flow and narration remain accurate. The [local model pilot artifact impact](#local-model-pilot-artifact-impact) lists the scenes to re-record if the owner accepts the pilot.

### Local model pilot artifact impact

The pilot did not regenerate either file. The owner accepted the D-32 pilot under D-33. When the owner authorizes regenerating the artifacts, refresh exactly these parts. [Pilot results](AI-PROCESSING.md#local-model-pilot)

- **Write-up, “Problem and scope”.** It says real-model inference is disabled pending authorization. State that one approved local model was verified over synthetic data on loopback, and that live acquisition stays disabled.
- **Write-up, “Architecture and human review”.** It describes only the fixture adapter. Add the loopback local model adapter, shared validation and the provenance labels.
- **Write-up, “Failure detection and privacy”.** Replace the 94 unit, 33 integration and 11 Chromium totals with the totals of the CI run that verifies the pilot commit.
- **Write-up, “Where AI helped and went wrong”.** Optionally add a pilot finding, such as the runtime grammar the model could not read, or the output-cap option that did not apply to requests.
- **Write-up, “With one additional month”.** M1 and L6 are done and the pilot ran. Replace that text with the remaining work: a language check, factual-accuracy review support and a permitted live source.
- **Write-up, footer.** It cites run 47676061006 and the fixture scope. Cite the new run.
- **Recording, 00:00 Scope.** The narration says drafting uses a deterministic fixture adapter.
- **Recording, 02:35 Generate.** It shows **Generate fixture draft** and a fixture revision. To show the model, record **Generate local model draft** and **Local model draft · Revision 1** with the provenance note.
- **Recording, 03:12 Review.** The scene predates the automated-check limits note and the added no-send sentence, which fixture mode also shows now.
- **Recording, 04:00 Settings.** Settings now adds “SIGNAL has no send action” in every mode. In model mode it shows **Configured · Approved local model**. The narration says real-model inference remains unverified and disabled.

PDF, video and rehearsal evidence remain in the ignored local delivery directory. The original brief, correspondence, local settings and seeded credentials stay in their authorized private locations. The source/provider and model gaps are part of the reviewer-facing disclosure. [Requirement coverage](REQUIREMENTS.md#verified-assignment-requirements)

## Five-minute demo

Record the production build at 1440 × 900 with a temporary fictional recording operator. Start the approved local runtime with `npm run pilot:runtime start` and run one server in model mode and one from the same build in fixture mode. Begin signed in on Discovery and keep **Synthetic Data** visible. Keep login entry, terminal output and local settings outside the recording. The narrator is a clearly identified synthetic voice, and every scene carries an on-screen label. The recording makes one live local model attempt within the existing limits. It shows the owner's rejected pilot draft as history, and labels the scripted review steps as a demo account, not an owner review. Stop after **04:56**.

The previous fixture-only recording followed the earlier version of this script. It is preserved with its captions in the local fallback folder.

### 00:00 · Purpose

Show Discovery and the Synthetic Data label.

> SIGNAL helps a life-insurance team find genuine insurance questions in public conversations and prepare a careful reply for a person to review. Everything in this recording is synthetic. Live social-media discovery stays disabled until a platform grants permission, and SIGNAL has no sending action.

### 00:24 · Search and inspect

Search `term #lifeinsurance`, show the result and duplicate counts, then open **fixture-term-comparison**.

> I search for a keyword and a hashtag. The synthetic source returns three distinct conversations and records one duplicate, so a repeated record cannot inflate the results. Opening the term comparison shows its fixture identifier, the original fictional wording and its tags. Input that looks like a handle is rejected before any search runs.

### 00:52 · Assess eligibility

Select **Assess conversation** and show **Eligible** with its source evidence. Then search `life insurance`, open **fixture-vulnerable-context**, assess it and show **Excluded** with no generation action.

> Assessment is deliberately conservative. This person asks how to compare term and whole life insurance, so the conversation is eligible, and SIGNAL highlights the exact source text behind that decision. Now a broader search. This second conversation also contains a question, but it describes difficult personal circumstances. SIGNAL excludes it and offers no way to draft a reply. Vulnerability is never treated as a reason to make contact.

### 01:34 · Generate with the local model

Return to the eligible conversation, show **Generate local model draft** with its note, and select it. Show **Local model draft · Revision 1** in Review.

> This server is configured for the approved local model, IBM Granite 4.2 3B, served by llama.cpp on this computer. Back on the eligible conversation, I select Generate local model draft. This is a live generation, recorded now. SIGNAL sends only the verified source context to the loopback runtime, waits at most six seconds, and opens the result in Review, labeled as a local model draft.

### 02:10 · Evidence and provenance

Show the provenance note, the wording, the conversation source and the eligibility evidence.

> Review shows the provenance: the engine, the model and the evidence it cites. Before saving, SIGNAL checked the structure, the evidence references and the draft policy. Those checks catch malformed and policy-breaking output. They cannot confirm that the wording is factually correct, so the screen asks the reviewer to check it against the source.

### 02:38 · Review controls

Replace the wording with `When comparing term and whole life insurance, is the length of coverage the detail you want to understand first?` Save it as revision 2, attest and approve the saved revision.

> To show the review controls, this scripted demo account edits the wording into a clarifying question and saves it as revision two. The model's revision stays in the history. Approval applies only to the exact saved revision and needs an attestation that a person checked it against the source. Approval records a decision. It sends nothing.

### 03:16 · Why human review matters

Open the owner's rejected pilot draft `c0dc169d-8bd3-4503-8aac-29632e226368` in the pilot operator's account. Show its wording, the rejection and its source.

> This is why human review matters. Here is a genuine draft from the pilot, opened in the pilot operator's account, which the owner reviewed and rejected. It passed every automated check, yet it claims that longer terms give more comprehensive protection, which is misleading. In the pilot, two of the three eligible conversations produced inaccurate or misleading wording. A person must read every draft before approving it.

### 03:56 · History and accounting

Return to the demo account. Open **Search History**, then **Audit events**.

> Search History keeps each owned run, and the audit trail records each generation, edit and decision without storing source or draft text. Every model attempt is accounted for: one at a time, at most six per run and twenty per operator per day, each with a six-second deadline and no cost.

### 04:22 · Settings, fallback and next steps

Open **Settings** in model mode, then the same page on the fixture-mode server.

> Settings shows the approved local model and states that SIGNAL has no send action. The same build started without the model configuration falls back to fixture mode. Live sources still need approval, and the model is accepted only for synthetic data. Next, I would secure permission for one official source, add a language check and factual-accuracy support, and expand the evaluation set.

### Recording review

The reviewed local MP4 runs **4:45**. It uses eight narration segments totaling 409 words. The video, narration and captions decoded successfully. Chromium opened the local file and played the approval scene after seeking. Inspected frames show the invalid query, eligibility evidence, exclusion, draft, saved approval, audit and Settings. The capture began after sign-in and made no external page requests.

Before sharing, confirm the exported file is no more than five minutes and opens with video and narration. Watch the input error, excluded assessment, saved approval, audit and final Settings scenes. Check the readable fixture labels, audio, absence of credential entry, and that every visible conversation is synthetic. Review the file privately before choosing how to share it. [Owner delivery access review](#owner-delivery-access-review)

## Thirty-minute technical rehearsal

| Time        | Discussion and demonstration                                                                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 00:00–05:00 | Explain the original problem, owner-approved eligibility, and the difference between the verified fixture app and live/model gaps. Trace browser → Next.js server action → domain workflow → Postgres/provider.                                  |
| 05:00–12:00 | Show normalized keyword/hashtag search, duplicate identity and attribution. Contrast the eligible question with the excluded fixture and explain evidence ranges and source-version invalidation.                                                |
| 12:00–19:00 | Walk through assessment, reserved fixture draft, validation, revision edit and exact review decision. Show owned audit and explain replay, failure and stale outcomes.                                                                           |
| 19:00–24:00 | Explain data ownership, RLS, server-only writes, leases, private local cleanup and the separate audit/accounting clocks. Cover test tiers, real AI-assisted implementation mistakes and a one-month priority order.                              |
| 24:00–30:00 | Explain the proposed duration display change and its limited scope. Show the existing “1.5 min” label at 90 seconds, write a focused test for “1 min 30 sec”, make it pass, then discard the isolated change and verify the submission checkout. |

The self-led Codex rehearsal ran 30:00 on December 6. The first assertion reproduced `1.5 min` for a 90-second run. After the isolated change, four focused cases passed and the result printed `1 min 30 sec`. The worktree and branch were removed after restoring their clean baseline. The evaluator call remains pending authorized submission.

A one-month plan starts with approved platform access and deletion validation, then more labeled eligibility and risky-draft evaluation, then one approved real adapter with bounded costs and evidence. Diagnose the workflow with safe failures, request references and CI regressions. Audit A-1 remains an observation to assess before an approved operational rollout.

## Fresh-clone evidence

The disposable clone at `e7934b13ac3b7678ace510998cc4305cd58458c8` contained all 11 baseline commits. The install verified the Supabase CLI checksum, started the native stack, checked its local identity and reset only the disposable database. All eight migrations applied. Both synthetic operators seeded successfully. The production server and mandatory Chromium workflow ran on loopback. The documented production startup served readiness and sign-in on port 3000. Development mode also served readiness and sign-in. It generated a Next.js agent-instruction block, which was removed from the submission diff.

Type checking, linting, formatting and the production build passed. The full run passed **94 unit, 33 integration and 11 Chromium tests** with zero failures or skips, and advisors reported zero issues. The existing stack was restored. [Commands](../README.md#verify-the-fixture-path) · [Development log](AI-DEVELOPMENT-LOG.md#actual-fresh-clone)

## Owner delivery access review

The owner approved a private-repository delivery strategy with the full history and a fixture-only fallback. The technical write-up is accepted for local preparation. Reviewer acceptance of the fixture-only scope has not been confirmed. All mandatory local artifacts exist. P2-08 remains open at the delivery-access gate.

| Item                    | Verified state and remaining decision                                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository access       | The current GitHub remote reports **PUBLIC**. That conflicts with the private-delivery strategy. Visibility was preserved. The owner must confirm the intended private repository and separately authorize any visibility or access change.                                |
| Reviewer identity       | Exact GitHub usernames or invitation email addresses are unconfirmed. After separate authorization, grant access to those accounts and verify a full clone from an authorized reviewer account. The reviewer uses the owner-supplied URL and their own authentication.     |
| Video delivery          | The local MP4 is verified. The owner must approve the delivery location and reviewer permissions, then verify playback from the approved account.                                                                                                                          |
| PDF delivery            | The local PDF is accepted and verified. The owner must approve the delivery location, permissions and any format requirements, then verify opening from the approved account.                                                                                              |
| Application access      | The documented local clone, migration and synthetic-seed path is prepared. Confirm whether the evaluator will run it locally. P-04 remains open if a hosted preview is requested. Share the setup instructions and let each reviewer generate their own local credentials. |
| Recipient and channel   | The original brief email specifies a reply in the assessment thread. The owner confirms the intended recipient before any sending.                                                                                                                                         |
| Deadline                | **December 12, 2026** is confirmed in the email. Cutoff time and time zone remain unconfirmed.                                                                                                                                                                             |
| External authorizations | Repository changes, invitations, sharing, external submission, hosting, live source access and real inference each require explicit authorization for the applicable action.                                                                                               |

## Assignment gaps and minimum authorized path

| Requirement or gate          | Remaining evidence and existing dependency                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-09 · Public discovery      | Demonstrate one permitted public source from keyword and hashtag input to attributable results, including source text where approved. L2-01 depends on P2-03 and P2-07, which are verified in fixture mode, plus current platform permission, written use approval, scoped test access, authorized credentials if required, and data-handling and cost approval. Verify revalidation, deletion and fixture fallback.                                                                                                                                                                                                                                                         |
| R-10 · Context-aware replies | The brief asks for contextual suggestions and allows implementation choice. SIGNAL’s approved P2-04 acceptance adds one authorized real-model verification over synthetic data. P2-03 is satisfied. The identified M1 gaps are remediated (D-29), and L6 is remediated (D-30). The owner-authorized D-32 pilot verified genuine local inference through the application on synthetic data and recorded grounding, parse and policy results, latency and zero cost in [AI processing](AI-PROCESSING.md#local-model-pilot). The owner accepted the pilot as a bounded technical verification over synthetic data (D-33). The submitted artifacts still show fixture mode only. |
| R-12 · Platform permission   | Establish approved API access and evidence of terms, permitted fields, retention, deletion and downstream processing before enabling L2-01. The original project trace also references completed fixture tickets P2-02 and P2-07.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| T-02 / S-03 · Prototype      | T-02 waits for the prototype and separate product specification. Obtain those inputs and reconcile the layouts before final design sign-off. S-03 is a source ID.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| S-05 · Clarifications        | Questions were sent within 48 hours. No response appeared in the rechecked original thread. Clarify scope, access and evaluation with the owner and the review team through the approved channel. S-05 is a source ID.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| M1 · Content policy          | The identified gaps are remediated by `draft-policy-v2` with a two-sided regression corpus (D-29). Residual paraphrase misses remain, so human review stays mandatory and real-world operator-authored outreach requires separate authorization. M1 is an audit finding tied to drafting and review in P2-04/P2-05. The backlog assigns it no standalone ticket.                                                                                                                                                                                                                                                                                                             |
| L6 · Model validation        | Shared validation, approval by stored provenance, and fail-closed configuration and database gates replace the fixture-specific rules (D-30). A test-only mocked adapter verifies valid non-fixture wording and the failure paths. Fixture mode is the default. Since D-32 the only other executable engine is the approved local model, and the database refuses every other identity. L6 is an audit finding with no standalone backlog ticket.                                                                                                                                                                                                                            |
| P-04 · Hosting and access    | Confirm the required submission format and application access method. A hosted preview requires an authorized host, access policy and applicable cost approval. P-04 is a decision gate referenced by P2-08. P2-08 depends on P2-07 and owner review of delivery access.                                                                                                                                                                                                                                                                                                                                                                                                     |

The smallest remaining implementation path after separate authorization is one bounded official source under L2-01. The real-model verification over synthetic data under P2-04 ran locally (D-32) and the owner accepted it as a bounded technical verification (D-33). M1 and L6 are remediated locally (D-29, D-30). Keep the existing review and no-send boundaries, then refresh the evidence and demo. Hosted deployment depends on the delivery-access decision. [Canonical backlog](BACKLOG.md) · [Requirements](REQUIREMENTS.md#implementation-and-demonstration-traceability)
