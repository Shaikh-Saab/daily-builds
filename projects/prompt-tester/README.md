# Prompt Bench

## What it does for a business
If your shop or office uses an AI tool to draft customer replies, quotations or reports, the wording of the prompt decides how good the results are. Prompt Bench lets you keep two versions side by side (A and B), fill them with your own test cases, and see which one is written better, before staff start using it.

## How to use
1. Write Version A and Version B. Mark the parts that change with double braces, for example `{{customer}}` or `{{days}}`.
2. Add test cases: one block per case, a blank line between blocks, each line `name: value`. A `case: Label` line names a case.
3. Optionally list phrases every prompt must contain (for example `Rs`) or must never contain (for example `guarantee`).
4. Press "Score both versions". Press "Load demo data" to see a fictional example.

## How the numbers are worked out
Each case fills the variables, then the filled prompt is checked against a list: says who the AI is, states a task, names the audience, describes the output format, sets a length limit, sets the tone, gives a rule, includes an example, has no empty variable, and is under 600 tokens. Your own required and banned phrases add more checks. Score = checks passed / checks total. A version's result is the average over all cases. Grades: Strong 85% and up, Decent 65%, Weak 40%, Poor below. Tokens are estimated as characters / 4.

## Limits
- It checks how the prompt is written, not whether the AI's answer is right. It never calls any AI.
- Checks look for common English words, so a prompt written in Urdu or another language will score low on some items.
- Token counts are rough estimates.
- Nothing is saved; reloading the page clears your text.
- Run `node logic.test.js` to test the calculations.
