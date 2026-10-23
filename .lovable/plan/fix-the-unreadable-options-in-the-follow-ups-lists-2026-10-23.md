# Fix the unreadable options in the Follow-ups lists

In the Follow-ups message model list, the options show up as light text on a white background, so they can't be read.

## What changes
- Every dropdown list in the admin (message model, client, default model, and any other) opens with a dark background and light text, matching the panel. The highlighted option stays blue.

## Technical details
- `src/styles.css`: add a global rule for `select option` / `optgroup` using `bg-popover` and `text-popover-foreground` tokens, so it works for every native select, not just this one.
- `FollowUpsTab.tsx` line 927: add `bg-popover` to the options for consistency.
