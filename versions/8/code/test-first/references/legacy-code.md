# Old code without tests

Load before changing code that has no tests, or when asked to "add tests" to an existing project.

The danger here is changing something without knowing it. So first record what the code does **today**, right or wrong, and only then change it. Such a test is called a characterisation test.

## Where to start

Do not try to cover the whole project. Test in this order:

1. the code you are about to change, and its direct callers
2. places where bugs were found before (issue list, history of fixes)
3. code where a mistake costs money, data or access
4. code that changes often

Old code that works, never changes and is not touched now can wait. Say so in the report.

## Pin today's behaviour

1. **Find a point you can call.** The nearest function, route or command that contains the part you will change and gives a visible result: return value, output, file, row.
2. **Write a test with an expected value that is surely wrong,** such as `"?"`.
3. **Run it.** The failure message shows what the code really returns.
4. **Put that value in the test.** It now passes and describes today.
5. **Repeat with inputs that reach other branches.** Use a coverage report on that file to find the branches you miss. Take real, cleaned inputs where you have them, since they contain cases nobody would invent.
6. **Break the code once** on the line you plan to change and see a test fail. If none does, that line is not protected yet.

```python
def test_format_name_without_first_name_today():
    assert format_name(None, "Lin") == "None Lin"
```

This value is clearly a bug, and it is still correct to pin it. **Do not fix it silently:** someone may depend on it. Give the test a name that says "today", tell the user, and fix it as a separate change with its own failing test if they agree.

Many outputs or large text? Save the full output for a set of inputs to a file, and compare after each change. Remove times, random ids and unordered lists before comparing, otherwise the comparison fails at random. This is a scaffold: replace it with a few clear tests when the work is finished.

## When the code cannot be called from a test

Make the smallest change that lets a test in. These changes are done before the tests exist, so keep them mechanical, use the editor's automatic refactoring where there is one, and read the diff twice.

| In the way | Smallest opening |
|---|---|
| Creates its own client or database | Accept it as a parameter with the present one as default |
| Reads the clock, random or environment directly | Accept the value as a parameter with the present one as default |
| Work happens on import or in the constructor | Move it into a function that the old place calls |
| A 300-line function | Extract only the block you must change, passing in what it reads |
| Global state | Set and restore it in the test; do not redesign it now |

Example, file `invoice.py`. Existing callers keep working:

```python
from datetime import date

def is_overdue(invoice, today=None):
    today = today or date.today()
    return invoice.due < today
```

When a change is too tangled to open safely, write the new behaviour as a new, tested function and call it from one line in the old code. The old part stays untested, but does not grow. Say so.

## Order of work

1. Pin today's behaviour → green.
2. Restructure if needed, behaviour unchanged → still green, tests not edited.
3. Write the failing test for the new behaviour → red.
4. Change the code → green. Pinned tests that now fail must be exactly those the request was meant to change. Any other is a side effect that you have just caught.

Keep steps 2 and 4 as separate changes, so that a reviewer can see that the first one changes nothing.

## Stop and ask

- The present behaviour looks wrong and callers may depend on it.
- Reaching a testable point would mean restructuring files outside the task.
- The only way to run the code touches production data or a paid service.
