# crawldart MCP

crawldart MCP turns public crawldart scrapers into MCP tools. Each tool runs one Apify actor on your own Apify account. You pay Apify per result (a start event of $0.00005, plus the price per 1,000 rows below). This package does not host the scrapers and it does not store your token.

You need Node.js 20 or newer and an Apify API token from [console.apify.com/account/integrations](https://console.apify.com/account/integrations). Put it in `APIFY_TOKEN`.

Two extra tools do not call Apify and do not charge: `crawldart_list_tools` (the catalogue and prices) and `crawldart_estimate_cost` (`tool`, `rows`, and optional `plan` of `free` or `gold`).

## Hero tools

These four are the ones to try first. `query` is required. `maxResults` defaults to 20. `maxTotalChargeUsd` is optional on every scraper: Apify stops the actor at that cap and keeps the rows it already found.

### AliExpress prices (`crawldart_aliexpress`)

Product prices for a keyword or a search URL, from the public logged-out search page. Each row has title, price, old price, currency, discount, rating, orders, and image. The currency is the one the page returned. No login. Free $2.00 per 1,000, Gold $1.20. Actor: `crawldart/aliexpress-scraper`.

### Booking.com hotels (`crawldart_booking_com`)

Hotel rows from a public city page, for a destination such as `Paris, FR` or a city page URL. Each row has name, address, stars, review score, review count, from-price per night, currency, and image. There is no dated search and no login. Check-in dates are not used to price the hotels. Free $2.50 per 1,000, Gold $1.50. Actor: `crawldart/booking-com-scraper`.

### India company check (`crawldart_india_company_check`)

Look up an Indian company CIN by company name, CIN, or ZaubaCorp company URL. Each row has CIN, status, incorporation date, capital, registered address, and current directors when the page lists them. No GSTIN and no login. Free $4.50 per 1,000, Gold $2.70. Actor: `crawldart/india-company-check`.

### IndiaMART suppliers (`crawldart_indiamart`)

Supplier rows for a product keyword, category URL, or city, from public category pages. Each row has company, product, price, city, GST verified flag, years, and rating. GST verified is the card flag, not a GSTIN. Phone numbers and email addresses are not included. No login. Free $1.50 per 1,000, Gold $0.90. Actor: `crawldart/indiamart-scraper`.

## All tools

Prices are the Free and Gold rates stored in `catalog.json` (taken from each actor README). One result event per row, plus the $0.00005 start. The server never asks an actor for more than 200 rows. Some actors cap lower, and that cap is the Max column. `query` is required on every scraper.

| Tool | Actor | Free / 1,000 | Gold / 1,000 | Max |
|---|---|---:|---:|---:|
| `crawldart_aliexpress` | `crawldart/aliexpress-scraper` | $2.00 | $1.20 | 200 |
| `crawldart_booking_com` | `crawldart/booking-com-scraper` | $2.50 | $1.50 | 100 |
| `crawldart_india_company_check` | `crawldart/india-company-check` | $4.50 | $2.70 | 50 |
| `crawldart_indiamart` | `crawldart/indiamart-scraper` | $1.50 | $0.90 | 200 |
| `crawldart_tradeindia` | `crawldart/tradeindia-scraper` | $3.60 | $2.16 | 200 |
| `crawldart_exportersindia` | `crawldart/exportersindia-scraper` | $3.59 | $2.15 | 200 |
| `crawldart_goodfirms` | `crawldart/goodfirms-scraper` | $4.00 | $2.40 | 200 |
| `crawldart_takealot` | `crawldart/takealot-scraper` | $0.90 | $0.54 | 200 |
| `crawldart_bring_a_trailer` | `crawldart/bring-a-trailer-scraper` | $2.50 | $1.50 | 200 |
| `crawldart_quintoandar_rentals` | `crawldart/quintoandar-rentals-scraper` | $1.80 | $1.08 | 200 |
| `crawldart_rakuten_japan` | `crawldart/rakuten-japan-scraper` | $1.35 | $0.81 | 200 |
| `crawldart_steam_store` | `crawldart/steam-store-scraper` | $0.81 | $0.49 | 200 |
| `crawldart_luma_events` | `crawldart/luma-events-scraper` | $2.70 | $1.62 | 200 |
| `crawldart_tokopedia` | `crawldart/tokopedia-scraper` | $1.35 | $0.81 | 200 |
| `crawldart_jumia` | `crawldart/jumia-scraper` | $3.60 | $2.16 | 200 |
| `crawldart_foodpanda` | `crawldart/foodpanda-scraper` | $3.60 | $2.16 | 200 |
| `crawldart_github` | `crawldart/github-scraper` | $1.04 | $0.62 | 200 |
| `crawldart_youtube` | `crawldart/youtube-scraper` | $0.45 | $0.27 | 200 |
| `crawldart_hackernews` | `crawldart/hackernews-scraper` | $0.18 | $0.11 | 200 |
| `crawldart_google_play_reviews` | `crawldart/google-play-reviews-scraper` | $0.09 | $0.05 | 40 |
| `crawldart_wikipedia` | `crawldart/wikipedia-scraper` | $1.04 | $0.62 | 40 |
| `crawldart_amazon_products` | `crawldart/amazon-product-scraper` | $6.30 | $6.30 | 100 |
| `crawldart_google_maps_places` | `crawldart/google-maps-places-scraper` | $3.60 | $2.16 | 20 |
| `crawldart_whop` | `crawldart/whop-scraper` | $1.35 | $0.81 | 200 |

A successful call returns one summary line (row count and estimated Free-plan cost) and then compact JSON rows.

## Install

The npm package name is `@crawldart/mcp`. The command name is `crawldart-mcp`.

```bash
npx -y @crawldart/mcp
```

### Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (on Linux, `~/.config/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "crawldart": {
      "command": "npx",
      "args": ["-y", "@crawldart/mcp"],
      "env": {
        "APIFY_TOKEN": "apify_api_YOUR_TOKEN"
      }
    }
  }
}
```

Restart Claude Desktop after saving.

### Cursor

Edit `~/.cursor/mcp.json` and use the same `mcpServers` block.

From a checkout of this repo, before the package is on npm, build it and point `command` at the file:

```bash
npm install
npm run build
```

```json
{
  "mcpServers": {
    "crawldart": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/crawldart-mcp/dist/src/index.js"],
      "env": {
        "APIFY_TOKEN": "apify_api_YOUR_TOKEN"
      }
    }
  }
}
```

## Apify-hosted option

You can skip this package and open the actors through Apify's hosted MCP. The actor READMEs give one URL per actor:

- AliExpress: `https://mcp.apify.com?tools=crawldart/aliexpress-scraper`
- Booking.com: `https://mcp.apify.com?tools=crawldart/booking-com-scraper`
- India company check: `https://mcp.apify.com?tools=crawldart/india-company-check`
- IndiaMART: `https://mcp.apify.com?tools=crawldart/indiamart-scraper`

Any other tool uses the same pattern with the actor id from the table: `https://mcp.apify.com?tools=crawldart/wikipedia-scraper`. The run is still billed to your Apify account. The actor READMEs say to set `maxTotalChargeUsd` in `callOptions` when you want a cap.

## Develop

```bash
npm install
npm test
npm run smoke
```

`npm test` compiles, rebuilds `catalog.json` from `actors/*` when that folder is next to this package, and runs the unit tests. `npm run smoke` calls `crawldart_wikipedia` with `maxResults` 1 when a token is available, and skips otherwise. It does not print the token.

## Links

- Site: [https://crawldart.dev](https://crawldart.dev)
- Repo: [https://github.com/crawldart/crawldart-mcp](https://github.com/crawldart/crawldart-mcp)
- Apify token: [https://console.apify.com/account/integrations](https://console.apify.com/account/integrations)
