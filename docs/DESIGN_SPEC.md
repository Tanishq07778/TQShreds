# TQ Shreds — Design Constitution

## Design thesis
**Minimalism + creative UI.**

TQ Shreds should feel like a polished Dragon Ball fitness journal: energetic, expressive, colorful, tactile, and playful without becoming visually noisy.

## Visual language
- Dragon Ball-inspired
- anime/game-like energy
- strong composition
- typography-led where appropriate
- expressive character moments
- asymmetric layouts are allowed
- whitespace is intentional
- color is contextual rather than decorative noise

Suggested world palette:
- sky blue
- orange
- yellow
- cream/beige
- green
- aqua
- red
- black
- supporting neutrals

Do not require every screen to use every color.

## Typography
Brand/display headings should strongly evoke the Dragon Ball Z title style.

Functional UI must use a highly readable typeface with clear numeric glyphs. Display typography must never compromise workout/nutrition readability.

## Shapes
Use a restrained radius language. Avoid turning every element into a floating pill or rounded card.

Prefer:
- flat sections
- strong dividers
- selective containers
- clear hierarchy
- occasional expressive shapes

## Cards
Cards are a tool, not the default layout primitive.

Never build:
`screen → card → card → card → tiny card`

## Color
Use color to communicate:
- action
- state
- progress
- category
- character energy

Do not use gradients merely because they look AI-generated.

## Character art
Character art should feel integrated into the interface rather than pasted onto it.

Use character moments for emotional feedback, not as permanent visual clutter.

## Motion
Target:
- fast
- energetic
- tactile
- responsive
- game-like

Examples:
- set completion → scale/check/haptic
- PR → short energy burst + character reaction
- date navigation → directional transition
- food add → natural insertion
- numbers → smooth interpolation
- workout completion → short celebration

Avoid:
- slow floating transitions
- unnecessary parallax
- long blocking animations
- animation that delays input

## Accessibility
Even with an expressive visual style:
- readable text
- sufficient contrast
- usable touch targets
- meaningful labels
- reduced-motion accommodation where practical
- no essential information conveyed by color alone
