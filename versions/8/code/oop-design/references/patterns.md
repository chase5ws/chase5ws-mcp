# The 23 Gang of Four patterns

Look up one or two entries; do not read this as a shopping list. A pattern is right when its problem is in the code today. "Simpler first" is what to try before it: in modern languages a function, a map or a data object often does the job. Shapes are TypeScript; adapt the names to the domain.

## Easily confused

| Pair | Difference |
|---|---|
| Adapter, Facade, Decorator, Proxy | Adapter changes the interface. Facade offers a smaller one over many parts. Decorator keeps it and adds behaviour. Proxy keeps it and controls access or lifetime. |
| Strategy, State | The caller picks a strategy; strategies do not know each other. A state picks the next state. |
| Strategy, Template Method, Bridge | Strategy swaps one step by composition. Template Method swaps steps by inheritance. Bridge keeps two whole axes apart. |
| Factory Method, Abstract Factory, Builder | One product. A matching family of products. One product in several steps. |
| Observer, Mediator, Chain | One tells many. Many talk through one that knows the rules. One request goes along until somebody answers. |

## Creating objects

### Factory Method
- Problem: a fixed workflow needs an object whose class differs per variant.
- Use when: a base class or framework lets others decide what it creates. Not when: you only want to hide `new`.
- Simpler first: pass in the creating function, as below. Several named variants: the registry in SKILL.md.
- Shape: `class Importer { #open: (path: string) => Reader; constructor(open: (path: string) => Reader) { this.#open = open; } rows(path: string) { return this.#open(path).read(); } }`
- Python: a class is already a callable, so pass it: `Importer(CsvReader)`. For subclasses, a class attribute `reader_class = CsvReader`.

### Abstract Factory
- Problem: several objects must come from the same family, such as the repository and the migrator of one database engine.
- Use when: mixing families would break, and there are two or more families. Not when: the products do not depend on each other.
- Simpler first: one object of creating functions per family, chosen once at start.
- Shape: `const memoryStorage: StorageFamily = { orders: () => new MemoryOrders(), migrator: () => new NoMigrator() };`
- Python: a module per family, or a frozen dataclass whose fields are callables.

### Builder
- Problem: an object needs many optional parts or ordered steps, and a half-built one must not escape.
- Use when: queries, reports, test data. Not when: the parts are just named options.
- Simpler first: one options object with defaults, or keyword arguments, checked in the constructor.
- Shape: `class Filter { #parts: string[] = []; where(part: string) { this.#parts.push(part); return this; } build() { if (!this.#parts.length) throw new Error("no condition"); return this.#parts.join(" AND "); } }`
- Python: `@dataclass(kw_only=True)` replaces most builders.

### Prototype
- Problem: you need a variation of an existing, already configured object.
- Use when: templates, game levels, presets. Not when: a constructor call is as short.
- Simpler first: spread for plain data. `structuredClone` copies deep data but drops the class, its methods and `#private` fields.
- Shape: `class Level { readonly name: string; readonly walls: readonly string[]; constructor(name: string, walls: readonly string[]) { this.name = name; this.walls = walls; } with(change: { name?: string; walls?: readonly string[] }) { return new Level(change.name ?? this.name, change.walls ?? this.walls); } }`
- Python: `dataclasses.replace(level, name="b")`; `copy.deepcopy` only if nested mutable parts must be separate.

### Singleton
- Problem: one shared resource, such as a connection pool.
- Use when: almost never as a class that guards itself; it hides a dependency and leaks state between tests. Not when: "we only need one" is the whole reason.
- Simpler first: create one in the composition root and pass it on. A module-level constant is fine if it has no mutable state and opens nothing.
- Shape: `const buildApp = (openPool: () => Pool) => { const pool = openPool(); return { orders: new Orders(pool), users: new Users(pool) }; };`
- Python: the same; `functools.cache` on a function without arguments gives one lazy instance (call `cache_clear()` in tests). One per process, not one per system.

## Putting objects together

### Adapter
- Problem: an outside API has other names, units or errors than your code needs.
- Use when: every SDK or legacy system that the domain talks to. Not when: you own both sides; change one of them.
- Simpler first: one mapping function if there is one call.
- Shape: `class CardGateway implements Gateway { #sdk: CardSdk; constructor(sdk: CardSdk) { this.#sdk = sdk; } async charge(orderId: string, cents: number) { const reply = await this.#sdk.createPayment({ ref: orderId, amount: cents / 100 }); return reply.payment_id; } }`
- Python: a class that fits your `Protocol`; it need not inherit from it. Translate errors here too: `raise ExternalServiceError(...) from error`.

