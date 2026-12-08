# Quote Desk

Build a client quote in a few minutes and print it or save it as a PDF. Made for freelancers, designers, developers and small studios who quote in Pakistani rupees.

## What it does for a business
- Turns your list of work into a tidy quote with a number, date and validity date.
- Shows subtotal, discount, tax, total, the advance to collect and the balance.
- Writes the total in words (crore, lakh, thousand), which clients often want on a Pakistani invoice or quote.
- Prints cleanly: only the quote sheet is printed, not the form.

## How to use it
1. Fill in your name, the client and the quote details on the left.
2. Add line items: description, quantity and rate in Rs.
3. Set discount, tax and advance percentages (leave blank for none).
4. Check the sheet on the right, then press **Print or save as PDF** and choose "Save as PDF".
5. Press **Load demo quote** to see an example with fictional names.

Your entries are saved in this browser only (local storage) so a refresh does not lose them. Nothing is uploaded.

## How the numbers are worked out
- Line total = quantity x rate, rounded to paisa.
- Subtotal = sum of line totals.
- Discount = subtotal x discount %. It is taken off before tax.
- Tax = (subtotal - discount) x tax %.
- Total = subtotal - discount + tax.
- Advance = total x advance %. Balance = total - advance.
- Valid until = quote date + validity days.

## Limits
- One tax rate for the whole quote. It does not know which tax applies to you; ask your accountant.
- Not a tax invoice and not a contract. It has no legal wording beyond your notes.
- Percentages must be 0 to 100; quantities and rates must be 0 or more.
- Saving as PDF uses the browser print dialog, so the look depends on your browser.
