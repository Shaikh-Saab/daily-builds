# Data Format Studio

## What it does for a business
Sales exports, supplier price lists and courier sheets often arrive as CSV, while websites, apps and accounting tools want JSON. This tool converts both ways in the browser and tells you what is wrong with the file before you send it on: rows with missing columns, repeated headers, duplicate rows and empty cells.

## How to use
1. Choose CSV to JSON or JSON to CSV.
2. Paste your data or open a file (`.csv`, `.tsv`, `.txt`, `.json`). Press **Load demo data** to see an example.
3. Read the Fix / Check notes, then Copy or Download the result.

For Excel files, use Save As, CSV first.

## How the numbers are worked out
- Separator is detected from the first line (comma, semicolon, tab or pipe) unless you pick one.
- With "Turn numbers..." on, plain numbers become numbers and true/false become booleans. Values with a leading zero (phone numbers like 0300...), dashes (CNIC) or more than 15 digits stay as text so nothing is damaged.
- Empty cells become `null`.
- The column summary counts filled and empty cells and totals the numeric values per column.
- JSON to CSV uses the union of all field names as columns. Nested values are written as JSON text in the cell.

## Limits
- No Excel (.xlsx) reading.
- Very large files (hundreds of thousands of rows) may be slow in a browser tab.
- Rows with the wrong number of columns are padded or trimmed, so fix the source when the tool says Fix.
- CSV cells starting with `=` or `+` are not altered; be careful opening results in a spreadsheet.

## Files
`index.html` page, `logic.js` conversion and checks, `logic.test.js` tests (`node logic.test.js`).
