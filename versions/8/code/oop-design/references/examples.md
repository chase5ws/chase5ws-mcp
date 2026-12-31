# Worked example: place an order, tell the customer

One slice through all the layers, in TypeScript and Python. Copy the shape, not the names. Follow the repository's own import style (`.ts`, `.js` or no extension).

Design note that led to this code:

- Use case: a customer places an order; the customer is told.
- `Money` (value): amount and currency, no mixing. `Order` (aggregate root): lines, status; an empty order cannot be placed, a placed order cannot change.
- Ports: `OrderRepository`, `Notifier`. What varies: notifier kinds (email and SMS now).
- New notifier = one new class file, plus its import and register line in `factories/notifiers`.

## TypeScript

`src/domain/errors.ts`

```ts
export class AppError extends Error {
  readonly code: string;
  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}
export class ValidationError extends AppError {}
export class NotFoundError extends AppError {}
export class ConflictError extends AppError {}
export class ExternalServiceError extends AppError {}
```

`src/domain/money.ts`

```ts
import { ValidationError } from "./errors.ts";

export class Money {
  readonly cents: number;
  readonly currency: string;
  constructor(cents: number, currency: string) {
    if (!Number.isSafeInteger(cents) || cents < 0) throw new ValidationError("money.amount", `not a whole number of cents: ${cents}`);
    this.cents = cents;
    this.currency = currency;
  }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new ValidationError("money.currency", `${this.currency} and ${other.currency} do not mix`);
    return new Money(this.cents + other.cents, this.currency);
  }
  times(count: number): Money { return new Money(this.cents * count, this.currency); }
  equals(other: Money): boolean { return this.cents === other.cents && this.currency === other.currency; }
}
```

`src/domain/order.ts`

```ts
import { ConflictError, ValidationError } from "./errors.ts";
import { Money } from "./money.ts";

export type OrderLine = Readonly<{ sku: string; price: Money; quantity: number }>;

export class Order {
  readonly id: string; readonly customer: string; readonly currency: string;
  #lines: OrderLine[] = [];
  #status: "draft" | "placed" = "draft";
  constructor(id: string, customer: string, currency: string) {
    this.id = id; this.customer = customer; this.currency = currency;
  }
  get status() { return this.#status; }
  get lines(): readonly OrderLine[] { return [...this.#lines]; }
  get total(): Money { return this.#lines.reduce((sum, line) => sum.plus(line.price.times(line.quantity)), new Money(0, this.currency)); }
  add(sku: string, price: Money, quantity: number): void {
    if (this.#status !== "draft") throw new ConflictError("order.closed", `order ${this.id} is already placed`);
    if (!Number.isInteger(quantity) || quantity < 1) throw new ValidationError("order.quantity", `bad quantity: ${quantity}`);
    if (price.currency !== this.currency) throw new ValidationError("order.currency", `order ${this.id} is in ${this.currency}`);
    this.#lines.push(Object.freeze({ sku, price, quantity }));
  }
  place(): void {
    if (this.#status !== "draft") throw new ConflictError("order.closed", `order ${this.id} is already placed`);
    if (this.#lines.length === 0) throw new ValidationError("order.empty", `order ${this.id} has no lines`);
    this.#status = "placed";
  }
}
```

`src/services/place-order.ts` (the service owns the ports that it needs)

```ts
import { NotFoundError } from "../domain/errors.ts";
import type { Order } from "../domain/order.ts";

export interface OrderRepository { find(id: string): Promise<Order | undefined>; save(order: Order): Promise<void> }
export interface Notifier { send(to: string, text: string): Promise<void> }

export class PlaceOrder {
  #deps: { orders: OrderRepository; notifier: Notifier };
  constructor(deps: { orders: OrderRepository; notifier: Notifier }) { this.#deps = deps; }
  async run(orderId: string): Promise<void> {
    const order = await this.#deps.orders.find(orderId);
    if (!order) throw new NotFoundError("order.missing", `no order ${orderId}`);
    order.place();
    await this.#deps.orders.save(order);
    await this.#deps.notifier.send(order.customer, `Order ${order.id} is placed`);
  }
}
```

The message goes out after the save, so a failed message never loses an order. If a message must never be lost either, store it in the same transaction and send it from there (`architecture`).

`src/factories/notifiers.ts` (`Registry` is in SKILL.md, section 7; each notifier class lives in its own file under `adapters/notifiers/`)

```ts
import type { Notifier } from "../services/place-order.ts";
import { EmailNotifier } from "../adapters/notifiers/email.ts";
import { SmsNotifier } from "../adapters/notifiers/sms.ts";
import { Registry } from "./registry.ts";

export type NotifierDeps = { post: (channel: string, to: string, text: string) => Promise<void> };

export const createNotifierRegistry = () => new Registry<NotifierDeps, Notifier>("notifier")
  .register("email", ({ post }) => new EmailNotifier(post))
  .register("sms", ({ post }) => new SmsNotifier(post));
```

`main.ts` is then the only file that knows everything: read the config, open the connections, `new PlaceOrder({ orders: new SqlOrders(db), notifier: createNotifierRegistry().create(config.notifier, { post }) })`.

## Python

`domain.py` (errors as above: `AppError(code, message)` with the same four subclasses, here in `errors.py`)

```python
from dataclasses import dataclass, field
from errors import ConflictError, ValidationError

@dataclass(frozen=True, slots=True)
class Money:
    cents: int
    currency: str

    def __post_init__(self) -> None:
        if type(self.cents) is not int or self.cents < 0:
            raise ValidationError("money.amount", f"not a whole number of cents: {self.cents!r}")

    def __add__(self, other: "Money") -> "Money":
        if other.currency != self.currency:
            raise ValidationError("money.currency", f"{self.currency} and {other.currency} do not mix")
        return Money(self.cents + other.cents, self.currency)

@dataclass(eq=False)
class Order:
    id: str
    customer: str
    _lines: list[tuple[str, Money]] = field(default_factory=list)
    _placed: bool = False

    @property
    def lines(self) -> tuple[tuple[str, Money], ...]:
        return tuple(self._lines)

    def add(self, sku: str, price: Money) -> None:
        if self._placed:
            raise ConflictError("order.closed", f"order {self.id} is already placed")
        self._lines.append((sku, price))

    def place(self) -> None:
        if self._placed:
            raise ConflictError("order.closed", f"order {self.id} is already placed")
        if not self._lines:
            raise ValidationError("order.empty", f"order {self.id} has no lines")
        self._placed = True
```

`factories.py`

```python
from collections.abc import Callable

class Registry[Deps, Product]:
    def __init__(self, role: str) -> None:
        self._role = role
        self._makers: dict[str, Callable[[Deps], Product]] = {}

    def register(self, kind: str, make: Callable[[Deps], Product]) -> "Registry[Deps, Product]":
        if kind in self._makers:
            raise ValueError(f"{self._role} {kind!r} is already registered")
        self._makers[kind] = make
        return self

    def create(self, kind: str, deps: Deps) -> Product:
        if kind not in self._makers:
            raise ValueError(f"unknown {self._role} {kind!r}; known: {', '.join(self.kinds())}")
        return self._makers[kind](deps)

    def kinds(self) -> list[str]:
        return sorted(self._makers)
```

`class Registry[Deps, Product]` needs Python 3.12 or newer; before that use `Generic` with two `TypeVar`s. Ports are `typing.Protocol` classes next to the service that uses them.
