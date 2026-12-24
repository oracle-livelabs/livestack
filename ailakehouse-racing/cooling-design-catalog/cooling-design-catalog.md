
# Engineering Component Catalog

## Introduction

**Asterion Racing** engineers and procurement teams need a consistent way to identify components, review their engineering descriptions, and determine inventory availability.

The **Engineering Component Catalog** provides a curated component data product prepared through the **AI Lakehouse**.

The **Oracle AI Database** brings component identifiers, categories, descriptions, inventory, and engineering signals together in one operational view.

In this scene, you will search the component catalog, verify a mounting bracket by its engineering designation and catalog SKU, and review its availability across engineering facilities.

*Asterion video placeholder: Engineering Component Catalog.*

Estimated Time: **5 minutes**

### Objectives

In this scene, you will:

- Review the curated engineering component catalog.
- Search and filter components by name, SKU, and category.
- Verify a component's engineering designation and catalog SKU.
- Review component inventory and available quantities by location.
- See how curated component data supports engineering and procurement.

## Task 1: Open the Engineering Component Catalog

![Asterion screenshot placeholder: Sidebar navigation showing Serve Data and Engineering Component Catalog](images/task-1-open-engineering-component-catalog.png)

Open **Engineering Component Catalog**:

1. In the left sidebar, expand **Serve Data**.
2. Select **Engineering Component Catalog**.
3. Confirm that the page title is **Engineering Component Catalog**.

The catalog belongs to Serve Data because it presents curated component data prepared for operational use.

## Task 2: Review the curated component catalog

![Asterion screenshot placeholder: Engineering Component Catalog showing summary cards, categories, and component table](images/task-2-review-component-catalog.png)

Review the component catalog:

1. Review the summary cards:

    - **Catalog components**
    - **Categories**
    - **Source**

2. Review the available component categories.
3. Review the component table and its columns:

    - Component
    - SKU
    - Category
    - Brand
    - On-hand units
    - Signals · latest 7 data days

4. Select **Pump Mounting** from the category list.
5. Review the filtered component records.

![Asterion screenshot placeholder: Component catalog filtered by Pump Mounting](images/task-2-pump-mounting-category.png)

The catalog gives engineering and procurement teams a shared reference for component identifiers and operational inventory information.

## Task 3: Search and verify a component

Search for mounting hardware:

1. In the search field, enter:

    ```text
    bracket
    ```

2. Click **Search**.
3. Locate **Velocityworks BRACKET-B**.

![Asterion screenshot placeholder: Component catalog search results showing Velocityworks BRACKET-B](images/task-3-search-bracket.png)

4. Review its engineering designation, SKU, category, and on-hand units.
5. Confirm that the catalog SKU is:

    ```text
    SKU-100001
    ```

6. Replace the search term with `SKU-100001`.
7. Click **Search** and confirm that the same component is returned.

![Asterion screenshot placeholder: SKU search returning the BRACKET-B component record](images/task-3-verify-component-sku.png)

The engineering designation identifies the part, while the catalog SKU identifies its corresponding procurement record.

**Note:** Catalog search uses case-insensitive text matching against component names, SKUs, categories, and brands. Semantic search by engineering intent is covered in Engineering Component Discovery.

## Task 4: Review component details and inventory

1. Select **Velocityworks BRACKET-B** from the component table.
2. Review the **Engineering Component Detail** panel.
3. Review the component image, SKU, category, and engineering description.

![Asterion screenshot placeholder: Engineering Component Detail showing BRACKET-B and its engineering description](images/task-4-bracket-component-detail.png)

4. Locate **Inventory by Location**.
5. Find the **Engineering and Assembly** facility.
6. Review its on-hand, reserved, and available quantities.

![Asterion screenshot placeholder: BRACKET-B inventory by location showing on-hand, reserved, and available quantities](images/task-4-component-inventory-by-location.png)

7. Confirm that the available quantity represents:

    ```text
    Available units = On-hand units - Reserved units
    ```

8. Review the inventory quantities at another facility, if available.
9. Review **Linked engineering signals · all dates (top five)**.

![Asterion screenshot placeholder: Linked engineering signals associated with the selected component](images/task-4-linked-engineering-signals.png)

The component detail brings engineering descriptions, inventory balances, and related operational signals together.

**Note:** Inventory quantities and signal counts may change after data refreshes. The catalog table reports recent signals, while the detail panel displays selected linked signals across all dates.

Inventory availability does not establish that a component has passed inspection or received engineering release.

## Conclusion: Business Outcome

The Engineering Component Catalog gives Asterion Racing a shared reference for engineering components and procurement identifiers.

Bronze captures source component and inventory records. Silver standardizes component identifiers and relationships. Gold provides curated component data for operational use.

The catalog allows engineering and procurement teams to verify component identities, review engineering descriptions, and compare available inventory across facilities.

For Asterion, this helps teams identify the correct procurement item and assess its availability using consistent data.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
