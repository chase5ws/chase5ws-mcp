---
name: oop-design
description: >-
  Design classes and modules inside one codebase: find objects and responsibilities, judge cohesion and coupling,
  apply SOLID, choose design patterns (all 23 GoF), wire dependencies, add variants with a registry factory, and
  restructure messy code in safe steps. Use for "how should the classes look", "add another kind of X", "this class
  does everything", "which pattern fits", "make it easy to extend", or a new feature or module. Not for business needs
  (`systems-analysis`) or splitting services and public APIs (`architecture`).
  （物件導向、OOP、類別設計、類別圖、設計模式、工廠模式、策略模式、高內聚低耦合、SOLID、重構）
---

# oop-design

Goal: code in which each rule has one obvious home, a change stays in one place, and a new kind of thing is a new file plus one line. A new reader can answer "where does X go?" and "how do I add another X?" without reading everything.

## Scale it

| Task | Do |
|---|---|
| Fix, script, change of about 20 lines | Follow the code that is there. No new layers, no new pattern. |
| One new class or function group | Sections 2, 3 and 6: responsibility, cohesion, small interface. |
| New feature or module, or a new kind of thing | All sections. Show the design note (section 1) before you code; wait for a yes only if the choice is hard to reverse. |
| Messy existing code | Section 9 and `references/smells-and-refactoring.md`. |

An existing repository with its own consistent layout and style keeps them. Map the ideas onto it; do not move files to match this skill unless the user asks.

Load when needed:
- `references/patterns.md`: before you use or recommend a GoF pattern. Each of the 23 with its problem, when not to use it, shape and simpler alternative.
- `references/smells-and-refactoring.md`: before you restructure existing code.
- `references/examples.md`: for a full slice through all layers in TypeScript and Python.

## 1. From use case to design note

1. Write the use cases, one line each: who does what, to get what.
2. Underline the nouns (candidate objects) and verbs (candidate responsibilities). Drop nouns that are only a field, a synonym or a screen.
3. Make a CRC card per candidate: **C**lass, one to three **R**esponsibilities, **C**ollaborators.
4. Walk each use case through the cards, step by step: which object does this step, what does it know, whom does it ask? Include one failure path. A step that nobody can do means a missing object; a card that does most steps needs splitting; a card that is never used goes.
5. Name what varies: the things that have, or are known to get, more kinds.

Who gets a responsibility? Ask in this order (GRASP):

| Question | Answer |
|---|---|
| Who has the data for it? | That object does it (information expert). |
| Who creates X? | The one that contains X or has the data to start it (creator); variants come from a factory. |
| Who receives an outside event? | One use-case object per action, not the controller or page. It coordinates and holds no business rules. |
| Would that mix unrelated jobs or drag in I/O? | Make a separate helper that is no business noun, such as a repository (pure fabrication). |
| Does it differ per kind? | One operation, implemented by each kind (polymorphism). |
| Is this spot likely to change or not ours? | Put a stable interface in front (protected variations). |

Then write the note: in the reply for small work, in the repository's design folder for larger work. Example:

> **Use case**: customer places an order → order fixed, customer told.
> **Objects**: `Money` (amount + currency, never mixed) · `Order` (lines, total, status; root) · `PlaceOrder` (load → place → save → notify).
> **Ports**: `OrderRepository`, `Notifier`. **Varies**: notifier kind (email, SMS today).
> **Invariants**: an empty order cannot be placed; a placed order cannot change. Home: `Order`.
> **Add another notifier**: one class file, plus its import and register line in `factories/notifiers`.
> **Not building**: retry, message templates (nobody asked).

Add a Mermaid `classDiagram` from four related classes on. If the "add another" line names more than one place to edit, change the design. A full design document is `tech-doc`.

## 2. Cohesion and coupling: signs you can see

Cohesion: things that change for the same reason sit together. Coupling: how much one part must know about another.

| Sign in the code | Meaning | Move |
|---|---|---|
| Class name ends in Manager, Helper, Utils; its job needs the word "and" | Low cohesion | Split by reason to change |
| Methods fall into groups that use different fields | Two classes in one | Extract the smaller group |
| One small change edits four files | One rule spread out | Move the rule to one home |
| `a.b.c.d()` | Knows the inside of others | Ask the nearest object for the result |
| Bare `true`, `3` or `"A"` that two sides must read alike | Shared hidden meaning | Named type or constant |
| Arguments that must be in the right order (three or more, same type) | Position coupling | Options object, keyword arguments |
| `init()` must come before `use()` | Order coupling | Do it in the constructor or a creating function |
| Two modules import each other | Cycle | Move the shared part to a third module, or let the inner one own an interface |
| A unit test needs a database, clock or five fakes | Decision and I/O mixed | Separate calculation from I/O |

