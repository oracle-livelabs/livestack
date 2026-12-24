
# Racing Operations Agents

## Introduction

**Asterion Racing** engineers have reviewed the available engineering evidence and compared the prepared cooling-design simulations.

Once a design recommendation has been established, procurement and assembly teams need to identify the required component and the physical checks associated with that design.

**Oracle Select AI Agent** in the **Oracle AI Database** enables agents to use registered tools to retrieve information from prepared lakehouse data.

The **Engineering Sourcing Assistant** uses a registered engineering requirements tool to retrieve the required component, inspection activities, and supporting test-plan reference.

In this scene, you will submit a sourcing question, review the agent's response, and inspect the recorded tool execution behind its recommendation.

*Asterion video placeholder: Racing Operations Agents.*

Estimated Time: **10 minutes**

### Prerequisites

**Important:** Complete [Ask Your Data](?lab=ask-your-data) and establish your engineering design recommendation before starting this exercise.

### Objectives

In this scene, you will:

- Review the Oracle Select AI Agent runtime.
- Submit an engineering sourcing question.
- Identify the required component and inspection activities.
- Inspect the recorded tool input and output.
- Verify engineering requirements against their source documents.
- Distinguish sourcing approval from final engineering release.

## Task 1: Open Racing Operations Agents

![Asterion screenshot placeholder: Sidebar navigation showing Serve AI and Racing Operations Agents](images/task-1-open-racing-operations-agents.png)

Open **Racing Operations Agents**:

1. In the left sidebar, expand **Serve AI**.
2. Select **Racing Operations Agents**.
3. Confirm that the page heading is **Engineering Sourcing Assistant**.
4. Review the runtime information:

    - Provider
    - Model
    - Service

5. Confirm that **Service** displays **Oracle Select AI Agent**.

![Asterion screenshot placeholder: Engineering Sourcing Assistant showing the ready Oracle Select AI Agent runtime](images/task-1-select-ai-agent-runtime.png)

If the application displays **Checking Oracle Select AI Agent**, wait for the readiness check to complete.

Have your recommended design and supporting simulation identifiers available before continuing.

This page belongs to Serve AI because it uses an agent and registered database tools to retrieve engineering requirements from prepared lakehouse data.

## Task 2: Review the sourcing task options

![Asterion screenshot placeholder: Sourcing and inspection brief showing Procurement handoff and Inspection planning](images/task-2-review-sourcing-task-options.png)

Review the available tasks under **Sourcing and inspection brief**:

| Task | Purpose |
| --- | --- |
| Procurement handoff | Identify the specified component and inspection obligations |
| Inspection planning | Prepare a receiving checklist with the required checks and test-plan references |

1. Locate **Procurement handoff**.
2. Click **Use task**.
3. Review the prepared question in the **Request engineering requirements** field.
4. Confirm that the design in the question matches your recommendation from the simulation comparison.

The prepared tasks provide starting points for retrieving engineering requirements.

You can also enter your own engineering sourcing question.

## Task 3: Ask for the required component and checks

Use the prepared question or enter the following request, replacing the bracketed text with your recommended design:

```text
For Design [design], identify the required part,
each inspection required for a completed kit,
and the test plan for each inspection.
```

![Asterion screenshot placeholder: Engineering sourcing question populated in the Request engineering requirements field](images/task-3-engineering-sourcing-question.png)

1. Click **Send**.
2. Wait for the agent response.
3. Confirm that the response identifies **Engineering Sourcing Team** and displays **SELECT AI AGENT**.
4. Review **Agent recommendation**.

![Asterion screenshot placeholder: Engineering Sourcing Team response showing the agent recommendation](images/task-3-agent-recommendation.png)

5. Record the component identifier, required inspections, and test-plan reference.
6. Review **Required checks for sourcing**, if displayed.

![Asterion screenshot placeholder: Required checks for sourcing table showing the recorded engineering requirements](images/task-3-required-sourcing-checks.png)

The agent uses a registered engineering requirements tool to retrieve records associated with the requested design.

For Design B, the expected requirements are:

| Component | Required inspection | Test plan |
| --- | --- | --- |
| BRACKET-B | Leak test | TP-B-01 |
| BRACKET-B | Mounting inspection | TP-B-01 |

The wording of the agent's response may vary. Verify the requirements against the recorded tool output in the next task.

**Note:** The agent retrieves requirements for the selected design. It does not independently perform the simulation comparison or authorize engineering release.

## Task 4: Review the recorded agent action

Verify the tool execution associated with your question:

1. Locate **View recorded agent action #** below the agent response.
2. Click the numbered action link.

![Asterion screenshot placeholder: Agent response showing the link to its recorded action](images/task-4-view-recorded-agent-action.png)

3. Locate the selected action under **Recent Agent Actions**.
4. Review **Recorded tool execution**.
5. Confirm that the recorded tool is:

    ```text
    ENGINEERING_REQUIREMENTS_TOOL
    ```

6. Review **Recorded input** and confirm that it identifies the requested design.
7. Review **Recorded output** and compare the returned component, inspection activities, and test-plan references with the agent response.

![Asterion screenshot placeholder: Recorded engineering requirements tool showing its input and output](images/task-4-recorded-tool-execution.png)

8. Review the available execution timestamps and team execution state.

The recorded tool execution provides evidence of the database lookup behind the agent's response.

**Important:** A generated answer, a SELECT AI AGENT indicator, or an application action number alone does not establish that the expected tool executed.

If the recorded action or tool execution details are unavailable, the tool execution cannot be independently verified from the application.

A completed agent action indicates completion of the agent interaction. It does not indicate that procurement or physical inspection has been completed.

## Task 5: Verify the engineering requirements

Compare the retrieved requirements with the original engineering documents.

1. In the left sidebar, expand **Serve Data**.
2. Select **Engineering Evidence Search**.
3. Enter the following question:

    ```text
    What does SPEC-B say about engineering approval
    for Design B sourcing?
    ```

4. Click **Search**.
5. Confirm that the returned source is `SPEC-B.pdf`.
6. Click **View Source Document ↗**.

![Asterion screenshot placeholder: SPEC-B source document showing the engineering sourcing approval](images/task-5-verify-sourcing-approval.png)

7. Review engineering approval `EC-204` and identify what the approval permits.
8. Return to **Engineering Evidence Search**.
9. Enter the following question:

    ```text
    What inspections does TP-B-01 require
    for each completed Design B kit?
    ```

10. Click **Search**.
11. Confirm that the returned source is `TP-B-01.pdf`.
12. Click **View Source Document ↗**.

![Asterion screenshot placeholder: TP-B-01 source document showing the required physical inspections](images/task-5-verify-test-plan.png)

13. Compare the test-plan requirements with the agent's recorded tool output.

If a different document is returned, refine the question and verify the source before continuing.

Engineering approval `EC-204` authorizes Design B for sourcing. Each completed kit still requires the physical checks documented in `TP-B-01`.

**Important:** The agent identifies the required component and inspection activities. It does not perform the physical inspections or certify their results.

Final engineering release requires actual inspection evidence and human engineering approval.

## Conclusion: Business Outcome

Racing Operations Agents shows how Asterion Racing can use Oracle Select AI Agent and registered database tools to retrieve engineering requirements from prepared lakehouse data.

The Engineering Sourcing Assistant connects a selected design with its required component, inspection activities, and test-plan reference.

Recorded tool execution allows engineers to inspect the input and output behind the agent's response. Original engineering documents provide independent verification of the requirements.

For Asterion, this supports a traceable handoff between engineering, procurement, and assembly while preserving the human responsibility for final engineering release.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
