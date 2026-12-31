# Quant Trading Course

Fourteen slide decks that teach trading the way a quant researcher approaches it: find an edge, prove it on honest data, pay the real costs, size the risk, and run it like a desk. Written to be presented in a workshop or webinar, for retail traders and for people heading to institutional desks. Covers forex, crypto, Indian and US markets, with the rules and platforms in India, the US and Dubai.

**Open the course:** https://shashvat-singham.github.io/quant-trading-course/

## Decks

| # | Deck | What it covers |
|---|------|----------------|
| 01 | [The Quant Mindset](decks/01-quant-mindset.html) | Edge, expected value, cost, drawdown, overfitting |
| 02 | [Markets, Instruments and Microstructure](decks/02-markets-microstructure.html) | Order books, instruments, participants, the full cost stack |
| 03 | [Data and Backtesting Done Right](decks/03-data-backtesting.html) | Data hygiene, honest backtests, walk-forward, research log |
| 04 | [Strategy Families](decks/04-strategy-families.html) | Trend, momentum, mean reversion, carry, events, factors |
| 05 | [Options and Volatility](decks/05-options-volatility.html) | Payoffs, Greeks, buying against selling, tail risk |
| 06 | [Arbitrage in Today's Markets](decks/06-arbitrage.html) | Every arbitrage type, who can do it, the risk in each |
| 07 | [Risk and Portfolio Management](decks/07-risk-portfolio.html) | Sizing, Kelly, drawdown limits, correlation, risk policy |
| 08 | [Execution, Automation and Infrastructure](decks/08-execution-automation.html) | Order types, APIs, system design, reliability |
| 09 | [Platforms and Rules: India, the US and Dubai](decks/09-platforms-regions.html) | Regulators, what is permitted, taxes, platform by level |
| 10 | [From Retail to Institutional](decks/10-retail-to-institutional.html) | Twelve-month roadmap, track record, careers, capstone |
| 11 | [The Maths: Black-Scholes, the Greeks and Pricing](decks/11-option-pricing-maths.html) | The formula step by step, worked example, limits |
| 12 | [The Options Strategy Playbook](decks/12-options-playbook.html) | Straddles, strangles, butterflies, condors, spreads, ratios |
| 13 | [Every Trading Style: What Works and What Does Not](decks/13-trading-styles-catalogue.html) | An honest do / do-not review of every style |
| 14 | [CFDs and Margin Brokers](decks/14-cfd-brokers.html) | How CFD brokers work, leverage and stop-outs, legal entities, rules in Dubai and elsewhere |

## Presenting

Open any deck in a browser. Nothing to install; download the folder and it works offline.

| Key | Action |
|-----|--------|
| `→` / `Space` | Next step or slide |
| `←` | Back |
| `F` | Fullscreen |
| `N` | Speaker notes (a script for every slide) |
| `O` | Overview grid |
| `T` | Light / dark theme |
| `P` | Print, or save the deck as a PDF |

Charts animate when their slide appears. Hover a chart for a replay button.

## Editing and adding decks

Each deck is one HTML file in `decks/`. A slide is a `<section class="slide">`; points reveal in order with `data-f="1"`, `data-f="2"`. Charts are one line:

```html
<div class="viz" data-viz="payoff" data-opts='{"type":"iron-condor"}' data-caption="Iron condor"></div>
```

Available charts are listed at the top of each function in `assets/viz.js` (equity paths, drawdown, live order book, cost by horizon, overfitting, walk-forward, fat tails, Kelly, risk of ruin, efficient frontier, correlation, futures basis, funding carry, option payoffs, Black-Scholes value, Greeks, volatility smile, trend, mean reversion, triangular arbitrage, flow diagrams, generic bars and lines).

To embed a recorded video, put the file in `assets/` and add `<video class="clip" src="../assets/your-clip.mp4" controls data-auto muted></video>` to a slide.

Check every deck before publishing:

```
node tools/check.mjs
```

## Notes on accuracy

Charts marked **Simulated** or **Illustrative** are drawn from generated numbers to explain an idea; they are not market history. Rules, taxes and fees are dated on the slide where they appear and change often: check the official source named on the slide before relying on any of them.

## Disclaimer

Educational material only. Nothing here is investment advice, a recommendation to buy or sell any instrument, or a promise of any result. Trading, especially with leverage, can lose more than the amount deposited.

## Licence

Slides and text: [CC BY 4.0](LICENSE). Use them, adapt them, teach from them; keep the attribution.
