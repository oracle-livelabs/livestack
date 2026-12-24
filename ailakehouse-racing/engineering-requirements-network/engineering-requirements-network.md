
# Engineering Requirements Network

## Introduction

**Asterion Racing** engineers need to understand the relationships between engineering designs, required components, inspection activities, qualifications, and test plans.

Reviewing these requirements as isolated records can make it difficult to identify indirect dependencies.

**Oracle Graph** in the **Oracle AI Database** represents engineering entities as vertices and their relationships as directed edges. Graph queries allow applications to retrieve connected engineering information from prepared lakehouse data.

The **Engineering Requirements Network** presents these relationships as an interactive graph.

In this scene, you will explore the requirements associated with Design B, follow engineering dependencies, and verify the required checks against their supporting test plan.

*Asterion video placeholder: Engineering Requirements Network.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Explore engineering relationships using a property graph.
- Identify the components and checks required by a design.
- Follow direct and indirect engineering dependencies.
- Explore incoming and outgoing relationships.
- Verify engineering requirements against a source document.

## Task 1: Open the Engineering Requirements Network

![Asterion screenshot placeholder: Sidebar navigation showing Engineering Requirements Network and the Design dependencies page](images/task-1-open-engineering-requirements-network.png)

Open **Engineering Requirements Network**:

1. In the left sidebar, expand **Serve Data**.
2. Select **Engineering Requirements Network**.
3. Confirm that the page heading is **Design dependencies**.
4. Review the graph and its legend.

The graph contains engineering entities represented using the following visual categories:

- Design
- Component
- Inspection
- Qualification
- Test plan

5. Select **Design B** if it is not already selected.

This page belongs to Serve Data because it presents engineering relationships prepared through the AI Lakehouse.

## Task 2: Inspect the design relationships

![Asterion screenshot placeholder: Design B selected with its outgoing component and inspection relationships](images/task-2-design-b-relationships.png)

Review the relationships associated with Design B:

1. With **Design B** selected, review its outgoing relationships.
2. Locate the **requires part** relationship.
3. Click **Explore BRACKET-B**.
4. Review the component identifier.
5. Click **Explore Design B** to return to the design.
6. Review the two **requires check** relationships.
7. Record the names of the required checks.

The relationship labels describe how each entity is connected to the design.

**Note:** A required component and a required inspection activity represent different engineering requirements.

## Task 3: Follow an indirect engineering dependency

Explore the dependencies associated with mounting inspection:

1. Select **Design B**.
2. Click **Explore Mounting inspection**.
3. Review the relationships associated with Mounting inspection.

![Asterion screenshot placeholder: Mounting inspection selected with its design, qualification, and test plan relationships](images/task-3-mounting-inspection-dependencies.png)

4. Locate the **requires** relationship.
5. Click **Explore Inspection qualification**.
6. Review the selected qualification and its connected relationship.

![Asterion screenshot placeholder: Inspection qualification selected in the engineering graph](images/task-3-inspection-qualification.png)

7. Trace the relationship path from Design B through Mounting inspection to Inspection qualification.

Compare this two-edge dependency with the direct relationship between Design B and Leak test.

The graph makes indirect engineering dependencies visible without requiring engineers to inspect separate records manually.

## Task 4: Explore incoming relationships

![Asterion screenshot placeholder: Inspection qualification showing its incoming relationship from Mounting inspection](images/task-4-incoming-qualification-relationship.png)

Review the dependency from the opposite direction:

1. Select **Inspection qualification**.
2. Read its incoming relationship.
3. Identify the activity that requires this qualification.
4. Click **Explore Mounting inspection**.
5. Click **Explore Design B** to return to the design.

The graph allows engineers to examine a requirement from either connected entity while preserving the original relationship direction.

6. Use **Zoom in** and **Zoom out** to inspect the graph.
7. Click **Reset graph** to restore the original graph view.

**Note:** Zoom changes the display scale. It does not change the number of relationships retrieved from the database.

The application retrieves engineering relationships from the Oracle property graph using a SQL/PGQ `GRAPH_TABLE` query. Selecting entities allows you to explore the returned relationships interactively.

## Task 5: Verify the checks against the test plan

1. Select **Design B**.
2. Click **Explore Mounting inspection**.
3. Locate the **documented in** relationship.
4. Click **Explore TP-B-01**.
5. Review the incoming relationships associated with the selected test plan.

![Asterion screenshot placeholder: TP-B-01 selected with incoming relationships from both required checks](images/task-5-test-plan-relationships.png)

The graph identifies the test plan associated with the required engineering checks.

Verify these requirements against the source document:

6. In the left sidebar, expand **Serve Data**.
7. Select **Engineering Evidence Search**.
8. Enter the following question:

    ```text
    What mounting inspection and leak test are required for a completed Design B kit?
    ```

9. Click **Search**.
10. Review the returned passage and confirm that the source document is `TP-B-01.pdf`.

![Asterion screenshot placeholder: Engineering Evidence Search showing the TP-B-01 passage and source document link](images/task-5-test-plan-evidence-search.png)

11. Click **View Source Document**.
12. Review the test plan and compare its requirements with the graph relationships.

![Asterion screenshot placeholder: TP-B-01 source PDF showing the required inspection activities](images/task-5-verify-source-test-plan.png)

Confirm that each completed Design B kit requires a mounting inspection and a leak test before human engineering release.

**Important:** The graph identifies required activities and their dependencies. The test plan documents those requirements. Neither establishes that a specific kit has passed inspection.

Actual inspection results are required before final engineering release.

## Conclusion: Business Outcome

The Engineering Requirements Network shows how Asterion Racing can use connected engineering data to understand design requirements and dependencies.

Oracle Graph represents components, inspection activities, qualifications, and test plans as connected entities within the Oracle AI Database.

Engineers can explore direct and indirect relationships, identify prerequisite activities, and verify requirements against supporting engineering documents.

For Asterion, this provides a traceable way to understand engineering dependencies and distinguish required activities from verified inspection outcomes.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
