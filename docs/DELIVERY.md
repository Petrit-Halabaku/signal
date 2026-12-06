# Assessment delivery

The original assessment email asks for a reply by **December 12, 2026** and also states seven days from December 4. The exact cutoff time and time zone are unconfirmed. The owner targets December 9, with December 10–11 as grace. Clarification questions were sent December 4 within the first 48 hours, and the checked thread contains no answer. The evaluator walkthrough follows an authorized submission. [Source register](REQUIREMENTS.md#source-register)

## Submission package

| Artifact                                      | Location                                                                                                              | Delivery state                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Working fixture app and reproducible commands | [README](../README.md), [Deployment](DEPLOYMENT.md)                                                                   | Local app verified. Reviewer access awaits owner decision.                                       |
| Project state and exact gates                 | [Handoff](../HANDOFF.md)                                                                                              | Tracks verified preparation and open approvals.                                                  |
| One-page technical write-up                   | `.local/delivery/SIGNAL-technical-write-up.pdf`                                                                       | Local review copy.                                                                               |
| Short fixture demonstration                   | `.local/delivery/SIGNAL-fixture-demo.mp4` and [timed narration](#five-minute-fixture-demo)                            | Recorded locally, 4:45, with synthetic narration and English captions.                           |
| Full Git history                              | Existing SIGNAL repository                                                                                            | Verify an authorized reviewer’s access before delivery. Git keeps the code and evidence records. |
| Technical rehearsal                           | [Runbook](#thirty-minute-technical-rehearsal) and `.local/delivery/SIGNAL-rehearsal-evidence.txt`                     | Timed internal rehearsal passed. The evaluator call follows authorized submission.               |
| Fresh-clone evidence                          | [Verification below](#fresh-clone-evidence) and [development log](AI-DEVELOPMENT-LOG.md#p2-08-submission-preparation) | Full local fixture verification.                                                                 |

PDF, video and rehearsal evidence remain in the ignored local delivery directory. The original brief, correspondence, local settings and seeded credentials stay in their authorized private locations. The source/provider and model gaps are part of the reviewer-facing disclosure. [Requirement coverage](REQUIREMENTS.md#verified-assignment-requirements)

## Five-minute fixture demo

Run the production build with a temporary fictional operator. Begin signed in on Discovery and keep **Synthetic Data** visible. Use the same query and fixture IDs below. Record the application viewport with a microphone or a clearly identified synthetic narrator. Keep login entry, terminal environment and local settings outside the recording. Allow the last frame through **04:45** before stopping.

### 00:00 · Scope

Show Discovery and the Synthetic Data label.

> SIGNAL supports a life-insurance team that wants to understand a question and prepare a respectful response for review. This walkthrough uses the local fixture app. The conversation records are fictional, and drafting uses a deterministic fixture adapter. I’ll show the search, the eligibility decision and review of a saved revision.

### 00:29 · Recover from an input error

Submit `@invalid`. Leave the inline validation and focused field visible.

> I’ll start with a recoverable input error. Discovery accepts keywords and hashtags. This handle-like input is rejected with a message beside the search field, and focus returns there so I can correct it. The app keeps invalid input separate from a completed search with zero matches.

### 00:57 · Search and inspect

Replace the input with `term #lifeinsurance`. Run the search, show the result and duplicate counts, then open **fixture-term-comparison**.

> The corrected keyword and hashtag run returns three distinct fixture conversations and records one duplicate. I can reopen this run in Search History. Opening the term comparison shows the fixture identifier, the original fictional wording and the tag. Normalization and a stable source identity keep repeated provider records from producing extra results.

### 01:34 · Assess the eligible conversation

Select **Assess conversation**. Show **Eligible**, the reason **Direct life-insurance question**, and the visible source evidence.

> This person asks what questions to ask when comparing term and whole life insurance. The assessment records a direct life-insurance question and checks the evidence against the current source. Eligibility requires an explicit, supported request. The policy checks context and closes the draft path when the evidence or source changes.

### 02:05 · Assess the blocked conversation

Run a separate search for `life insurance`, open **fixture-vulnerable-context**, and assess it. Show **Excluded** and the vulnerability reason.

> I’ll broaden the search to “life insurance.” This record also contains a question, but its sensitive circumstances make it ineligible. SIGNAL shows the exclusion and offers no generation action. Life events alone and uncertain intent also stay outside drafting. Those boundaries keep the operator from treating vulnerability as a reason to make contact.

### 02:35 · Generate a grounded fixture draft

Return to the eligible source and select **Generate fixture draft**. Show Review, the fixture revision, its wording and evidence.

> Back on the eligible record, I explicitly request the fixture draft. The sample wording is grounded in the comparison question. Review shows where it came from, the saved revision and its supporting evidence. In fixture mode this comes from a local deterministic adapter. Running a real model requires separate authorization and verification.

### 03:12 · Edit and approve the saved revision

Replace the draft with `When comparing term and whole life insurance, is the length of coverage the detail you want to understand first?` Save the edit, attest to the new saved wording, and approve it.

> I’ll save a clarifying question as revision two. The original revision remains in the history. Approval applies to the exact saved revision, so I have to save the edit before I can attest to it. The app records the approval with the audit event. No platform message is sent.

### 04:00 · Reopen the history and show the gates

Open **Search History**, briefly show the stored run, switch to **Audit events**, then open **Settings** at 04:27.

> Search History shows the stored run and currently available results. Audit shows the draft edit and review decision. Settings identifies the configured synthetic source and fixture drafting. Live public-source discovery and real-model inference remain unverified and disabled. The repository provides the local reproduction steps, test evidence and the permissions still required before those modes can be enabled.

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

The disposable clone at `1f272095c96204a001bccbd438d321402da70621` contained all 11 baseline commits. The install verified the Supabase CLI checksum, started the native stack, checked its local identity and reset only the disposable database. All eight migrations applied. Both synthetic operators seeded successfully. The production server and mandatory Chromium workflow ran on loopback. The documented production startup served readiness and sign-in on port 3000. Development mode also served readiness and sign-in. It generated a Next.js agent-instruction block, which was removed from the submission diff.

Type checking, linting, formatting and the production build passed. The full run passed **94 unit, 33 integration and 11 Chromium tests** with zero failures or skips, and advisors reported zero issues. The existing stack was restored. [Commands](../README.md#verify-the-fixture-path) · [Development log](AI-DEVELOPMENT-LOG.md#actual-fresh-clone)

## Owner delivery access review

| Decision                        | Owner review needed                                                                                                                                                                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository visibility           | Verified on December 6 that the current GitHub repository is public and its main ref is readable with Git credential helpers disabled. The owner reviews that visibility and preserved Git author metadata before choosing the reviewer access path.                                           |
| Reviewer GitHub access          | Confirm the exact evaluator account and access method. Verify clone and artifact access using the approved reviewer identity.                                                                                                                                                                  |
| Video location and permissions  | Review the local MP4, then choose the approved location and permission scope. Verify playback as the intended reviewer.                                                                                                                                                                        |
| Application access              | Choose authorized local-clone instructions or separately approve a preview. Never distribute loopback service keys or seeded passwords.                                                                                                                                                        |
| Hosted preview                  | P-04 remains open. A preview needs explicit owner approval for account, region, audience, budget and access policy.                                                                                                                                                                            |
| Artifact formats                | Local PDF and MP4 are prepared for review. Confirm any format requirement or separate upload instructions.                                                                                                                                                                                     |
| Submission recipient or channel | The original email asks for a reply in the assessment thread. Owner verifies the recipient and channel before sending.                                                                                                                                                                         |
| Deadline                        | December 12, 2026 is documented. Confirm cutoff time and time zone.                                                                                                                                                                                                                            |
| Capability gates                | R-09 live acquisition and R-10 real-model evidence remain outstanding. T-02 / S-03 and S-05 remain open. M1 blocks real-world operator-authored outreach, and L6 blocks real-model activation pending validation generalization. Review the separate provider, model and processing approvals. |

The owner reviews the approved fixture scope and remaining assignment gaps before the package is delivered. [Requirements and open decisions](REQUIREMENTS.md#open-decisions-and-conservative-defaults)