Strong coupling is fine inside one class, bad between modules: the further apart two parts are, the weaker their link must be. Files that always change together show hidden coupling; with git, list them:

```bash
git log --format=%H -- path/to/file | xargs -n1 git show --format= --name-only | sort | uniq -c | sort -rn | head
```

## 3. SOLID as questions

| Ask | Smell it fixes |
|---|---|
| **S**: Whose request would change this class? More than one group of people? | Changes for reports break billing |
| **O**: Does the next kind mean a new file, or edits in old branches? | The same `switch` in several places |
| **L**: Can every subtype stand in without the caller checking? No stricter input, no weaker result, no new "not supported" error? | `instanceof` checks; overrides that throw |
| **I**: Does a caller use nearly all methods of the interface it depends on? | Fakes full of empty methods |
| **D**: Does a business rule import a database, SDK or framework? | Rules that cannot be tested alone |

These are tools for a smell that you have, not goals. Applied everywhere they produce a cloud of tiny classes.

## 4. Composition first

- Inherit only if the child is a full substitute for the parent, you own both, and the parent was made for it. At most one level below an abstract base; no mixin stacks.
- To reuse code, hold an object or call a function. If kinds differ along two axes, use two fields, not a subclass per combination.
- Traps: a parent constructor that calls an overridden method runs it before the child is ready. Overriding one public method breaks when the parent calls it internally.

## 5. Layers, direction, wiring

```
src/
  domain/      entities, values, rules, errors: no I/O, no framework
  services/    one class or function per use case, plus the ports it needs
  adapters/    database, HTTP clients, files, messages: implement the ports
  factories/   registries for things with variants
  ui/ | web/   routes, pages, commands: translate input and output
  config.*     the only reader of environment settings; checks them at start
  main.*       composition root: builds everything, passes it in
```

- Imports point inward: ui → services → domain, and adapters → services, domain. The side that **uses** an interface owns it, in its own words (`charge(order)`, not `stripePost(json)`). A large codebase repeats this tree per feature. A small one uses single files with the same roles (`domain.py`, `services.py`).
- Pass dependencies through the constructor. No module opens a connection when it is imported, and no code fetches dependencies from a global container: both hide what a class needs.
- Clock, random numbers and generated ids are dependencies too, if a rule depends on them.
- Check the direction by searching: `grep -rnE "(adapters|services|factories|ui|web)/" src/domain` must find no import. Add it as a lint rule or test if the project has a place for one.
- Database rows, request objects and SDK types stop at the adapter. Inside, use your own types.

## 6. Objects that protect their rules

- **Value object**: defined by its content, immutable, checks itself when created: money, date range, email. Use one when a bare number or string has rules, a unit, or can be confused with another. Money: whole minor units or a decimal type, never floats.
- **Entity**: has an id and a life; compare by id. No public setters: methods named after what happens (`place()`, `cancel(reason)`), and each leaves it valid.
- **Aggregate**: entities and values that must be right together, with one root. Outsiders hold only the root and refer to other aggregates by id. Load and save it whole; normally change one per transaction. Keep it as small as the invariant allows, and add a version number if two users can change it at once.
- **Where a rule lives**: about one value → value object. About one entity or its parts → aggregate root. Across aggregates → a domain function that receives both, called by the use case. Uniqueness across all rows → a database constraint, because check-then-insert has a gap.
- Do not leave all rules in services with empty data objects below. But plain create-read-update-delete without rules needs no domain objects: a schema and a repository are enough.
- **Interfaces** come from what one caller needs: often one to four methods, no `getAll` "in case". Make one at an I/O boundary at once (the test fake is the second implementation); elsewhere wait for the second real one.
- Traps: TypeScript `private` is only checked by the compiler, `#field` is real. Two TypeScript types with the same shape are interchangeable, so an `OrderId` needs a class or a branded type. JavaScript `Map`, `Set` and `includes` compare value objects by reference: use a string key. A frozen Python dataclass can still hold a mutable list: use a tuple. Python `Protocol` with `isinstance` checks names only, not signatures.

