# .eos index

> Load this when you look for a file in `.eos/`: one line per child. Search all `INDEX.md` files before walking down.

- [README.md](README.md): what `.eos/` is, where run records go, what needs a review. Read it first.
- [project.yaml](project.yaml): the project's id, mode, tracker prefixes and safety fields.
- [knowledge/](knowledge/INDEX.md): what the team has learned about this project; descend when a question is about this project's facts.
- [method/](method/INDEX.md): how the playbooks run here; descend when a step names a team checklist or command.
- [evals/](evals/INDEX.md): test cases for the playbooks; never in task context.
