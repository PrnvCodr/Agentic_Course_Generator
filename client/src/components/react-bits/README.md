# React Bits components

These are the official JavaScript and CSS variants from [React Bits](https://reactbits.dev/get-started/installation). The original set was copied from [DavidHDev/react-bits at 249231e](https://github.com/DavidHDev/react-bits/tree/249231e58bac4a16e209634509ace340beab6e6e/src/content). The upstream [MIT + Commons Clause notice](LICENSE.md) applies to these files.

The components use this repository’s existing Framer Motion runtime. App-level styles supply the Text-to-Learn palette. Staggered Menu has inert closed navigation and Escape handling. Animated List supports passive timeline semantics and explicit list labels. ESLint excludes this vendored source directory. Application wrappers and usages are linted normally.

[Crystalized Ball](https://www.reactbits.dev/animations/crystalized-ball) uses the supplied JavaScript and CSS source and OGL. Local changes cap rendering resolution and let the hero show its static fallback when WebGL is unavailable or the context is lost.

[Glitch Text](https://reactbits.dev/text-animations/glitch-text) uses the supplied JavaScript and CSS source. The root uses an inline element for heading markup and observes changes to the browser motion preference.

Circular Carousel uses the supplied JavaScript and CSS source with custom card rendering and explicit navigation controls for the landing page features.

Accordion Gallery uses the supplied JavaScript and CSS source with keyboard navigation, reduced-motion support and responsive orientation for the course workflow.

Gooey Nav uses the supplied JavaScript and CSS source with a fallback for unavailable WebGL and live updates to the browser motion preference.

PromptBar uses the supplied JavaScript and CSS source with controlled drafts, Text-to-Learn theme colors and the existing Framer Motion runtime.
