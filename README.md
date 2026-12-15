# TailCheck

A Telegram bot that checks a Solana token before you buy it, then watches it for you.

- Bot: https://t.me/TailCheckerBot
- Website: https://tailcheck-website.netlify.app/
- Demo video: https://youtu.be/L-YLVh0_CBc

Built for the Long Tail hackathon (CoinGecko API x Superteam), Trading & Financial Markets track.

> The bot runs from my own computer for now, so it only replies while it is switched on. The demo video shows it working.

## What it does

- `/token <address>`: price, 24h change, liquidity, 24h volume, warnings and a Jupiter link
- `/alert <address> above <price>` or `below <price>`: price alert
- `/alert <address> liquidity <drop %>`: alert when liquidity falls by that much
- `/alerts`: list your alerts
- `/removealert <number>`: remove one

Alerts are checked every 2 minutes and fire once.

## Warnings

- Liquidity under $100k (very low under $10k)
- 24h volume under $10k
- Main pool less than 7 days old (less than 1 day is flagged separately)
- Price moved 30% or more in 24h

These are basic checks on market data. No warnings does not mean a token is safe, and this is not financial advice.

## Screenshots

![Token check](screenshots/token.png)
![Alerts set](screenshots/alerts.png)
![Alert received](screenshots/notification.png)

## Setup

You need Node.js 20 or later, a bot token from @BotFather and a free CoinGecko Demo API key.

1. `npm install`
2. Copy `.env.example` to `.env` and fill in both values
3. `npm start`

Never commit `.env`. It is listed in `.gitignore`, along with `alerts.json`.

## How CoinGecko API is used

All market data comes from CoinGecko's onchain token endpoint:

`/onchain/networks/solana/tokens/{address}?include=top_pools`

It gives the price, liquidity, 24h volume, 24h change and pool age. That data drives the token check, the warnings and every alert. Data is credited as "Data powered by CoinGecko API" in the bot's replies.

API key note: I could not get the complimentary Analyst key before registration closed, so TailCheck was built and tested with a free CoinGecko Demo plan key. Because Demo limits are lower, the bot checks each tracked token once every 2 minutes, and only once per token however many alerts it has.

Data powered by [CoinGecko API](https://www.coingecko.com/en/api).

## How Solana is used

TailCheck reads Solana onchain market data (tokens and DEX pools) and links to Jupiter for swaps. The user approves any swap in their own wallet. The bot never asks for private keys and never moves funds.

## Limits and next steps

- Runs from one computer, so it needs always-on hosting to be available 24/7
- Alerts are stored in a local `alerts.json` file, so a hosted version would need a volume or database
- Only price, liquidity and pool-age style checks for now; no holder or contract-security checks yet

## Built during the hackathon

TailCheck was written from scratch on 14 and 15 December 2026 for this hackathon. It reuses no earlier project code.

## Author

Built by Emmanuel Marcel: [X](https://x.com/Degen_Marcel) · [GitHub](https://github.com/degenmarcel)
