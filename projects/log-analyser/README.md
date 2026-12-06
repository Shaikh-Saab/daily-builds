# Server Log Reader

Paste or open an Apache or nginx access log and get a plain answer to three questions: what is failing, when was it busiest, and which pages are slow. Everything runs in your browser. The log is never uploaded.

## Who it helps
A small shop, school or agency owner whose developer or hosting company says "check the logs", and who needs a quick, readable answer without installing anything.

## How to use
1. Open `index.html`.
2. Choose a log file or paste lines into the box. Press **Read the log**.
3. Optional: change the "slow" limit (default 1 second).
4. Press **Try demo data** to see a made-up log for an invented Lahore online shop.

## What it reads
The common and combined log formats, for example:

`203.0.113.5 - - [05/Dec/2026:10:15:32 +0500] "GET /cart HTTP/1.1" 200 5120 "-" "Mozilla/5.0" 0.231`

If the line ends with a number (nginx `$request_time` or Apache `%T` in seconds), it is used for slow-page checks. Without it, the slow section is hidden.

## How the numbers are worked out
- **Failed %** = (4xx + 5xx responses) / all readable requests, to one decimal.
- **Server errors %** = 5xx responses / all readable requests.
- **Busiest hour** = the clock hour (as written in the log, no timezone conversion) with the most requests.
- **Slow pages** = requests at or above the slow limit, grouped by path (query strings removed), sorted by how often they were slow.
- **Top lists** show the five most frequent values.

## Limits
- Only access logs in common/combined format; error logs and JSON logs are not read. Unreadable lines are counted and a few are shown.
- Very large files (over about 100 MB) may be slow in a browser.
- The hour is the local time written in the log. IP addresses are shown as they appear in the file.