**Errors**: one small family per codebase, each with a stable `code`: `AppError` → `ValidationError`, `NotFoundError`, `ConflictError`, `ExternalServiceError`.
- Domain methods refuse the broken rule before they change anything. For outcomes that the caller must always handle (declined, sold out), return a result type if the codebase does so; do not mix both styles for one case.
- Adapters translate foreign errors and keep the original as cause. The outermost layer alone maps errors to status codes and messages. Decide on `code`, not on message text or class name.
- Catch only where you can act: retry, replace, translate or report.

## 7. Variants: registry factory

Use it when two or more kinds exist or the request names them, and the kind is chosen by data (config, user choice, file type). It is our default for exporters, notifiers, providers, storage, commands and item types.

`src/factories/registry.ts`

```ts
export class Registry<Deps, Product> {
  #role: string;
  #makers = new Map<string, (deps: Deps) => Product>();
  constructor(role: string) { this.#role = role; }
  register(kind: string, make: (deps: Deps) => Product): this {
    if (this.#makers.has(kind)) throw new Error(`${this.#role} "${kind}" is already registered`);
    this.#makers.set(kind, make);
    return this;
  }
  create(kind: string, deps: Deps): Product {
    const make = this.#makers.get(kind);
    if (!make) throw new Error(`unknown ${this.#role} "${kind}"; known: ${this.kinds().join(", ")}`);
    return make(deps);
  }
  kinds(): string[] { return [...this.#makers.keys()].sort(); }
}
```

One file per family lists every kind, so the reader sees them together: `new Registry<NotifierDeps, Notifier>("notifier").register("email", ({ post }) => new EmailNotifier(post))`. Python version and full use: `references/examples.md`.

- Register in that list, not as a side effect of importing the variant: forgotten or removed imports make kinds disappear without an error. If the codebase already registers itself on import, follow it.
- Names: `<Variant><Role>` for classes (`EmailNotifier`), `<role>s` for the file, `create` and `register` for the methods. Use a `Map`, not `{}`: user input such as `constructor` finds inherited keys there.
- Test: each registered kind creates an object that does the job; an unknown kind fails and lists the known ones; a second registration fails.
- Not this way: one kind (write the class); plain data; a closed set known to the compiler (tagged union with an exhaustive map); variants that are one pure function (a map of functions).

New kinds keep coming → methods on the kinds. New operations keep coming on fixed kinds → union and one function per operation.

## 8. Pattern or plain code?

Start from the problem: name it in one sentence without a pattern name. Then:

| Problem | Pattern | Often enough |
|---|---|---|
| One step has interchangeable ways | Strategy | Map of functions |
| Outside API does not fit | Adapter | None; do this one |
| Optional extras around the same interface | Decorator | One wrapper function |
| Two axes multiply classes | Bridge | Two parameters |
| Behaviour depends on status | State | Transition table |
| Independent reactions to an event | Observer | Callback |
| Undo, queue, log of actions | Command | Closure, or data plus handler |
| First matching handler answers | Chain of Responsibility | Loop over functions |
| Tree of parts and groups | Composite | Recursive function |
| Matching family of objects | Abstract Factory | Object of creating functions |

Everything else, and "when not", is in `references/patterns.md`.

**Function or class?** A function if it takes input and returns output. A class if state must stay valid between calls, several operations share the same dependencies, or variants need more than one method. A class with a constructor and one `run` method is worth it only for injected dependencies; one with only static methods is a module.

**Signs of over-engineering**: an interface with one implementation away from I/O; a factory for one product; a class that only forwards; a base class with one child; options that nobody sets; more files than ideas; a reader must open six files to follow one use case. Delete the layer and call directly. A second similar case is a hint, not proof: copying a little is cheaper than a wrong shared abstraction. Preparing for change means clean boundaries and tests, not unused features.

## 9. Existing code

1. Follow the present style. Restructure only the area that the task touches. Untangling one function without moving responsibilities is `code-review`.
2. Have tests that show today's behaviour first (`test-first`).
3. Move in small named steps, tests green after each, behaviour unchanged. Keep this change separate from the feature.
4. Larger restructuring: propose it with cost and gain. No rewrite unasked.

## Before saying done

- [ ] Each new class has its job in one sentence without "and".
- [ ] "How do I add another X?" is answered in the reply: which new file, which one line.
- [ ] No concrete adapter is created outside factories and the composition root; the domain imports no I/O or framework (searched, not assumed).
- [ ] Each invariant has one home, and a test that tries to break it.
- [ ] Registry tests: every kind, unknown kind, duplicate kind.
- [ ] Every interface, base class and pattern has a problem that exists today; the rest is removed.
- [ ] Old callers and tests still work, and none was changed only to go green.
- [ ] Layout and names match the repository.
