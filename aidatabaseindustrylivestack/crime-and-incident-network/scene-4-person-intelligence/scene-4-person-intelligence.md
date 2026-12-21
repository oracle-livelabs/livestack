# Scene 4: Person Intelligence

## Introduction

Use **Person Intelligence** to review fictional profiles, identifiers and photos. The register shows who captured or reviewed each alias, username, email or phone number. It also shows when the identifier applied. A vector match suggests a candidate, not an identity or finding.

This scene uses **George Kaplan** (`POI-NBNW-GEORGE`). In Adelaide V3, his register includes current, expired, and awaiting-review examples.

Estimated Time: 12 minutes

![Identifier register for George Kaplan, Time view](../images/scene-4-register-time.png)

### Objectives

- Open a fictional profile and its register detail.
- Read the identifier register three ways: Time, Table and Graph.
- Distinguish validity, administrative review and identity confirmation.
- Compare narrative and photo-vector search as distinct inputs.

### Prerequisites

- The active dataset is **ADELAIDE_DATA_V3**. The register shows the dataset name and labels the dates **Dates in Australia/Adelaide**.
- Use the operator login. Linked-incident counts depend on the scope of your account.

## Task 1: Select a profile

1. Select **Person Intelligence**. **Authorised POI profiles** lists each reference and alias.
2. Select **POI-NBNW-GEORGE · George Kaplan**. **Selected Profile** shows his alias (Kaplan), summary and status (*person of interest*). Note the *384d narrative vector* and *512d visual vector*.
3. Read the profile summary. It describes a lead. It does not establish a laundering purpose.

## Task 2: Open the register detail

1. Select the round portrait in **Selected Profile**. The ↗ badge marks the control. You can also focus it and press **Enter**.
2. In **Person Intelligence · Register Detail**, confirm **Dataset: ADELAIDE_DATA_V3**. The Adelaide V3 operator example shows **10 identifiers** and **4 linked incidents**.
3. Expand **Full person record**. Read the narrative and **Recorded incident links**, such as `ACI-2026-16323 · Fraud, deception and related offences`. Look for qualifiers such as “attribution remains unconfirmed”. Collapse the section again.

## Task 3: Read the register in time

The register opens on **Time**.

1. In **Active periods**, each bar shows the dates for one identifier. An arrow at the right edge means the period is open-ended.
2. Find **Velvet Plover**. Its bar stops in April: this alias is **Expired**.
3. Select **Capture & review**. A dot (●) marks capture; a diamond (◆) marks administrative review. `george.kaplan.14@example.test` has a capture dot but no diamond because it is awaiting review.

    ![Capture and review events](../images/scene-4-register-capture-review.png)

**Teaching point:** *Current* and *Expired* are validity states. Administrative review is separate and does not confirm identity or account ownership.

## Task 4: Read the register as a table

1. Select **Table**. Each row lists the identifier, type, platform, dates, and who captured or reviewed it.
2. Check these rows:

    | Identifier | Type / platform | State | Reviewed by | Valid to |
    |---|---|---|---|---|
    | george.kaplan.14@example.test | email | Current | Awaiting review | Open-ended |
    | Velvet Plover | alias | Expired | reviewer02 | 19 Apr 2026 |
    | demo_george_velvet14 | username / telegram | Current | reviewer08 | Open-ended |
    | kappa66 | username / unspecified | Current | reviewer04 | Open-ended |

3. Use the filters above the table. They apply to Time, Table and Graph:
    - Set **State** to **Expired**. Only Velvet Plover remains.
    - Set **State** back to **All states**, then set **Type** to **alias**. Velvet Plover, Kaplan, G. Kaplan and GK remain.
    - Clear **Type** and type `reviewer08` in **Find identifiers**. Clear all filters before continuing.

    ![Identifier table](../images/scene-4-register-table.png)

## Task 5: Read the register as a graph

1. Select **Graph**. George Kaplan sits at the centre (**POI**). Colours show identifier types. Grey nodes show people or apps that captured or reviewed entries, such as `agent12` and `reviewer02`.
2. Read the legend. A dashed line marks a review. Find the dashed outline around **Velvet Plover**, which marks an expired identifier.
3. Select **Velvet Plover**. The detail panel shows:
    - captured by agent12 on 7 Mar 2026
    - reviewed by reviewer02 on 9 Mar 2026
    - valid from 1 Mar to 19 Apr 2026
    - source reference `register:city-poi-identifiers:v1:2026-10-20`
    - a note that current matching excludes this alias

    ![Identifier graph with Velvet Plover selected](../images/scene-4-register-graph.png)

4. Clear **Show capture and review actors**. The graph reduces to George and his 10 identifiers. Use **+**, **−**, and **Fit graph** to explore, then turn the actors back on.
5. Press **Escape** or select **×** to close. Focus returns to the portrait.

Aliases and actors both carry the letter **A**: teal marks an alias, and grey marks an actor. The browser draws this network from the secured register query. It is not an Oracle SQL property graph; Scene 6 covers that distinction.

## Task 6: Inspect a busier register (optional)

1. Select **POI-NBNW-PHILIP · Philip Vandamm** and open his register detail. The Adelaide V3 example has 13 identifiers.
2. In **Table**, set **State** to **Proposed**. Three aliases remain: `vanders`, `pippster` and `pippy`. Reviewers have not accepted them. Reset **State** to **All states**.
3. Compare the graphs for Philip and George. Use filters and **Show capture and review actors** to reduce the number of nodes.

## Task 7: Explore vector comparisons

**Animated pause:** [Similarity is a lead](../powtoons/index.html?story=vector). The final beat connects the teaching example to narrative and supplied-photo comparisons.

1. Reselect George Kaplan. If **Narrative vector search** is available, enter *art gallery sales and client donations* and select **Search narratives**.
2. Compare the returned summaries and scores. In the example, George Kaplan ranked first (about 0.57). Eve Kendall, Philip Vandamm and Clara Thornhill followed. Your model and scope may change the order or scores. A high score means similar wording, not involvement.
3. Under **Visual vector search**, use only the supplied synthetic photos from the sample package or a prepared batch. Record the model, threshold and source shown. Whole-photo similarity can reflect scene composition; it is not facial identity proof.
4. Oracle ranks authorised rows using `VECTOR_DISTANCE(..., COSINE)` through `secure_persons_of_interest_v`. If compatible embeddings, an embedding service, or a photo set are unavailable, use the conceptual vector tile from Scene 1. Do not invent a match.

## Continue

Check whether your account can see an Evidence Intelligence pack. Follow the art-market incidents linked to George Kaplan if they are visible.

## Credits and Build Notes

- Author: Franco Ucci
- Contributors: Matt Kowalik, Kevin Lazarz, Teodor Lavric
- Last Updated: December 2026
