
# Engineering Evidence Search

## Introduction

**Asterion Racing** engineers need to investigate the reduction in power experienced by both cars during the race.

The telemetry for engineering case `ASTERION-R1` provides recorded fuel-pump measurements. Engineering reports provide additional context that helps the team understand the observation and identify what requires further investigation.

**Oracle AI Vector Search** in the **Oracle AI Database** enables engineers to search indexed engineering documents by meaning rather than relying only on exact keywords.

In this scene, you will retrieve an engineering report, verify the recorded measurements against the original source document, and distinguish observed evidence from a possible mechanical cause.

*Asterion video placeholder: Engineering Evidence Search.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Search engineering documents using natural-language questions.
- Review a passage retrieved using Oracle AI Vector Search.
- Open and verify the original source document.
- Confirm the recorded fuel-pump measurements.
- Distinguish observed engineering evidence from an unverified mechanical cause.

## Task 1: Open Engineering Evidence Search

![Asterion screenshot placeholder: Sidebar navigation showing Serve Data and Engineering Evidence Search](images/task-1-open-engineering-evidence-search.png)

Open **Engineering Evidence Search**:

1. In the left sidebar, expand **Serve Data**.
2. Select **Engineering Evidence Search**.
3. Confirm that the page heading is **Find the fuel-pump evidence**.
4. Review the suggested questions and the **Search the engineering evidence** field.

![Asterion screenshot placeholder: Engineering Evidence Search page showing suggested questions and search input](images/task-1-review-evidence-search.png)

This page belongs to Serve Data because it uses prepared engineering document passages and their vector embeddings stored in the Oracle AI Database.

## Task 2: Search for the lap-46 observation

Search for engineering evidence associated with the fuel-pump investigation:

1. Select the suggested question:

    ```text
    What happened to fuel pressure and flow on lap 46?
    ```

2. Confirm that the question appears in the search field.

![Asterion screenshot placeholder: Suggested lap-46 question populated in the engineering evidence search field](images/task-2-lap-46-search-question.png)

3. Click **Search**.
4. Wait for the retrieved passage to appear.
5. Review the document reference, source filename, and **Nearest retrieved passage**.

![Asterion screenshot placeholder: Retrieved engineering evidence showing the document reference and nearest passage](images/task-2-retrieved-engineering-evidence.png)

Oracle AI Vector Search converts the question into a vector embedding and compares it with the stored document passage embeddings using cosine distance.

The application returns the nearest indexed passage.

**Note:** The nearest passage is not necessarily the correct evidence for every question. Review the returned document and its contents before drawing conclusions.

## Task 3: Verify the original engineering report

Review the retrieved engineering evidence:

1. Confirm that the returned document is **ENG-RPT-01**.
2. Locate the heading **Lap 46 fuel-pump temperature, pressure and flow**.
3. Confirm that the source filename is `ENG-RPT-01.pdf`.

![Asterion screenshot placeholder: ENG-RPT-01 result showing the retrieved passage and View Source Document link](images/task-3-engineering-report-result.png)

If a different document is returned, refine the question:

```text
What fuel pressure and flow were recorded for car 01 on lap 46?
```

Click **Search** again and review the returned reference.

4. Click **View Source Document ↗** to open the original engineering report.
5. Locate the recorded observation for car `01` on lap `46`.
6. Verify the following measurements:

    | Measurement | Recorded value |
    | --- | --- |
    | Pump temperature | 138 °C |
    | Operating limit | 125 °C |
    | Fuel pressure | 3.2 bar |
    | Fuel flow | 74 L/h |

![Asterion screenshot placeholder: Original ENG-RPT-01 PDF showing the recorded fuel-pump measurements](images/task-3-verify-original-engineering-report.png)

7. Compare the report with the measurements reviewed in Engineering Operations.

The source document provides supporting evidence for the recorded telemetry associated with the investigation.

Opening the original document allows engineers to verify the retrieved passage rather than relying solely on the search result.

## Task 4: Evaluate the scope of the engineering evidence

Return to **Engineering Evidence Search**.

1. Select the suggested question:

    ```text
    What did the engineers observe when the cars reduced power?
    ```

2. Click **Search**.
3. Review the returned passage and confirm its source.

![Asterion screenshot placeholder: Engineering evidence search result for the reduction in power](images/task-4-power-reduction-evidence.png)

4. Determine which observation applies to both cars and which measurements apply specifically to car `01`.
5. Select the suggested question:

    ```text
    What does the race report say about the cause of the temperature rise?
    ```

6. Click **Search**.
7. Review the retrieved passage and verify its source document.

![Asterion screenshot placeholder: Engineering evidence search result addressing the cause of the temperature rise](images/task-4-mechanical-cause-evidence.png)

8. Summarize the recorded observations using `ENG-RPT-01` as your source reference.

Consider the following questions:

- What was observed during the race?
- By how much did the recorded pump temperature exceed its operating limit?
- Does the report establish a mechanical root cause?

**Important:** Both cars experienced reduced power, but the supplied fuel-pump measurements describe car `01` on lap `46`.

The report establishes the recorded measurements and supports further investigation. It does not establish a mechanical root cause.

## Conclusion: Business Outcome

Engineering Evidence Search shows how Asterion Racing can use Oracle AI Vector Search to retrieve supporting engineering information from prepared lakehouse data.

Oracle AI Vector Search compares the meaning of a natural-language question with stored document passage embeddings.

Engineers can inspect the retrieved passage, identify its source, and verify the original document before using the information in an engineering decision.

For Asterion, this provides a traceable approach to engineering investigations in which recorded observations, supporting evidence, and engineering conclusions remain distinct.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
