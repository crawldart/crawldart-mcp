# Steps left for each directory

Checked 2026-12-04 by reading the live pages with `crwl`. Nothing in this file was submitted. The npm package was not published. No account was logged into.

This folder is ready to be the root of https://github.com/crawldart/crawldart-mcp.

## Official MCP Registry

Docs: https://modelcontextprotocol.io/registry/quickstart
Schema in use: https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json
That is the latest dated release. The changelog's unreleased draft only widens remote URL templates. `description` max length is 100 characters. This `server.json` description is 72.

Already done here:

- npm name `@crawldart/mcp` (scoped public via `publishConfig.access`)
- `package.json` `mcpName` is `io.github.crawldart/crawldart-mcp`, the same as `server.json` `name`
- `server.json` package identifier is `@crawldart/mcp`, version `0.1.0`, registry `https://registry.npmjs.org`, transport `stdio`, required secret `APIFY_TOKEN`
- `bin` is `crawldart-mcp` -> `dist/src/index.js`, `files` lists the build, catalogue, license, readme, `server.json`, and `smithery.yaml`
- `license` is `MIT`, `engines.node` is `>=20`
- `server.json` validates against that schema

Needs the owner.

1. npm account. From this directory:

```bash
npm adduser
npm publish --access public
```

`npm adduser` is the login. Confirm https://www.npmjs.com/package/@crawldart/mcp

2. Install the registry CLI (no login):

```bash
brew install mcp-publisher
```

Or, from the quickstart, for macOS or Linux:

```bash
curl -L "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher && sudo mv mcp-publisher /usr/local/bin/
```

3. GitHub device login. The server name starts with `io.github.crawldart/`, so the GitHub account has to be the user or org `crawldart`:

```bash
mcp-publisher login github
```

Open https://github.com/login/device and enter the code the command prints.

4. After that login, from this directory:

```bash
mcp-publisher validate
mcp-publisher publish
```

Check:

```bash
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.crawldart/crawldart-mcp"
```

## Smithery

Page read: https://smithery.ai/future
The old project-config URL (https://smithery.ai/docs/build/project-config) now returns that same notice.

On 2026-10-31 Smithery shut down accounts, API keys, the CLI, and the SDKs. smithery.ai remains a public directory, run with Arcade. Verified pages show the vendor's own MCP URL. The notice has no submit form and no command to run.

No owner login. Smithery sign-in is not available. `smithery.yaml` still has the last stdio shape (`startCommand.type: stdio`, `configSchema`, `commandFunction`, `exampleConfig`). Smithery no longer reads it.

## Glama

Pages read: https://glama.ai/mcp/faq and https://glama.ai/blog/2025-07-08-what-is-glamajson
Release steps: https://glama.ai/blog/2026-03-15-how-to-make-a-release

Already done here:

- `Dockerfile` in this directory. Context is this directory. It uses Node 20, `npm ci`, `npm run build`, then `node dist/src/index.js` (stdio).
- MIT `LICENSE` plus `"license": "MIT"` so GitHub can recognize the license. Glama will not deploy a server with no recognized license.
- `npm run build` does not need the actors folder. A clean copy of this directory installed, compiled, and answered `tools/list` with 26 tools and no `APIFY_TOKEN`.
- Docker is not installed on the machine that prepared this, so the image was not built with Docker here.

Glama's own FAQ: open-source servers are submitted from a GitHub repo. A Dockerfile in the repo is what they build, or they infer one. A failed build is withheld from search. Hosted Streamable HTTP servers that are already on the official registry are synced hourly. This package is stdio, so that sync does not list it. Submit the GitHub repo.

Needs the owner (Glama sign-in).

1. Sign in at https://glama.ai and connect GitHub. The signed-in account needs write or admin on the repo.
2. On https://glama.ai/mcp/servers click Add MCP Server. Repository: `https://github.com/crawldart/crawldart-mcp`. Display name `crawldart`.
3. Claim the listing (free, no support ticket). If the signed-in GitHub user owns the repo, access is immediate. If an organization owns it, add `glama.json` at the repo root with that person's real GitHub username, then claim again:

```json
{
  "$schema": "https://glama.ai/mcp/schemas/server.json",
  "maintainers": ["YOUR_GITHUB_USERNAME"]
}
```

Do not invent the username.

4. After claim, open Admin, then Dockerfile. Build context is this directory (the repo root, once this folder is the GitHub repo). If you submit the monorepo instead, set the Dockerfile to `mcp/Dockerfile` and the context to `mcp/`. `tools/list` works without a token. A scrape needs `APIFY_TOKEN` in the environment schema.
5. After the build test passes: Admin, then Releases, then Make Release. That is a Glama release, not a GitHub release.

## mcp.so

Page read: https://mcp.so/submit (and https://mcp.so/submit?type=server).

The form lists a repository URL and a name. The page's button is a paid listing: $39 once, "Pay and submit automatically", published immediately without review, with a verified badge. The mcp.so home FAQ also says listings go live after review. The submit page is the one that asks for payment. No free path was on that page.

Needs the owner: sign in at https://mcp.so/sign-in, open https://mcp.so/submit?type=server, enter `https://github.com/crawldart/crawldart-mcp`, and pay only if you want that listing. Do not have an agent send the form.

## PulseMCP

Page read: https://www.pulsemcp.com/submit (the page says last updated September 3, 2026). The home page still shows the same pause.

Submissions and listing changes are paused. No login step while the form is closed. Their instruction is to publish to the official registry. They say they will pick the server up when the form reopens. There is no PulseMCP command to run.

## Note on npm audit

`npm audit` on a clean install reports one high finding in `zod` 3.25.76 (memory use while validating oversized constrained collections). 3.25.76 is the latest 3.x. It was not upgraded. A Glama security scan may show it.
