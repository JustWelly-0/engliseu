# Design System Specification: Liquid Intelligence

## 1. Overview & Creative North Star: "The Ethereal Tutor"
This design system rejects the "educational dashboard" aesthetic in favor of a premium, high-end editorial experience. The Creative North Star is **The Ethereal Tutor**: a digital environment that feels less like a software application and more like a series of suspended glass layers. 

To achieve a signature look for an English learning app, we move away from rigid, boxy grids. We use **intentional asymmetry**—such as off-center headline alignments and overlapping glass cards—to create a sense of organic flow. The goal is to reduce "learning anxiety" for non-technical users by replacing dense UI chrome with breathing room and tactile depth.

---

## 2. Colors & Surface Philosophy
The palette is rooted in deep obsidian tones and "Liquid Glass" transparency.

### Surface Hierarchy & Nesting
We do not use lines to define space. We use **Tonal Stacking**.
- **Base Layer:** `surface` (#10131a). The infinite dark canvas.
- **Sectional Layer:** `surface_container_low` (#191c22). Use this for large logical groupings.
- **Interactive Layer:** `surface_container` (#1d2026). The primary "home" for content.
- **Elevation Layer:** `surface_container_high` (#272a31). Used for elements that need to feel "closer" to the user.

### The "No-Line" Rule
**Strict Prohibition:** 1px solid, high-contrast borders are forbidden for sectioning. 
- Boundaries must be defined solely through background color shifts. 
- Example: A vocabulary list (`surface_container_low`) should sit directly on the `surface` background without a stroke. Separation is achieved through the subtle shift in value.

### The "Glass & Gradient" Rule
Floating elements (AI assistants, Modals) must use **Glassmorphism**:
- **Fill:** `surface_variant` at 40-60% opacity.
- **Blur:** 20px - 40px backdrop-filter.
- **Signature Gradient:** For AI-driven feedback, use a linear gradient from `primary` (#c0c1ff) to `secondary` (#bdc2ff) at a 45-degree angle to create a "liquid light" effect.

---

## 3. Typography: Editorial Clarity
We use **Inter** exclusively. The hierarchy is designed to feel like a high-end magazine.

- **Display (Large/Medium):** Use for "Word of the Day" or Progress Milestones. These should have `-2%` letter spacing to feel "locked" and authoritative.
- **Headline (Small/Medium):** Used for lesson titles. Use `headline-md` (1.75rem) to provide a clear entry point into content.
- **Body (Large):** All learning content (definitions, example sentences) must use `body-lg` (1rem). Never go smaller for core educational text to ensure accessibility for non-technical users.
- **Label (Medium):** Use `label-md` (0.75rem) in all-caps with `+5%` letter spacing for "Meta" information like "COMPLETED" or "LEVEL 1."

---

## 4. Elevation & Depth: The Layering Principle
Depth in this system is a physical property, not a visual decoration.

- **The Ghost Border:** If a container requires a border for accessibility, use `outline_variant` (#464554) at **15% opacity**. This creates a "hairline glass" effect that caught light might produce.
- **Ambient Shadows:** For floating glass cards, use an extra-diffused shadow:
  - `box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);`
  - The shadow must feel like an occlusion of light, not a black smudge.
- **Transitioning Depth:** When a user interacts with a card, transition its background from `surface_container` to `surface_bright`. This "glow" feel is more premium than a traditional "lift" shadow.

---

## 5. Components

### Cards
- **Radius:** `lg` (2rem / ~28px) or `xl` (3rem) for hero containers.
- **Separation:** Forbid dividers. Use `spacing.8` (2.75rem) to separate list items within a card.
- **Vibe:** Semi-transparent backgrounds with `backdrop-blur` to allow the "liquid" background colors to peek through.

### Buttons
- **Primary:** Use `primary_container` (#8083ff). No border. High-contrast text using `on_primary_container`.
- **Secondary (The Glass Button):** `surface_variant` at 20% opacity with a `Ghost Border`.
- **States:** On press, apply a `1.1x` scale and increase backdrop-blur.

### AI Feedback Chips (Edge Blue/Purple)
- Use `secondary_container` (#2f3aa3) with a subtle pulse animation using the `secondary` (#bdc2ff) glow. This signals the AI is "thinking."

### Input Fields
- Avoid the "box" look. Use a `surface_container_lowest` background with a `Ghost Border` that transitions to a `primary` (#c0c1ff) 1px border only when focused.

### Progress Indicators
- Instead of a thin line, use a wide, "Liquid" bar. The background is `surface_container_highest`, and the fill is a gradient of `primary` to `secondary`.

---

## 6. Do’s and Don’ts

### Do:
- **Use Asymmetric Whitespace:** Give headlines more "Top" padding than "Bottom" padding to create an editorial feel.
- **Embrace Transparency:** Stack layers of glass to create complex, interesting dark-mode depths.
- **Use Large Radii:** Ensure all interactive elements feel "soft" to the touch (28px radius).

### Don’t:
- **Don't use Dividers:** Never use a horizontal line to separate content. Use the `spacing.6` (2rem) gap.
- **Don't use Pure Black:** Always use `surface` (#10131a) to maintain the "liquid" ink-like depth.
- **Don't use Standard Shadows:** Avoid CSS defaults. If it doesn't look like a soft ambient occlusion, it's too heavy.
- **Don't Overcrowd:** If a screen feels busy, increase the spacing tokens (jump from `spacing.4` to `spacing.10`). In this system, space is luxury.