### Bridge
- Problem: two things vary independently, and subclasses multiply (3 contents × 4 outputs = 12 classes).
- Use when: both axes really have two or more kinds. Not when: only one varies; that is Strategy.
- Simpler first: two constructor parameters.
- Shape: `class Report { #content: () => string; #output: (text: string) => void; constructor(content: () => string, output: (text: string) => void) { this.#content = content; this.#output = output; } publish() { this.#output(this.#content()); } }`
- Python: the same with two callables or two protocols; avoid mixins for this.

### Composite
- Problem: a tree in which one item and a group must be handled alike (parts, folders, menus).
- Use when: the data really is a tree. Not when: it has a fixed depth of two; use a list.
- Simpler first: a recursive type and a recursive function. Guard against cycles and very deep input.
- Shape: `type Part = { price: number } | { parts: Part[] }; const priceOf = (part: Part): number => "parts" in part ? part.parts.reduce((sum, child) => sum + priceOf(child), 0) : part.price;`
- Python: dataclasses for leaf and group, each with `price()`, or `match` in one function.

### Decorator
- Problem: add caching, logging or retry around an object without touching it, in any combination.
- Use when: the extras are optional and stackable. Not when: callers need to know which wrapper is there. The order matters: retry around cache is not cache around retry.
- Simpler first: put it in the one class if it is always needed.
- Shape: `const cached = (inner: Rates): Rates => { const known = new Map<string, number>(); return { get(code) { const value = known.get(code) ?? inner.get(code); known.set(code, value); return value; } }; };`
- Python: `functools.wraps` for functions, a wrapper class for objects. The `@` syntax wraps when the function is defined, not per object at run time.

### Facade
- Problem: callers must drive several parts in the right order.
- Use when: the same sequence appears in two callers, or a library is wide and you need little of it. Not when: it only forwards one to one, or grows into a class that does everything.
- Simpler first: one exported function; the package's index file is a facade too.
- Shape: `const exportVideo = (path: string) => store(encode(decode(path)));`
- Python: the functions that `__init__.py` exports.

### Flyweight
- Problem: a huge number of objects repeat the same data and memory runs out.
- Use when: a memory measurement shows it. Not when: you guess.
- Simpler first: keep the shared data once in a map and store its key in each object; or use typed arrays.
- Shape: `const known = new Map<string, Glyph>(); const glyph = (char: string): Glyph => { let found = known.get(char); if (!found) known.set(char, (found = Object.freeze({ char }))); return found; };`
- Python: `functools.lru_cache` on the creating function, plus `slots=True`. The shared part must be immutable.

### Proxy
- Problem: the same interface, but access must be delayed, checked, or sent elsewhere.
- Use when: lazy loading, permission checks, remote objects. Not when: a remote call would look like a cheap local one; keep it visibly async and able to fail.
- Simpler first: a lazy function. Do not keep a failed first attempt for ever, as the shape shows.
- Shape: `const lazy = <T>(load: () => Promise<T>) => { let value: Promise<T> | undefined; return () => (value ??= load().catch((error) => { value = undefined; throw error; })); };`
- Python: `functools.cached_property`. JavaScript's built-in `Proxy` fails on objects with `#private` fields.

## Dividing behaviour

### Chain of Responsibility
- Problem: several handlers may answer; the first that can, does.
- Use when: the set or order of handlers changes (middleware, discount rules, support levels). Not when: exactly one known handler exists; use a map.
- Simpler first: an array of functions and a loop. Always decide what happens when nobody answers.
- Shape: `const firstAnswer = <Q, A>(handlers: ((question: Q) => A | undefined)[]) => (question: Q): A => { for (const handle of handlers) { const answer = handle(question); if (answer !== undefined) return answer; } throw new Error("nobody handled it"); };`
- Python: `next((a for h in handlers if (a := h(q)) is not None), None)`, then handle `None`.

### Command
- Problem: an action must be stored, queued, repeated, logged or undone.
- Use when: undo, job queues, menus and chat commands that share one action. Not when: it is called at once and forgotten.
- Simpler first: a closure. Across processes send data (name and arguments), not objects.
- Shape: `type Command = { run(): void; undo(): void }; const done: Command[] = []; const execute = (command: Command) => { command.run(); done.push(command); }; const undoLast = () => done.pop()?.undo();`
- Python: a frozen dataclass with the arguments and a `run` method, or `functools.partial`.

