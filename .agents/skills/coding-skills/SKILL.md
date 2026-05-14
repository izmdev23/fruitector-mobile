---
name: coding-skills
description: Describe what this skill does and when to use it. Include keywords that help agents identify relevant tasks.
---

<!-- Tip: Use /create-skill in chat to generate content with agent assistance -->

- always think of reusability
- reuse components as long as possible
- maintain one single source of truth
- keep the code short and simple. do not overengineer algorithms and implementations
- primary key id must use uuid v7
- i didnt specify all functionalities of the features. analyze the endpoints and features to determine the lacking properties and implement it yourself.
- do not break down each algorithm into hundreds of files. keep it modular but dont break down too much. just keep it simple.
- use the dedicated Colors for theming located inside constants/themes.ts
- do not use emojis. create a config file where i can put the paths to the svg icons in there. the app will use the config file to get the icons.