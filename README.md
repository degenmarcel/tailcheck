# TailCheck

A Telegram bot that checks a Solana token before you buy it, then watches it for you.

Bot: https://t.me/TailCheckerBot (replies only while the bot is running)

Built for the Long Tail hackathon, Trading & Financial Markets track.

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
- Main pool less than 7 days old
- Price moved 30% or more in 24h

These are basic checks. No warnings does not mean a token is safe.

## Setup

You need Node.js 20 or later, a Telegram bot token from @BotFather and a free CoinGecko Demo API key.

1. `npm install`
2. Copy `.env.example` to `.env` and fill in both values
3. `npm start`

## How CoinGecko API is used

All market data comes from the onchain token endpoint, `/onchain/networks/solana/tokens/{address}?include=top_pools`. It drives the token check, the warnings and every alert.

Data powered by [CoinGecko API](https://www.coingecko.com/en/api).

## How Solana is used

TailCheck reads Solana onchain market data (tokens and DEX pools) and links to Jupiter for swaps. The user approves any swap in their own wallet. The bot never asks for private keys or moves funds.

## Screenshots

![Token check](screenshots/token.png)
![Alerts set](screenshots/alerts.png)
![Alert received](screenshots/notification.png)

## Built during the hackathon

TailCheck was written in December 2026 as a new build for this hackathon.
