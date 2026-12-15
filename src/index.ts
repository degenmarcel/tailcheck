import "dotenv/config";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Bot, InlineKeyboard } from "grammy";

const { BOT_TOKEN, COINGECKO_API_KEY } = process.env;
if (!BOT_TOKEN || !COINGECKO_API_KEY) {
  throw new Error("Add BOT_TOKEN and COINGECKO_API_KEY to your .env file");
}

const API = "https://api.coingecko.com/api/v3";
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type Token = {
  name: string;
  symbol: string;
  price: number | null;
  change24h: number | null;
  liquidity: number | null;
  volume24h: number | null;
  poolCreated: string | null;
};

const num = (v: unknown): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);

async function getToken(address: string): Promise<Token | null> {
  const res = await fetch(
    `${API}/onchain/networks/solana/tokens/${address}?include=top_pools`,
    { headers: { "x-cg-demo-api-key": COINGECKO_API_KEY! } },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`CoinGecko error ${res.status}`);

  const body: any = await res.json();
  const t = body.data.attributes;
  const pool = body.included?.[0];
  // The pool's 24h change is for its base token, so only use it if that is our token
  const isBase = pool?.relationships?.base_token?.data?.id === `solana_${address}`;

  return {
    name: t.name,
    symbol: t.symbol,
    price: num(t.price_usd),
    change24h: isBase ? num(pool.attributes.price_change_percentage?.h24) : null,
    liquidity: num(t.total_reserve_in_usd),
    volume24h: num(t.volume_usd?.h24),
    poolCreated: pool?.attributes?.pool_created_at ?? null,
  };
}

const usd = (v: number | null) =>
  v === null
    ? "n/a"
    : "$" + new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(v);

const price = (v: number | null) =>
  v === null
    ? "n/a"
    : "$" + new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4 }).format(v);

function warnings(t: Token): string[] {
  const list: string[] = [];
  if (t.liquidity === null) list.push("Liquidity unknown");
  else if (t.liquidity < 10_000) list.push("Very low liquidity (under $10k)");
  else if (t.liquidity < 100_000) list.push("Low liquidity (under $100k)");

  if (t.volume24h !== null && t.volume24h < 10_000) list.push("Very little trading in 24h");

  if (t.poolCreated) {
    const hours = (Date.now() - Date.parse(t.poolCreated)) / 3_600_000;
    if (hours < 24) list.push("Main pool is less than 1 day old");
    else if (hours < 168) list.push("Main pool is less than 7 days old");
  }

  if (t.change24h !== null && Math.abs(t.change24h) >= 30) {
    list.push("Price moved 30% or more in 24h");
  }
  return list;
}

const bot = new Bot(BOT_TOKEN);

bot.command("start", (ctx) =>
  ctx.reply("🔍 TailCheck: check a Solana token before you buy.\n\nSend /token <address>\n/alert <address> above <price>\n/alert <address> below <price>\n/alert <address> liquidity <drop %>\n/alerts\n/removealert <number>"),
);

bot.command("token", async (ctx) => {
  const address = ctx.match.trim();
  if (!ADDRESS.test(address)) {
    return ctx.reply("Send it like this: /token <Solana token address>");
  }

  try {
    const t = await getToken(address);
    if (!t) return ctx.reply("CoinGecko has no data for that token.");

    const flags = warnings(t);
    const change = t.change24h === null ? "n/a" : `${t.change24h.toFixed(2)}%`;
    const text = [
      `🔍 ${t.name} (${t.symbol})`,
      "",
      `💰 Price: ${price(t.price)}`,
      `${(t.change24h ?? 0) < 0 ? "📉" : "📈"} 24h change: ${change}`,
      `💧 Liquidity: ${usd(t.liquidity)}`,
      `📊 24h volume: ${usd(t.volume24h)}`,
      "",
      flags.length
        ? flags.map((f) => `⚠️ ${f}`).join("\n")
        : "ℹ️ No warnings from our basic checks. This does not mean it is safe.",
      "",
      "Data powered by CoinGecko API",
    ].join("\n");

    const keyboard = new InlineKeyboard().url(
      "Buy on Jupiter",
      `https://jup.ag/swap?sell=So11111111111111111111111111111111111111112&buy=${address}`,
    );
    await ctx.reply(text, { reply_markup: keyboard });
  } catch (err) {
    console.error(err);
    await ctx.reply("Couldn't get the data right now. Try again in a minute.");
  }
});

type Alert = {
  id: number;
  chatId: number;
  address: string;
  symbol: string;
  kind: "above" | "below" | "liquidity";
  target: number; // a price, or a % drop for liquidity
  base: number; // liquidity when the alert was set
};