### Interpreter
- Problem: users write small rules that the program must evaluate.
- Use when: the language is tiny and stable. Not when: it grows; use a parser library or an existing rule format.
- Simpler first: rules as JSON data and one recursive function. Never `eval` user text.
- Shape: `type Rule = { all: Rule[] } | { field: string; is: unknown }; const holds = (rule: Rule, row: Record<string, unknown>): boolean => "all" in rule ? rule.all.every((part) => holds(part, row)) : row[rule.field] === rule.is;`
- Python: dataclasses for the nodes and `match`.

### Iterator
- Problem: walk through items without knowing how they are stored or fetched.
- Use when: paged APIs, trees, large files. Not when: an array will do.
- Simpler first: it is in the language; write a generator, not a class.
- Shape: `function* allRows(fetchPage: (page: number) => string[]) { for (let page = 1; ; page++) { const rows = fetchPage(page); if (!rows.length) return; yield* rows; } }`
- Python: a generator with `yield from`. A generator is empty after one pass; return a list if callers need two.

### Mediator
- Problem: many objects call each other, so none can change alone (form fields, game units, chat).
- Use when: the rules between them are the hard part. Not when: two objects talk.
- Simpler first: let the parent hold the state and the children report to it.
- Shape: `class AddressForm { country = "TW"; region = ""; setCountry(country: string) { if (country !== this.country) this.region = ""; this.country = country; } }`
- Python: the same; the fields do not refer to each other. Split it when it starts to do the members' own work.

### Memento
- Problem: go back to an earlier state without showing the inside of the object.
- Use when: undo, checkpoints. Not when: the state is large and changes are small; store commands instead.
- Simpler first: keep immutable states in a list.
- Shape: `class Editor { #text = ""; get text() { return this.#text; } type(more: string) { this.#text += more; } save() { const kept = this.#text; return () => { this.#text = kept; }; } }`
- Python: a frozen dataclass as snapshot. A snapshot that shares a mutable list is not a snapshot.

### Observer
- Problem: when one thing happens, others must react, and the source should not know them.
- Use when: the reactions are independent and optional. Not when: the order matters or a failure must stop the work; call them directly.
- Simpler first: one callback parameter.
- Shape: `class Topic<E> { #listeners = new Set<(event: E) => void>(); on(listener: (event: E) => void) { this.#listeners.add(listener); return () => { this.#listeners.delete(listener); }; } emit(event: E) { for (const listener of [...this.#listeners]) listener(event); } }`
- Python: a list of callables. In both: return a way to unsubscribe (leaks), and decide whether one failing listener stops the rest (here it does).

### State
- Problem: what an object may do depends on its status, and `if (status === ...)` is everywhere.
- Use when: the states also behave differently in several methods. Not when: only the allowed moves differ; then the table below is enough.
- Simpler first: a transition table; everything not listed is refused.
- Shape: `const moves: Record<string, Record<string, string>> = { draft: { place: "placed" }, placed: { ship: "shipped", cancel: "cancelled" } }; const move = (status: string, event: string) => { const next = moves[status]?.[event]; if (!next) throw new Error("cannot " + event + " when " + status); return next; };`
- Python: `StrEnum` plus a dictionary keyed by `(status, event)`. Full pattern: one class per state, each returning the next.

### Strategy
- Problem: one step has several interchangeable ways (pricing, scoring, sorting).
- Use when: two or more ways exist, chosen at run time. Not when: there is one way.
- Simpler first: a map of functions. Use classes when a way has its own configuration, dependencies or several methods.
- Shape: `const shippingFee = { flat: () => 500, byWeight: (kilos: number) => kilos * 120 } satisfies Record<string, (kilos: number) => number>;`
- Python: a dictionary of functions; a `Protocol` when it needs more than one method.

### Template Method
- Problem: the order of steps is fixed, some steps differ.
- Use when: a framework calls your subclass, with one level of inheritance. Not when: steps need to be combined freely; use Strategy.
- Simpler first: a function that takes the varying steps.
- Shape: `const report = (load: () => number[], format: (amount: number) => string) => load().filter((amount) => amount > 0).map(format).join(", ");`
- Python: `abc.ABC` with `@abstractmethod` for the steps, so a missing step fails when the object is created.

### Visitor
- Problem: many operations over a fixed set of node types (syntax trees, documents).
- Use when: the types are stable and operations keep coming. Not when: new types keep coming; each one breaks every visitor. Then put the method on the types.
- Simpler first: a tagged union and one exhaustive function per operation; the compiler reports a forgotten type.
- Shape: `type Figure = { kind: "circle"; r: number } | { kind: "box"; w: number; h: number }; const area = (figure: Figure): number => { switch (figure.kind) { case "circle": return Math.PI * figure.r ** 2; case "box": return figure.w * figure.h; default: return figure satisfies never; } };`
- Python: `match` with `assert_never`, or `functools.singledispatch`.
