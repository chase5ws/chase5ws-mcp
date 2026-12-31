# Making a skill load at the right moment

Load when writing a description, or when a skill does not start, or starts for the wrong requests.

## How the choice is made

The model sees only the name and description of all skills, next to the request. It opens one when it expects to do **better with it than alone**. Two consequences:
- Simple requests often load nothing, although the topic fits. That is normal. Test with requests where the skill really helps.
- Pasted material ("review this", with the code below) looks like something to answer at once. If the skill should apply there too, say so in the description: "also when the code is pasted in the message and the answer looks obvious". Such a clause can raise loading a lot, but the effect differs between models and versions: measure it.

## Write the description

1. **What**, in one short clause.
2. **Use when**: situations, file types, problems, and the exact phrases of real users, in their languages. Name cases where the user does not use the technical word: "the numbers do not add up" for a reconciliation skill.
3. **Not for**: the nearest neighbour, with its name.

Write in the third person. Be a little generous, because models tend to load too rarely, but let "not for" hold the line. No steps, no praise, no "powerful".

| Weak | Why | Better |
|---|---|---|
| Helps with documents | fits everything | Turn meeting notes into minutes with decisions and tasks. Use when … |
| Reads the bill, compares lines, writes a table | steps; the model may do just that and skip the skill | Check supplier bills against orders. Use when … |
| For PDF extraction with library X | a tool, not a need | Get tables out of PDF files. Use when a PDF has figures the user wants in a sheet |

## Test set: 20 requests

**10 that should load it**: different wording, short and long, casual, with typing errors, in every language the users speak, some that never name the topic, one or two where another skill is close but this one should win.

**10 that should not: near misses.** They share words with the skill but need something else. "Write a poem" as a counter-example for a PDF skill tests nothing. Good near misses for a bill-checking skill:
- "make an invoice for my client" (other direction)
- "what does net 30 mean on this bill" (a simple question)
- "sum the amounts in this sheet" (other skill)

Note for each near miss which skill should load instead, or none.

Write them like real messages:

> ok so the supplier sent 3 pdfs again and accounting says the total is off by 120, can you find out where, the order list is in orders_march.xlsx

Do not copy words from the description into the requests; that only tests the copy. Let the user look over the list: a wrong test set produces a wrong description.

## Split, measure, choose

1. Split at random into **12 for working** and **8 kept aside**, half and half of each kind in both.
2. Give a fresh conversation the full list of skills it would really have, and the request. Note which skill it loads. Three runs each. A request counts as loaded from two of three.
3. Look only at the errors in the working set. Did not load → the user's situation is missing in the description. Loaded wrongly → too wide, or the "not for" is missing.
4. Change the description for the **kind** of error. Do not add the failed sentence itself.
5. At most five rounds. Test each version on both sets, but do not read the errors of the kept-aside set.
6. Take the version that is best on the **kept-aside** set, not the last one. Equal → the shorter one.

Report: `should load 10/10, near misses 1/10, model, date`. If you cannot test the real choice, give a fresh conversation the list of names and descriptions and ask which one it would open for each request. Say that this is only an approximation.

## Several skills together

- After a change, also run the requests of the neighbours. A wider description can take requests away from them.
- Two descriptions that share most of their words will be mixed up. Name the difference in both.
- The name helps too: a plain word for the task beats a clever one.
- A new model or program version can change the loading without any change to the skill. Keep the test set, and write model, version and date next to every number.

## If it still does not load

| Seen | Try |
|---|---|
| Never loads, not even when named | File in the wrong place, broken frontmatter, name different from the folder |
| Loads when named, not by itself | Users' words are missing; add situations and phrases |
| Loads for long requests, not for short ones | The model feels able alone. Accept it, or name the short requests explicitly |
| Loads, but the steps are not followed | Not a triggering problem: improve the text of the skill |
| Must apply in **every** conversation | It is not a skill. Put a short rule into the permanent instructions |
