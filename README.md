# Daily Builds

Small browser tools for real business problems, picked from what clients are asking for right now.

**▶ Live gallery:** [shaikh-saab.github.io/daily-builds](https://shaikh-saab.github.io/daily-builds/)

## How it works
1. **Market check.** Every morning `scripts/market.py` counts the skills mentioned in public job feeds (Remotive, RemoteOK, Jobicy, Arbeitnow and the Hacker News hiring threads) and saves the totals in [`data/market.json`](data/market.json). Counting is plain code.
2. **Build.** An AI coding agent builds one idea on its own branch, with fictional demo data.
3. **Check.** The project is opened in a real browser at desktop and phone size. Script errors, sideways scrolling or missing files stop it.
4. **Approve.** I get the screenshots by email and reply `approve`. Only the exact version I was shown is published.
5. **Live.** It goes to GitHub Pages.

Every tool runs in your browser. Nothing you type or upload leaves your device.

Built by [Mudassir](https://github.com/Shaikh-Saab) · [LinkedIn](https://www.linkedin.com/in/muhammad-mudassir-0b44a4337)
