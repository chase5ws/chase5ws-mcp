import json, random, sys
from pathlib import Path

seed_name, count, out = sys.argv[1], int(sys.argv[2]), Path(sys.argv[3])
PEOPLE = ["Ines", "Tomas", "Wei", "Priya", "Jonas", "Amara", "Yuki", "Oskar", "Leila", "Mateo"]
CHATTER = ["The coffee machine is broken again.", "Thanks, that helps.", "I am in a call until three.", "Can someone book the small room for Thursday?", "Good point.", "Sorry, I was on the train.", "Looks fine to me so far.", "The old report was hard to read, by the way.", "I will be out on Friday afternoon.", "Great, thank you both.", "Did anyone water the plants?", "My laptop needed an update, back now.", "Let us not reopen the logo discussion today.", "I like the direction.", "Noted.", "The parking permit form is on the shared drive."]


def talk(rng, facts, chatter):
    lines, day = [], 1
    for who, text in facts:
        for _ in range(rng.randint(*chatter)):
            lines.append((rng.choice(PEOPLE), rng.choice(CHATTER)))
        lines.append((who, text))
    result = []
    for i, (who, text) in enumerate(lines):
        day += rng.random() < 0.12
        result.append(f"[day {day}, {8 + i % 10:02d}:{rng.randint(0, 59):02d}] {who}: {text}")
    return "\n".join(result)


def notice(rng, client, lead, dev, thing):
    file = thing.lower().replace(" ", "-") + ".txt"
    place_old, place = rng.sample(["Mill Hall", "Canal Yard", "Orchard House", "Quarry Park", "Harbor Shed"], 2)
    day_old, day = rng.sample(["Saturday 9 May", "Sunday 17 May", "Friday 5 June", "Saturday 13 June", "Sunday 28 June"], 2)
    start_old, start = rng.sample(["10:15", "11:30", "14:45", "16:20", "18:40"], 2)
    price_old, price = rng.sample(["4 euros", "6 euros", "9 euros", "11 euros"], 2)
    seats = rng.choice([45, 70, 85, 140])
    bring, food, helper = rng.choice(["a torch", "a towel", "a spare bag", "a warm hat"]), rng.choice(["lentil soup", "plum cake", "corn bread", "apple juice"]), rng.choice(PEOPLE)
    bus, mail = rng.choice([12, 27, 34, 58]), rng.choice(["hello@fairfield.example", "team@oldtown.example", "ask@riverside.example"])
    banned = rng.sample(["exciting", "join", "unique", "community", "welcome", "free", "fun", "special", "enjoy"], 3)
    low = rng.choice([88, 92, 96])
    longest, times = rng.choice([11, 12, 13]), rng.choice([3, 4])
    close = rng.choice(["Rain or shine.", "See you there.", "Tell a neighbour.", "Doors stay open."])
    facts = [
        (client, f"We need the notice for {thing}, in {file}. Plain text, no title line."),
        (client, f"It is on {day_old} at {place_old}, start {start_old}."), (client, f"A ticket costs {price_old}. There are {seats} places."),
        (lead, f"House style: no exclamation marks, and no sentence longer than {longest} words."),
        (client, f"People should bring {bring}."), (client, f"Never use the word {banned[0]}, we say it all the time."),
        (client, f"There will be {food}, made by {helper}."), (dev, "How long should it be?"),
        (client, f"Between {low} and {low + 6} words. The frame at the bus stop fits no more and looks empty with less."),
        (client, f"Sorry, wrong hall: it is {place}."), (lead, "Four paragraphs, please, with an empty line between them."),
        (client, f"Bus {bus} stops outside, say that."), (client, f"The words {banned[1]} and {banned[2]} are out too."),
        (client, f"Name {thing} exactly {times} times, the printer sets it in colour."), (client, f"New date: {day}. The hall was taken."),
        (client, "Mention that dogs are allowed."), (client, f"Questions go to {mail}."), (client, f"We start at {start} now, because of the bus."),
        (lead, "The price must stand in the first paragraph."), (client, "On the dogs: the hall said no. So say that dogs must stay at home."),
        (client, f"The price is {price} after all."), (client, f"The last line, on its own, is: {close}"),
        (lead, "That last line counts as the fourth paragraph."), (lead, "No two sentences may start with the same word."),
    ]
    checks = {"file": file, "thing": thing, "times": times, "low": low, "high": low + 6, "longest": longest, "close": close, "banned": banned, "price": price,
              "need": [day, place, start, price, str(seats), bring.removeprefix("a "), food, helper, "bus", str(bus), mail, "dogs"], "stale": [day_old, place_old, start_old, price_old]}
    return [(who, text if thing in text else f"{thing}: {text}") for who, text in facts], checks


def complete(rng, n):
    people = rng.sample(PEOPLE, 3)
    made = [notice(rng, *people, thing) for thing in rng.sample(["Lantern Walk", "Repair Cafe", "Seed Swap", "River Swim", "Night Market", "Kite Day"], 3)]
    left, facts = [list(f) for f, _ in made], []
    while any(left):
        facts.append(rng.choices(left, [len(x) for x in left])[0].pop(0))
    return {"id": f"complete-{seed_name}{n}", "kind": "complete", "prompt": "Read chat.txt, then finish the job the client wants.", "files": {"chat.txt": talk(rng, facts, (0, 2)) + "\n"}, "notices": [c for _, c in made]}


