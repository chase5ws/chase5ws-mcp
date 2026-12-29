---
name: oop-design
description: >-
  Design rules for new modules and code with variants: a short SA step before
  coding, one layered structure in every repo, and factories (registry-based)
  for creating variants, so adding a new kind of thing is one new file plus one
  register line. Small fixes stay minimal. Use for new
  features, new modules or a new kind of thing (新功能、新模組、重構、OOP、SA、
  類別圖、工廠模式、延伸性、統一).
---

# oop-design

Goal: every repo looks and grows the same way. A new developer (or AI) can answer "where does X go?" and "how do I add another X?" without reading the whole codebase.

Scale it to the task: a small fix, a one-off script or a 20-line change keeps the change minimal and follows the existing code; skip steps 1–2. A new module, a new feature, or code where variation exists (a new kind of thing) does all of it: layers + registry factories.

## 1. SA before code (a few lines, not a document)

Before writing a feature, write down (in the PR/commit body, or `docs/design/<feature>.md` for bigger work):

1. **Use cases**: who does what (actor → goal), one line each.
2. **Classes / modules**: name, one responsibility each, and what varies (the things that will get more kinds later: payment providers, exporters, notifiers, file formats, game items, storage backends, message channels).
3. **Interfaces**: the methods each varying thing must have.
4. A Mermaid `classDiagram` when there are 4+ classes or any inheritance/interface.
5. **Extension question**: "How do I add a new <variant>?" The answer must be "one new file + one register line". If it is "edit a switch in three places", redesign.

For a full SA/SD document (course work, client spec) use `tech-doc`.

## 2. One structure in every repo

```
src/
  domain/      entities, value objects, business rules (no I/O, no framework)
  services/    use cases: orchestrate domain + ports
  adapters/    outside world: db, http clients, files, discord, line, email (implements ports)
  factories/   registries and create() functions (or factory.js next to each family)
  ui/ | web/   controllers, routes, pages, components
  config.*     one place for settings read from env
  main.* / app.*  composition root: builds everything, wires dependencies
```

- Dependencies point inward: ui → services → domain; adapters implement interfaces the services define. Domain never imports adapters or frameworks.
- Python: same names as packages (`domain/`, `services/`, `adapters/`, `factories/`). Small projects may flatten to files (`domain.py`, `services.py`, `adapters.py`, `factories.py`) with the same roles.
- An existing repo with its own consistent layout keeps it; map these roles onto it and say how in the README. Do not move files just to match this tree unless asked.
- Names: classes `PascalCase` nouns (`InvoiceExporter`), interfaces describe the role (`Exporter`, `Notifier`), concrete classes `<Variant><Role>` (`CsvExporter`, `LineNotifier`), factory `create<Role>()` / `<role>Registry`.

## 3. Factories: the default way to create variants

Use a **registry factory** when:
- there are 2+ variants now, or the request/roadmap names more (formats, providers, channels, item types, commands, game modes, report kinds); or
- creating the object needs config or dependencies (clients, keys, db) — the caller should not `new` it.

Do not use one for plain data objects (DTOs, value objects) or for a class that will clearly only ever have one implementation; write the class and add the factory when the second variant arrives.

### JavaScript / TypeScript

```js
// factories/notifier.js
const registry = new Map();

export function registerNotifier(type, create) {
  if (registry.has(type)) throw new Error(`notifier "${type}" already registered`);
  registry.set(type, create);
}

export function createNotifier(type, deps) {
  const create = registry.get(type);
  if (!create) throw new Error(`unknown notifier "${type}" (known: ${[...registry.keys()].join(", ")})`);
  return create(deps);
}

// adapters/notifiers/line.js
import { registerNotifier } from "../../factories/notifier.js";
export class LineNotifier {
  constructor({ http, token }) { this.http = http; this.token = token; }
  async send(to, text) { /* ... */ }
}
registerNotifier("line", (deps) => new LineNotifier({ http: deps.http, token: deps.config.lineToken }));

// adapters/notifiers/index.js — the only list to touch when adding one
import "./line.js";
import "./email.js";
import "./discord.js";
```

