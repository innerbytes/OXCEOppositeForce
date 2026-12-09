This is OXCE Opposite Force Map Editor
It is designed to view and edit maps metadata, like spawn points in WYSIWYG manner.

Please do not change the `AGENTS.md` file, unless user explicitly asks to do so.

## Code design

Prefer JavaScript modules and functions for organizing code. Use classes when several instances with separate state are needed, or when a specific design pattern requires them.

Avoid exporting of any entities that are not used in the production code. Using in tests should not be a reason to export an entity. All tests must be black boxed and rely only on the public API of the modules.

Module entities order:
- import statements
- private value constants that are subject to user change (like strings, numbers, booleans, ids, etc)
- internal state (var, let variables), if any
- exported entities (constants, then functions, then objects, then classes)
- private entities

## Architecture

- It's very important to follow the architecture and dependency rules strictly. Always follow the architecture and dependency rules in `architecture.md`
- If the task you are working on requires any changes in architecture, stop and ask, instead of making hacky code just to fit the current architecture.
- You are not allowed to put any feature-specific data into architecture.md files. Those files should stay feature-agnostic and only describe the overall architecture and dependency rules. Neutral, feature-agnostic examples are allowed.

## Visuals

- Follow all the web design best practices, including responsive layouts, accessibility, and performance optimization.
- Any responsive design should be done using CSS media queries and flexible layouts. JavaScript usage for this goal should be minimal and only when the layout cannot be achieved with CSS alone.
- The movement/animation in the project should be always framerate independent, ensuring consistent behavior regardless of the performance of the device.

## Accessibility

- Follow the best keyboard navigation accessibility practices, ensuring that all interactive elements can be accessed and operated using the keyboard alone.
- The impaired vision and other accessibility is nice to have, but is not a top priority compared to keyboard navigation.

## README file

The `README.md` file should provide the following: 
- short section about the purpose of the map editor, where it loads data from, where it saves the data. 
- Run and test instructions
- Keep the readme file up to date, short and concise, focus on experienced user / developers who are familiar with the map editor.

Do not include:
- The readme is about usage only. Never leak any implementation details or internal logic in the `README.md` file.
- Do not include any concrete features of the map editor, help how to use it, hot keys, etc. All this help should be part of editor UI, not the README file.

## References

- When needing to impement editor related logic, you can refer to `paths.yml` : `MapViewer` path to check the actual C# source code of the legacy map viewer.

## Test structure and requirements

- Keep unit tests beside the module they test, using matching names such as `module.js` and `module.test.js` (or `Component.jsx` and `Component.test.jsx`).
- Use the `tests/` folder for integration and end-to-end tests that exercise several modules together.
- Keep unit and integration tests fast, avoid slow tests that can hinder development speed.
- End-to-end tests can be slower, but limit the coverage if them to happy path scenarios. Prefer fast unit tests for regression testing.
