
# Engineering Component Discovery

## Introduction

**Asterion Racing** engineers may know what a component needs to do before knowing its engineering designation or catalog SKU.

Traditional catalog searches require users to know a component name, identifier, or category. Semantic and visual search provide additional ways to discover relevant components.

**Oracle AI Vector Search** in the **Oracle AI Database** compares vector embeddings to identify components with similar engineering descriptions or visual characteristics.

The **Engineering Component Discovery** experience uses prepared component descriptions, images, and inventory data from the **AI Lakehouse**.

In this scene, you will search for a component by engineering function, optionally search using a reference image, and verify the resulting component identity.

*Asterion video placeholder: Engineering Component Discovery.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Search for components using natural-language descriptions.
- Review component candidates ranked using vector similarity.
- Find visually similar components using a reference image.
- Verify a component's engineering designation and catalog SKU.
- Understand the difference between component discovery and engineering compatibility.

## Task 1: Open Engineering Component Discovery

![Asterion screenshot placeholder: Sidebar navigation showing Serve AI and Engineering Component Discovery](images/task-1-open-engineering-component-discovery.png)

Open **Engineering Component Discovery**:

1. In the left sidebar, expand **Serve AI**.
2. Select **Engineering Component Discovery**.
3. Confirm that the page title is **Engineering Component Discovery**.
4. Review the two available search areas:

    - **Semantic search**
    - **Visual Search**

5. Review the **Illustrated components** results.

![Asterion screenshot placeholder: Engineering Component Discovery showing semantic search, visual search, and illustrated components](images/task-1-review-discovery-page.png)

This page belongs to Serve AI because it uses vector embeddings and similarity search to help engineers discover components from prepared lakehouse data.

## Task 2: Search by engineering intent

Under **Find engineering parts by function**, search for a component without entering its catalog SKU.

1. Select the suggested search:

    ```text
    Find the revised mounting bracket for the Design B assembly
    ```

2. Wait for the ranked results.

![Asterion screenshot placeholder: Semantic search results for the revised Design B mounting bracket](images/task-2-semantic-component-search.png)

3. Review the returned component cards.
4. Locate **Velocityworks BRACKET-B**.
5. Review its component name, SKU, category, engineering description, and **Text cosine similarity**.

![Asterion screenshot placeholder: BRACKET-B result card showing SKU, engineering description, and text cosine similarity](images/task-2-bracket-semantic-result.png)

6. Review the description and identify why the component is relevant to the engineering requirement.

Oracle AI Vector Search compares the question embedding with stored component description embeddings using cosine distance.

The application uses in-database embeddings for prepared component descriptions and a separate embedding service for the submitted search text. Oracle AI Database performs the vector similarity comparison.

7. Try another suggested search:

    ```text
    Measure pump temperature with a probe during a test run
    ```

8. Review the returned candidates and locate **Trailforge Pump Temperature Probe**, if present.

![Asterion screenshot placeholder: Semantic search results for a pump temperature probe](images/task-2-temperature-probe-search.png)

The search allows engineers to describe a component's intended function without knowing its exact name or SKU.

**Note:** The similarity score helps identify relevant candidates. It does not establish engineering compatibility or inspection status.

## Task 3: Search with a reference image (Optional)

Under **Find components by photograph**, use visual search to identify components with similar imagery.

1. Click **Illustrated components**.
2. Locate the illustrated card for **Velocityworks BRACKET-B**.
3. Confirm that its SKU is `SKU-100001`.
4. Click **Try a sample image** on the component card.

![Asterion screenshot placeholder: BRACKET-B illustrative demonstration image and Try a sample image control](images/task-3-bracket-reference-image.png)

5. Review the results under **Visual matches for uploaded image**.
6. Compare the component images, names, SKUs, and **Image cosine similarity** scores.

![Asterion screenshot placeholder: Visual search results showing similar components and image cosine similarity](images/task-3-visual-component-matches.png)

7. Locate the component with SKU `SKU-100001`, if returned.

Alternatively, use your own reference image:

1. Click **Upload JPG or PNG**.
2. Select a suitable component image that you have permission to use.
3. Review the uploaded image preview.
4. Click **Find Similar**.

Visual search uses image embeddings generated by an embedding service. Oracle AI Database compares the submitted image embedding with stored component image embeddings using vector similarity.

**Note:** The supplied component images are illustrative demonstration images. Visual similarity does not establish physical dimensions, mounting compatibility, or engineering approval.

If registered images are unavailable, continue to the next task using the semantic search results.

## Task 4: Verify the component identity

Return to the semantic search for the revised Design B mounting bracket.

1. Under **Find engineering parts by function**, select:

    ```text
    Find the revised mounting bracket for the Design B assembly
    ```

2. Locate the **Velocityworks BRACKET-B** result card.
3. Verify the following component information:

    | Field | Expected value |
    | --- | --- |
    | Engineering designation | BRACKET-B |
    | Catalog SKU | SKU-100001 |
    | Component | Velocityworks BRACKET-B |
    | Category | Pump Mounting |

![Asterion screenshot placeholder: Verified BRACKET-B component card showing its engineering designation, catalog SKU, and category](images/task-4-verify-component-identity.png)

4. Review the engineering description.
5. If you completed visual search, compare the component identity returned by both search methods.
6. Review the reported on-hand quantity, if available.

The engineering designation identifies the part, while the catalog SKU identifies its procurement record.

For additional component details and inventory availability by facility, open [Engineering Component Catalog](?lab=cooling-design-catalog).

**Important:** Semantic and visual search help engineers discover candidate components. The controlled engineering specification establishes the design requirement, and the catalog provides the corresponding component record.

Actual inspection evidence is required before final engineering release.

## Conclusion: Business Outcome

Engineering Component Discovery shows how Asterion Racing can use Oracle AI Vector Search to find components through natural-language descriptions and reference images.

Prepared component descriptions and image embeddings allow engineers to discover relevant candidates without knowing exact catalog identifiers.

Engineers can then verify the component designation and SKU using curated catalog information.

For Asterion, this shortens the path from an engineering requirement to component identification while preserving the distinction between discovery, compatibility, and verified engineering approval.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