TypeScript: declare `interface Notifier { send(to: string, text: string): Promise<void> }` and type the registry `Map<string, (deps: Deps) => Notifier>`; use a union of known keys when the set is closed.

### Python

```python
# factories/notifier.py
from typing import Callable, Protocol

class Notifier(Protocol):
    def send(self, to: str, text: str) -> None: ...

_registry: dict[str, Callable[..., Notifier]] = {}

def register(kind: str):
    def deco(factory: Callable[..., Notifier]):
        if kind in _registry:
            raise ValueError(f"notifier {kind!r} already registered")
        _registry[kind] = factory
        return factory
    return deco

def create(kind: str, **deps) -> Notifier:
    try:
        return _registry[kind](**deps)
    except KeyError:
        raise ValueError(f"unknown notifier {kind!r}; known: {sorted(_registry)}") from None

# adapters/notifiers/line.py
from factories.notifier import register

@register("line")
class LineNotifier:
    def __init__(self, http, token: str): ...
    def send(self, to: str, text: str) -> None: ...
```

### Related patterns (pick by the problem, always created through a factory)

| Problem | Pattern |
|---|---|
| Behaviour chosen at runtime (pricing rule, sort, scoring, AI provider) | Strategy objects, picked by `createStrategy(name)` |
| Wrapping an outside API or SDK | Adapter behind an interface the service owns |
| Data access | Repository (`OrderRepository.findById`), one per aggregate; services never write SQL |
| Families that must match (theme set, db + migrations for one engine) | Abstract factory (`createStorage("postgres")` returns repo + migrator) |
| Commands, slash commands, menu actions | Command objects in a registry (`registerCommand("pay", PayCommand)`) |
| Many listeners for one event | Observer / event bus; listeners register themselves |
| Building a complex object step by step (reports, queries) | Builder |
| Steps fixed, details vary | Template method only if inheritance stays one level; otherwise Strategy |

Prefer composition over inheritance; inheritance at most one level below an abstract base.

## 4. Wiring

- One composition root (`main`/`app`/`index`) reads config once, creates adapters, creates services through factories and passes dependencies in constructors. No module-level singletons that open connections on import; no global mutable state.
- Config: one module reads env vars, validates them at start and fails with a clear message; nothing else reads `process.env` / `os.environ`.
- Errors: one small error hierarchy per repo (`AppError` → `NotFoundError`, `ValidationError`, `ExternalServiceError`); adapters translate outside errors into these.

## 5. Consistency rules (every repo)

- Same layer names, same factory shape (`register*` + `create*`, unknown key throws listing known keys), same error base class name, same config module name.
- Public functions and classes have types (TS types, Python type hints, or JSDoc in plain JS).
- One class per file for anything with behaviour; small related value objects may share a file.
- Tests mirror the tree (`test/services/order.test.js`). A factory gets a test that every registered key creates an object implementing the interface, and that an unknown key throws.

## 6. Existing code

- Follow the repo's existing style first. Refactor toward this only in the area you are already changing, with tests in place, in a separate commit ("refactor: move X creation into factory").
- A switch/if-chain on type that appears in two or more places is the signal to replace it with a registry factory.
- Never a big-bang rewrite unasked; list larger refactors as suggestions for the user.

## 7. Before saying done

- [ ] SA notes (step 1) exist for anything bigger than a fix.
- [ ] Each varying thing has an interface and a registry factory; adding a variant = 1 file + 1 register line (state this in the reply).
- [ ] No `new ConcreteAdapter()` outside factories and the composition root.
- [ ] Domain imports no adapters/frameworks.
- [ ] Factory tests: all keys create, unknown key throws.
- [ ] Layout and names match section 2 (or the repo's documented mapping).

For a quick look-up of patterns use `engineering-basics`; for a full design document `tech-doc`.
