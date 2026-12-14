# Site content

Everything the site says about you comes from the JSON files in this folder. The 3D
realms, the terminal and the plain résumé page (`/resume`) are all built from them, so you
never need to touch the rendering code to change your resume.

| File                  | Shows up in                                     |
| --------------------- | ----------------------------------------------- |
| `profile.json`        | The Cortex (`cd about`)                         |
| `metrics.json`        | The big numbers on the plain résumé only        |
| `distributed.json`    | Distributed systems work (résumé, terminal)     |
| `expertise.json`      | Core expertise (résumé, terminal)               |
| `education.json`      | The Cortex, under the profile                   |
| `certifications.json` | The Cortex                                      |
| `publications.json`   | The Cortex                                      |
| `awards.json`         | The Cortex                                      |
| `experience.json`     | The Archive (`cd experience`), one plaque a job |
| `projects.json`       | The Foundry (`cd projects`)                     |
| `skills.json`         | The Helix (`cd skills`), one level a category   |
| `contact.json`        | The Signal (`cd contact`)                       |

## Editing

- **Add** something by copying an entry and changing it. For example, a new award:

    ```json
    { "title": "Hackathon Winner", "detail": "2026" }
    ```

    A new skill is one more string in a category's `items`; a new category is one more
    object in `skills.json`.

- **Order** is what you see: put the strongest, or newest, first.
- **Hide** an entry without deleting it by adding `"hidden": true`.
- **Check** your edit with `pnpm test`. It names the file, entry and field if something
  is misspelled, missing, too long, or uses a character the 3D font cannot draw. The dev
  server shows the same message.

## 3D space is limited

The terminal prints everything. The 3D realms show only what stays readable:

| Section                                         | Shown in 3D                       |
| ----------------------------------------------- | --------------------------------- |
| Jobs                                            | all; `highlights` (up to 3) only  |
| Skills                                          | `label`, and 8 short ones a level |
| `summary`, `more` on a job                      | terminal only                     |
| Projects                                        | the first 4                       |
| Education, certifications, publications, awards | the first 3 of each               |

Text that appears in 3D has a length limit (the check tells you what it is). Plain
quotes and hyphens only: no curly quotes or long dashes.

## Privacy

This folder is published with the site. Don't add a phone number, street address or
anything else you would not put on a public page. `resume.pdf` in the project root is
ignored by git.
