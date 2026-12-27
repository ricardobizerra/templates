# Glossary

Canonical ubiquitous language for this repository. Keep entries free of file paths and implementation details.

- **Harness** _(avoid: boilerplate, scaffolding)_ — The stack-agnostic engineering, verification, git, CI, Software Factory, and agentic layer inherited by every generated project.
- **Stack** _(avoid: framework template)_ — A single-runtime application baseline with its own containerization, lint/format, test, and architecture-check contract.
- **Overlay** _(avoid: plugin, variant folder)_ — A mutually exclusive choice along one axis inside a Stack.
- **Module** _(avoid: add-on, extra)_ — An optional cross-cutting capability that composes across Stacks.
- **Composition** _(avoid: layout)_ — The repository topology combining zero or one web Stack and zero, one, or more backend Stacks.
