# Code smells and safe refactoring

A smell is a reason to look, not proof of a fault. Act when the smell sits in code that you must change now, or that keeps changing. Leave ugly code that is stable and that nobody touches.

## From smell to refactoring

| Smell | What you see | Move |
|---|---|---|
| Long function | You need headings or blank lines to follow it | Extract Function per step; Split Phase when it parses, then computes, then prints |
| Large class | Methods form groups that use different fields | Extract Class per group; first move the group with the fewest links |
| Long parameter list, data clump | The same three or four values travel together | Introduce Parameter Object; pass the whole object if the callee needs most of it |
| Primitive obsession | Money, email, id or a date range as bare number or string, checked in many places | Replace Primitive with Object (a value object that checks itself) |
| Flag argument | `render(order, true, false)` | Two named functions, or an options object |
| Repeated switch on a type | The same `kind` tested in two or more places | Closed set: one exhaustive map per operation. Open set: polymorphism plus a registry |
| Shotgun surgery | One small change edits many files | Move Function and Move Field until the knowledge has one home |
| Divergent change | One file changes for unrelated reasons | Split Phase or Extract Class along those reasons |
| Feature envy | A method mostly reads another object's data | Move Function to the object that has the data |
| Message chain | `order.customer.address.country.taxRate` | Ask the first object for the answer (`order.taxRate()`); Hide Delegate |
| Middle man | Most methods only forward | Remove Middle Man; keep it if it protects a boundary |
| Anemic object | Only fields and setters; services hold all its rules | Move the rules in, then Remove Setting Method |
| Refused bequest | A subclass throws "not supported" or empties a method | Replace Superclass with Delegate |
| Parallel hierarchies | Each new `X` also needs a new `XView`, `XSaver` | Let one hierarchy refer to the other, or merge them |
| Subclass per combination | `UrgentEmailPdfReport` | One field per axis, each its own strategy (Bridge) |
| Temporary field | A field that is empty except during one method | Local variables, or a small class for that calculation |
| Global or shared mutable state | Tests pass alone and fail together | Encapsulate Variable, then pass it in from the composition root |
| Null checks for one special case everywhere | `if (!customer) ... "guest"` | Introduce Special Case (a `GuestCustomer` with the same interface) |
| Speculative generality | One implementation, unused parameters, hooks nobody calls | Inline Class, Collapse Hierarchy, Remove Dead Code |
| Duplicate code | The same rule in several places | Extract when the copies change for the same reason. Similar text with different reasons stays separate |

## Safe steps

1. **Know why it is as it is.** Read the callers, the tests and the history (`git log -L` or `git blame`). Odd code is sometimes a fix for a real case.
2. **Get a safety net.** No tests: write characterization tests first. Run the code with typical, edge and wrong inputs and assert what it does today, bugs included. Method: `test-first`.
3. **One named move at a time**, then run the tests. Red: undo that move and take a smaller one. Do not debug a pile of moves.
4. **Do not change behaviour in the same step.** Same results, same errors, same order of side effects. A bug that you find is reported or fixed as a separate change. If an existing test had to change, look again: either the behaviour changed or the test was tied to the inside of the code.
5. **Keep refactoring and feature in separate changes**, refactoring first: make the change easy, then make the easy change.
6. **Stop** when the change that you came for is easy. Report other finds; do not chase them.

A mechanical change over more than about 500 lines: use the editor's rename, a codemod or a script that works on the syntax tree, then review a sample. Hand edits at that size contain slips.

## Recipes

### Get at code that builds its own dependencies

Give the constructor a parameter whose default is today's behaviour. No caller changes, and tests can pass a fake. Remove the default once the composition root passes the real one.

```python
from datetime import datetime, timezone

class Invoice:
    def __init__(self, days_to_pay: int, now=lambda: datetime.now(timezone.utc)):
        self._due_days = days_to_pay
        self._issued = now()
        self._now = now

    def is_late(self) -> bool:
        return (self._now() - self._issued).days > self._due_days
```

### Replace a repeated switch

1. Put the switch in one function, and make every place call it.
2. Write the interface from what the branches do, not from what they might do.
3. Move one branch into its own class or function; the switch delegates to it. Test. Repeat per branch.
4. Replace the switch by an exhaustive map or the registry. An unknown kind must fail with the list of known kinds.

### Split a class that does everything

1. List the methods and the fields that each one uses. Groups that share no field are the first cuts.
2. Name each group by its job. If no name fits, the cut is wrong.
3. Extract the group with the fewest links. The old class keeps its public methods and forwards to the new one, so callers do not change.
4. Move callers over one at a time. Delete the forwarding methods when nobody uses them.
5. What is left is either a thin coordinator (good) or empty (delete it).

### Replace inheritance with composition

1. Add a field that holds the former parent, or the part that varies.
2. Forward the inherited methods that callers really use; list the ones they do not.
3. Remove `extends`. Compile errors and failing tests show what still depended on it.

### Change an interface that others use

Expand, migrate, contract: add the new form beside the old one, move callers in small groups, then remove the old one. The last step belongs to the task: two forms left for good are worse than the start. For a whole library or layer, put your own interface in front of it, move all callers to that, build the replacement behind it, switch, then delete the old one.

### Undo a wrong abstraction

Sign: shared code that gets one more parameter or `if` for every caller. Copy the shared code back into each caller, delete the branches that this caller never uses, and only then look for what is truly common. Often little is.

## Keep or revert

Keep the result when a new reader finds the rule faster, or the next variant needs fewer edits. Fewer lines alone is no gain. If it is not clearly better, revert it.

- Do not merge two simple functions into one general one.
- Do not remove a helper that gives an idea its name.
- Do not drop error handling "to make it cleaner".
- On a hot path, measure before and after; clearer code that is noticeably slower there is a decision for the user.