const FILE = "alerts.json";
let alerts: Alert[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];
const save = () => writeFileSync(FILE, JSON.stringify(alerts, null, 2));

const describe = (a: Alert) =>
  a.kind === "liquidity"
    ? `💧 ${a.symbol}: liquidity drops ${a.target}% from ${usd(a.base)}`
    : `${a.kind === "above" ? "📈" : "📉"} ${a.symbol}: price ${a.kind} ${price(a.target)}`;

bot.command("alert", async (ctx) => {
  const [address = "", kind = "", value = ""] = ctx.match.trim().split(/\s+/);
const target = Number(value.replace(/^\$/, ""));
  if (
    !ADDRESS.test(address) ||
    (kind !== "above" && kind !== "below" && kind !== "liquidity") ||
    !(target > 0) ||
    (kind === "liquidity" && target >= 100)
  ) {
    return ctx.reply(
      "Use one of these:\n/alert <address> above <price>\n/alert <address> below <price>\n/alert <address> liquidity <drop %>",
    );
  }
  if (alerts.filter((a) => a.chatId === ctx.chat.id).length >= 10) {
    return ctx.reply("You have 10 alerts already. Remove one first.");
  }

  try {
    const t = await getToken(address);
    if (!t) return ctx.reply("CoinGecko has no data for that token.");
    if (kind === "liquidity" && !t.liquidity) return ctx.reply("No liquidity data for that token.");
    if (kind !== "liquidity") {
      if (t.price === null) return ctx.reply("No price data for that token.");
      if (kind === "above" ? t.price >= target : t.price <= target) {
        return ctx.reply(`The price is already ${price(t.price)}. Pick another target.`);
      }
    }

    const alert: Alert = {
      id: Math.max(0, ...alerts.map((a) => a.id)) + 1,
      chatId: ctx.chat.id,
      address,
      symbol: t.symbol,
      kind,
      target,
      base: t.liquidity ?? 0,
    };
    alerts.push(alert);
    save();
    await ctx.reply(`✅ Alert ${alert.id} set.\n${describe(alert)}`);
  } catch (err) {
    console.error(err);
    await ctx.reply("Couldn't set the alert. Try again in a minute.");
  }
});

bot.command("alerts", (ctx) => {
  const mine = alerts.filter((a) => a.chatId === ctx.chat.id);
  return ctx.reply(
    mine.length ? mine.map((a) => `${a.id}. ${describe(a)}`).join("\n") : "You have no alerts.",
  );
});

bot.command("removealert", (ctx) => {
  const id = Number(ctx.match.trim());
  const found = alerts.find((a) => a.id === id && a.chatId === ctx.chat.id);
  if (!found) return ctx.reply("Send /removealert <number>. See the numbers with /alerts.");
  alerts = alerts.filter((a) => a !== found);
  save();
  return ctx.reply(`🗑️ Alert ${id} removed.`);
});

async function checkAlerts() {
  // One request per token, however many alerts it has
  for (const address of new Set(alerts.map((a) => a.address))) {
    try {
      const t = await getToken(address);
      if (!t) continue;
      console.log(new Date().toLocaleTimeString(), t.symbol, t.price);
      for (const a of alerts.filter((x) => x.address === address)) {
        const hit =
          a.kind === "above" ? t.price !== null && t.price >= a.target
          : a.kind === "below" ? t.price !== null && t.price <= a.target
          : t.liquidity !== null && t.liquidity <= a.base * (1 - a.target / 100);
        if (!hit) continue;

        await bot.api.sendMessage(
          a.chatId,
          `🔔 ${describe(a)}\n\n💰 Price now: ${price(t.price)}\n💧 Liquidity now: ${usd(t.liquidity)}\n\nData powered by CoinGecko API`,
          {
            reply_markup: new InlineKeyboard().url(
              "Open on Jupiter",
              `https://jup.ag/swap?sell=So11111111111111111111111111111111111111112&buy=${address}`,
            ),
          },
        );
        alerts = alerts.filter((x) => x.id !== a.id);
        save();
      }
    } catch (err) {
      console.error(err);
    }
  }
  setTimeout(checkAlerts, 120_000); // every 2 minutes, to save free API credits
}

checkAlerts();
bot.catch((err) => console.error(err.error));
bot.api
  .setMyCommands([
    { command: "start", description: "How to use TailCheck" },
    { command: "token", description: "Check a Solana token" },
    { command: "alert", description: "Set a price or liquidity alert" },
    { command: "alerts", description: "See your alerts" },
    { command: "removealert", description: "Remove an alert" },
  ])
  .catch(console.error);
bot.start();
console.log("TailCheck is running");
