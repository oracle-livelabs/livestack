# Extend Your AI Solution with Enterprise Data and OpenAI

**Foundation Session 3 · 75 minutes**

Your F2 agent can explain which checks Design B requires. Engineering now needs to know which completed kits still lack a result for a required check. Use the event-provided OpenAI coding tool to develop one parameterized Oracle SQL tool, add it to your existing agent, and demonstrate the result through its existing endpoint.

## 1. Reopen your F2 agent

1. Return to the same reservation and open the private learner checkpoint saved in [Foundation Session 2](../build-ai-agents/build-ai-agents.md). Confirm your learner ID and case `ASTERION-R1`.
2. Use `foundation.flow_ref` to open your editable AIDP flow. Identify its deployed `foundation.endpoint` and its saved `foundation.external_catalog` and `foundation.schema`. Keep these references for the redeployment check.
3. Through the saved endpoint, ask what Design B requires. Check the response against `TP-B-01`: each completed kit requires a mounting inspection and a leak test before human engineering release. This is the agent behavior to preserve.

## 2. Inspect the pre-release evidence

Use your learner-scoped Oracle connection to inspect the F3 ledger. These are the supplied table contracts.

| Table | Columns in definition order | Primary key |
| --- | --- | --- |
| `AIEL3_KITS` | `KIT_ID VARCHAR2(40)`, `DESIGN_ID VARCHAR2(8)`, `INSTALL_REF VARCHAR2(40)` | `KIT_ID` |
| `AIEL3_RESULTS` | `KIT_ID VARCHAR2(40)`, `CHECK_NAME VARCHAR2(40)`, `RESULT_ID VARCHAR2(40)`, `STATUS VARCHAR2(8)` | `(KIT_ID, CHECK_NAME)` |

Find the four Design B kits and the two checks defined for B in `AIEL_REQUIREMENTS`. That gives eight expected kit/check pairs. Inspect the six recorded results. A row with `STATUS = 'FAIL'` is evidence of a performed check. An absent row leaves the outcome unknown.

## 3. Develop and test the missing-result tool

1. Give the event OpenAI coding tool the table contracts and describe the question in your own words. Ask it to draft a read-only Oracle SQL lookup with one named input, `:design`. The output contract is `KIT_ID`, `CHECK_NAME`, `PLAN_ID`, ordered by kit ID and check name.
2. Review the draft. Does it derive each kit’s expected checks from `AIEL3_KITS.DESIGN_ID` and `AIEL_REQUIREMENTS.DESIGN`? Does it look for a recorded result using **both** the kit ID and check name? Decide what the draft would do with a recorded failure. Revise it if it would report that check as missing.
3. Bind `:design` to `B` and test the lookup against the pre-release ledger. Compare its output with these expected rows.

   | KIT_ID | CHECK_NAME | PLAN_ID |
   | --- | --- | --- |
   | KIT-B-02 | Mounting inspection | TP-B-01 |
   | KIT-B-03 | Leak test | TP-B-01 |

4. Inspect two kits absent from the output. For `KIT-B-01`, both records are present: `INS-01` and `LEAK-01` each have status `PASS`. For `KIT-B-04`, `INS-04` has status `PASS` and `LEAK-04` has status `FAIL`. Explain why neither kit has a missing record even though their physical check outcomes differ.

## 4. Extend and redeploy the same flow

Attach the tested lookup as one new Oracle SQL tool to the flow opened from `foundation.flow_ref`. Bind its design parameter and test the agent with this question: “For Design B, which kits are missing a required inspection result, and which plan requires it?” Inspect the tool call, bound value and returned rows.

Redeploy that flow behind the **same endpoint** saved in F2. Use the saved endpoint to demonstrate the following:

- Ask the original F2 requirements question and check the plan citation.
- Ask the missing-result question and verify both kit/check pairs against the tool output.
- Show the complete, missing and recorded-failure cases. Use the ledger evidence from step 3 to explain why a kit omitted from the missing-result list cannot be assumed to have passed. Attribute a failure to its recorded result ID; the missing-result tool alone cannot establish its status.

## 5. Share one finding

Share **one kit ID and the required check still outstanding**. Cite the plan and explain how you established that the result is absent. Contrast your finding with a recorded failure using its result ID and status. What evidence does the engineer still need, and how could that gap affect installation or scheduling?

Base your share-out on the pre-release ledger. The facilitator leads the closing activity.

**Pending workshop verification.** Rehearse checkpoint access, scoped ledger reads, OpenAI tool access, SQL parameter binding, tool-call inspection and same-endpoint redeployment in an attendee reservation. Confirm the exact controls before adding instructions or screenshots. Capture the bound tool call, its two output rows and the deployed response without exposing credentials or private checkpoint details.
