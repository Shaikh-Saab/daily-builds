# Sales Sheet Dashboard

Turns a sales or expense CSV into a one-page summary: totals, a monthly bar chart and the biggest groups (products, cities, staff). Built for shop owners and freelancers who keep records in a spreadsheet but never get round to analysing them.

## How to use
1. Paste CSV text, or open a `.csv` file (export from Excel or Google Sheets). The first row must be the column names.
2. The tool guesses the date, amount and group columns. Change them in the drop-downs if it guessed wrong, then press **Build dashboard**.
3. **Load demo data** shows a made-up clothing shop (invented figures).

## How the numbers are worked out
- Amounts like `Rs 12,500`, `1,250.50` and `(300)` (negative) are read as numbers. Rows with no readable number are skipped and counted.
- Dates may be `2026-03-09`, `09/03/2026` (day first) or `9-Mar-2026`. Totals are added up per calendar month.
- Average per row is total divided by rows used. Last month vs before compares the final two months.
- Group share is the top group's total divided by the grand total.
- Rupee amounts are shown in the lakh style, for example Rs 12,34,567.

## Limits
- Whole-file work happens in your browser; files over 5 MB are refused.
- One amount column at a time; no currency conversion.
- Dates that cannot be read are left out of the monthly chart but still count in the total.
- Not a replacement for proper accounts.

Tests: `node logic.test.js`