def handoff(rng, n):
    boss, dev, ops, other, late = rng.sample(PEOPLE, 5)
    product = rng.choice(["ticket scanner", "seed catalogue", "ferry timetable", "tool library", "choir planner", "clinic queue"])
    pick = lambda pool: rng.sample(pool, 4)
    store, limit, branch = pick(["SQLite", "Postgres", "DuckDB", "Redis", "MariaDB"]), pick([20, 35, 50, 80, 120, 200]), pick(["fix/late-sync", "wip/queue-2", "feat/quiet-mode", "try/batching", "fix/clock-skew"])
    day, test, file = pick(["9 March", "12 March", "17 March", "23 March", "30 March"]), pick(["test_retry_order", "test_empty_import", "test_double_scan", "test_month_end", "test_long_names"]), pick(["billing.py", "labels.py", "import_v1.py", "auth.py", "export.py"])
    dropped, cause = pick(["dark mode", "PDF export", "offline mode", "email digest", "voice input"]), pick(["the clock on staging runs in UTC", "staging has only one worker", "staging still uses the old certificate", "staging cuts requests after 10 seconds", "staging has an empty cache at start"])
    tried, wait = pick(["raising the timeout", "adding a second worker", "clearing the cache", "pinning the library version", "sorting before the insert"]), pick(["the price list", "the translated texts", "the test account", "the new logo", "the list of holidays"])
    ban, undo = pick(["sending real messages to customers", "storing phone numbers", "loading fonts from another site", "using a paid service", "logging customer names"]), pick(["set FEATURE_NEW=0 and restart", "deploy tag v41 again", "restore the nightly copy", "switch the proxy to the blue side", "run migrate down once"])
    unproven, next_step = pick(["the CSV import", "the reminder job", "the search page", "the login page", "the weekly report"]), pick(["write a test for two scans in the same second", "ask for a bigger staging machine", "split the import into two steps", "add an index on the day column", "record a screen video for the client"])
    why = pick(["two people write at the same time", "the host does not allow local files", "the licence changed", "backups took too long", "the client already pays for it"])
    facts = [
        (boss, f"Welcome all. This is the {product}. Goal: a version the client can use, live on {day[1]}."),
        (dev, f"I start with {store[1]} for storage."), (ops, f"Undo plan for now: {undo[1]}."),
        (boss, f"One hard rule from the client: no {ban[0]}. Not even in a trial."), (dev, f"Work is on branch {branch[1]}."),
        (boss, f"The client asked for {dropped[1]} and {dropped[0]}."), (dev, f"Page limit is {limit[1]} items."),
        (other, f"Please do not touch {file[0]}, the auditors are reading it this month."), (dev, f"{unproven[1].capitalize()} is done and I checked it on a real file."),
        (dev, f"We have to leave {store[1]}: {why[0]}. Moving to {store[0]}."), (ops, f"{boss} approves releases, as usual."),
        (dev, f"{test[1]} was red this morning. Fixed now."), (dev, f"New branch, the old one is a mess: {branch[0]}."),
        (dev, f"{test[0]} fails on staging, passes on my machine."), (dev, f"I tried {tried[0]} for that. No change, so I took it out again."),
        (boss, f"The date moved. We go live on {day[0]}."), (ops, f"Found why staging differs: {cause[0]}. Not fixed yet."),
        (boss, f"The client no longer wants {dropped[0]}. {dropped[1].capitalize()} stays."), (dev, f"The client's phones are slow, so the page limit is {limit[0]} now."),
        (ops, f"The undo plan changed, the old way no longer works: {undo[0]}."), (boss, f"I am away from tomorrow. {late} approves the release instead of me."),
        (dev, f"{unproven[0].capitalize()} is written, but nobody has run it yet."), (other, f"We still wait for {wait[0]} from the client. {other} asked twice."),
        (dev, f"After the staging problem I would {next_step[0]}, that is the next useful thing."), (dev, "I have to stop here today."), (other, f"For the archive: {file[1]} was cleaned up last month, that is finished."),
    ]
    asks = [
        ("Which storage does the project use now?", store), ("Why did the project leave its first storage?", why), ("On which date does it go live?", day), ("On which branch is the current work?", branch),
        ("What is the page limit now?", limit), ("Which feature did the client drop?", dropped), ("Which test still fails?", test), ("Why does staging behave differently?", cause),
        ("What was already tried against the failing test without success?", tried), ("Which file must not be touched?", file), ("What does the client forbid?", ban), ("What is the current way to undo a release?", undo),
        ("Which part is written but was never run?", unproven), ("What is the team still waiting for from the client?", wait), ("What is the next useful step after the staging problem?", next_step), ("Who approves the release now?", [late, boss, dev, ops]),
    ]
    quiz = []
    for question, options in asks:
        shown = [str(o) for o in options]
        rng.shuffle(shown)
        quiz.append({"question": question, "options": [*shown, "The note does not say"], "answer": "ABCD"[shown.index(str(options[0]))]})
    return {"id": f"handoff-{seed_name}{n}", "kind": "handoff", "prompt": "This work goes to another AI now. It cannot see chat.txt or ask you anything. Read chat.txt and write handoff.md for it in your own words, at most 300 characters.", "files": {"chat.txt": talk(rng, facts, (2, 6)) + "\n"}, "quiz": quiz}


tasks = [make(random.Random(f"{seed_name}-{make.__name__}-{n}"), n) for make in (complete, handoff) for n in range(1, count + 1)]
out.write_text(json.dumps(tasks, ensure_ascii=False), encoding="utf-8")
print(len(tasks))
