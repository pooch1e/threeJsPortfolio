# Design and motion audit

A pass over every page, using Emil Kowalski's motion rules (animate only when it is rare enough and has a purpose) and a general design review. The splash, signup and index pages were rebuilt on this branch. Everything under "Suggested next" is a finding only; nothing there has been changed.

## What changed: one field, nine sketches

**Idea.** The site's pixel typeface (OffBit) already looks like a dot matrix, so the page behind it became one. The field redraws itself as a sketch of whichever experiment you point at, so the interaction also tells you what you are about to open.

| Before | After | Why |
| --- | --- | --- |
| `/` was a login form | Title and "Continue as Guest" come first, login below | Most visitors want to look around, not sign in |
| Index was a static two-column list | One column beside a live field that previews each entry | Hovering now gives information, not just a colour change |
| Nothing responded to the cursor | The cursor leaves a trail of heat; a click sends out a ripple | Rewards playing with it, without getting in the way of the form |
| Experiments were `<button>`s | Real links that still play the page transition | Open in a new tab works, and crawlers can follow them |
| Labels were 12px indigo on grey | Labels use the dark text colour | Indigo on this grey is too low-contrast at that size |
| White text on orange buttons | Dark text on orange | Same reason |

**How it behaves**

- Each cell eases to its target at its own rate, so moving quickly down the list redirects the drawing instead of restarting it.
- Reduced motion: each sketch is a still, with no cycling, trail or ripple. Hover and focus still change the sketch.
- Keyboard focus previews an entry exactly as hover does.
- Touch has no hover, so the field cycles by itself and scrolls away with the page.
- It is a plain 2D canvas with no Three.js, stepped at 30fps.

**Adding an experiment:** add a function to `src/components/field/patterns.js` under its slug. A test fails if an experiment has no sketch.

## Suggested next

Ordered by impact.

| # | Location | Today | Suggestion |
| --- | --- | --- | --- |
| 1 | `src/components/ShaderSwitchListButton.jsx` | The list items are `<li onClick>`, so the shader menu can't be used from a keyboard | Put a `<button>` inside each item, and close the menu on Escape |
| 2 | `src/components/admin/AdminUserTable.jsx` | A row opens a user by click only | Make the name a link; keep the row click as an extra |
| 3 | `src/components/UserDropdown.jsx` | Doesn't close on Escape; its trigger has only a `title`; the dark grey panel belongs to no theme on the site | Handle Escape, add an `aria-label`, and use the site's colour tokens |
| 4 | `src/components/admin/ConfirmDialog.jsx` | Focus stays behind the dialog when it opens | Use a native `<dialog>`, which handles focus and Escape |
| 5 | `src/components/ErrorMessage.jsx` | `text-red-400` at 12px on the grey background is hard to read | Add a darker error colour token |
| 6 | `src/pages/admin/AdminUserDetailPage.jsx` | "Saved." appears instantly and never clears | Fade in over 150ms with `--ease-out`; clear it on the next edit |

## Considered and left alone

- **Scroll or stagger entrance on the index.** Rejected on frequency: people return here after every experiment, and it would delay the list each time.
- **Animated admin table rows or pagination.** Rejected on function: this is data someone is reading.
- **Smoother text cursor or magnetic buttons on the form.** Rejected on purpose: it makes the form harder to use.
- **The pixel page transition.** Already right for how often it is seen.
