# nano-url

> A URL shortener that checks every link before shortening it.

Paste a long link, get a short one, and watch the click counter climb. Before a link is saved, a custom validator refuses unsafe destinations (script links, localhost, private networks, disguised IP tricks and links back to the service itself), and a per-route rate limiter keeps abusive clients from flooding the API.

![Nano-URL Preview](./client/public/preview.png)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Security](#security)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Frontend](#frontend)
- [Design decisions](#design-decisions)
- [Roadmap](#roadmap)
- [Known limitations](#known-limitations)
- [What I learned](#what-i-learned)

## Features

**Core**

- Shortens any `http://` or `https://` link into a 6-character code
- Redirects `/<code>` to the original URL and counts every click
- Lists all links, newest first
- One-click copy for the short link
- Deletes links you no longer want

**Safety**

- URL validation that refuses unsafe links before they are saved ([details](#url-validation))
- Per-route rate limiting with proper `429` responses and a `Retry-After` header ([details](#rate-limiting))

## Tech stack

| Layer    | Tools                                   |
| -------- | --------------------------------------- |
| Frontend | React, Vite, Tailwind CSS v4, Axios     |
| Backend  | Node.js, Express 5                      |
| Database | MongoDB with Mongoose                   |
| Security | Custom URL validator, express-rate-limit |

## Architecture

### System overview

The React app talks to the `/api/url` routes (through the Vite proxy in development), while a click on a short link goes straight to the `/:code` redirect handler. Every request passes through a rate limiter first, and every new link passes through the validator before it is saved.

```mermaid
flowchart LR
    User(["User / Browser"])

    subgraph Client["Client: React + Vite (:5173)"]
        UI["App.jsx<br/>UI + Axios calls"]
        Proxy["Vite dev proxy<br/>/api to :3000"]
    end

    subgraph Server["Server: Express (:3000)"]
        RL["Rate limiters<br/>create, api, redirect"]
        Router["/api/url routes<br/>create, list, delete"]
        Ctrl["url.controller<br/>request logic"]
        Val["validateUrl()<br/>safety checks"]
        Gen["generateCode()<br/>short code utility"]
        Redirect["/:code handler<br/>redirect + click count"]
    end

    DB[("MongoDB<br/>urls collection")]
    Original(["Original long URL"])

    User -->|"uses the app"| UI
    UI -->|"axios /api/url"| Proxy
    Proxy --> RL
    RL --> Router
    Router --> Ctrl
    Ctrl --> Val
    Ctrl --> Gen
    Ctrl <-->|"Mongoose"| DB

    User -->|"opens short link /:code"| RL
    RL --> Redirect
    Redirect <-->|"find + increment clicks"| DB
    Redirect -->|"302 redirect"| Original
```

### Creating a short link

```mermaid
sequenceDiagram
    actor U as User
    participant A as App.jsx
    participant L as Rate limiter
    participant C as url.controller
    participant V as validateUrl
    participant G as generateCode
    participant D as MongoDB

    U->>A: Paste URL, click Shorten
    A->>L: POST /api/url {url}
    alt over the limit
        L-->>A: 429 error + retryAfter
    else within the limit
        L->>C: pass the request on
        C->>V: validateUrl(url)
        alt rejected
            V-->>C: valid false + reason
            C-->>A: 400 error message
        else accepted
            V-->>C: valid true + normalized url
            C->>G: generate short code
            G-->>C: shortCode
            C->>D: create {originalUrl, shortCode}
            D-->>C: saved document
            C-->>A: 201 {originalUrl, shortCode}
            A->>A: show new link, refresh list
        end
    end
```

### How a URL is validated

Every URL falls through these checkpoints. The first one that fails stops the request and returns a reason.

```mermaid
flowchart TD
    In["Incoming url"] --> S1{"Text, not empty,<br/>max 2048 chars,<br/>no control chars?"}
    S1 -->|no| X["Rejected: 400 + reason"]
    S1 -->|yes| S2{"Parses with new URL()?"}
    S2 -->|no| X
    S2 -->|yes| S3{"http or https only?"}
    S3 -->|no| X
    S3 -->|yes| S4{"No user:password@ ?"}
    S4 -->|no| X
    S4 -->|yes| S5{"What kind of host?"}
    S5 -->|"IPv6 [..]"| P6{"Private or local?"}
    S5 -->|"IPv4 a.b.c.d"| P4{"Private or local?"}
    S5 -->|"domain name"| PD{"Has a dot and not<br/>localhost, .local, .internal?"}
    P6 -->|yes| X
    P4 -->|yes| X
    PD -->|no| X
    P6 -->|no| S6
    P4 -->|no| S6
    PD -->|yes| S6{"Points at this service?"}
    S6 -->|yes| X
    S6 -->|no| OK["Accepted: store normalized URL"]
```

### How rate limiting works

Each client IP gets its own counter per limiter. The counter starts at the client's first request and resets when the window ends.

```mermaid
flowchart TD
    Req["Incoming request"] --> IP["Identify client by IP"]
    IP --> Count["Add 1 to this client's counter<br/>for this limiter"]
    Count --> Check{"Counter above the limit?"}
    Check -->|no| Next["Continue to the controller"]
    Check -->|yes| Block["429 Too Many Requests<br/>error + retryAfter seconds<br/>Retry-After header"]
```

### Following a short link

```mermaid
sequenceDiagram
    actor U as User
    participant L as Rate limiter
    participant S as Express /:code
    participant D as MongoDB
    participant O as Original site

    U->>L: GET /abc123
    L->>S: within the limit
    S->>D: findOneAndUpdate {shortCode}, inc clicks
    alt code not found
        D-->>S: null
        S-->>U: 404 No url found
    else found
        D-->>S: document
        S-->>U: 302 redirect to originalUrl
        U->>O: follows redirect
    end
```

### Data model

```mermaid
erDiagram
    URL {
        ObjectId _id PK
        string originalUrl
        string shortCode UK
        number clicks
        date createdAt
        date updatedAt
    }
```

### API at a glance

```mermaid
flowchart TD
    Req["Incoming request"] --> M{"Method + path"}
    M -->|"POST /api/url"| C["Rate limit, validate,<br/>generate code, save"]
    M -->|"GET /api/url"| L["Rate limit, return all URLs<br/>newest first"]
    M -->|"DELETE /api/url/:id"| D["Rate limit, validate id,<br/>delete document"]
    M -->|"GET /:code"| R["Rate limit, increment clicks,<br/>redirect"]
    C --> Out["JSON response"]
    L --> Out
    D --> Out
    R --> Redir["302 to original URL"]
```

## Project structure

```
nano-url/
├── client/
│   ├── vite.config.js            # dev proxy: /api -> backend
│   └── src/
│       ├── main.jsx
│       └── app/
│           ├── App.jsx           # UI + API calls
│           └── App.css           # styles
└── server/
    ├── server.js                 # loads .env, connects the DB, starts listening
    └── src/
        ├── app.js                # express setup, trust proxy, route mounting
        ├── config/
        │   ├── config.js         # reads MONGO_URI
        │   ├── db.js             # MongoDB connection
        │   └── rateLimit.config.js   # window + limit for each limiter
        ├── middlewares/
        │   └── rateLimiter.js    # builds the three rate limiters
        ├── routes/
        │   └── url.routes.js     # maps endpoints to controller functions
        ├── controllers/
        │   └── url.controller.js # create, list, delete, redirect logic
        ├── models/
        │   └── urlmodel.js       # originalUrl, shortCode, clicks
        └── utils/
            ├── generateCode.js   # 6-character random code
            └── validateUrl.js    # URL safety checks
```

Routes only say which URL goes to which function. The logic lives in the controller, so `url.routes.js` stays readable at a glance.

## Security

### URL validation

A shortener stores text from strangers and sends other people's browsers to it, so every URL goes through `server/src/utils/validateUrl.js` before it is saved. It is a pure function (no network, no database) that returns `{ valid: true, url }` with the cleaned-up URL, or `{ valid: false, reason }`.

| Check | Example it stops | Why it matters |
| ----- | ---------------- | -------------- |
| Text, non-empty, at most 2048 characters | `123`, an empty string, a 1 MB "URL" | Stops junk and abuse |
| No spaces or control characters | `http://exa mple.com` | The parser silently deletes tabs and newlines, so what is checked must match what was sent |
| Must parse with the standard `new URL()` | `example.com` (no scheme) | Same parser browsers use |
| `http:` and `https:` only (allowlist) | `javascript:alert(1)`, `file:///etc/passwd` | Blocks script and local-file links |
| No `user:password@` in the URL | `https://google.com@evil.com` (really goes to `evil.com`) | Blocks a classic phishing trick |
| No localhost, private, loopback or link-local addresses (IPv4 and IPv6) | `http://127.0.0.1`, `http://192.168.1.5`, `http://169.254.169.254`, `http://[::1]` | Keeps internal networks and cloud metadata out of reach |
| Disguised addresses are caught too | `http://127.1`, `http://0x7f.1`, `http://2130706433`, `http://[::ffff:127.0.0.1]` | The parser normalizes them to `127.0.0.1` before the check runs |
| No links back to this service (`BASE_HOST`) | `https://<your-domain>/abc` | Prevents redirect chains and loops |

The validated, normalized URL (`parsed.href`) is what gets stored, so the string that was checked is the string that is later redirected to.

**What it does not do:** it checks the shape and destination type of a link, not a website's reputation. A well-formed public phishing site would pass. See [Known limitations](#known-limitations).

### Rate limiting

Each client IP is counted separately for each limiter, using a fixed window counter (`express-rate-limit`).

| Limiter | Routes | Default limit | Why |
| ------- | ------ | ------------- | --- |
| `createLimiter` | `POST /api/url` | 20 per 15 minutes | Creating links is what spammers abuse |
| `apiLimiter` | `GET /api/url`, `DELETE /api/url/:id` | 100 per 15 minutes | Normal dashboard use |
| `redirectLimiter` | `GET /:code` | 300 per minute | Real visitors click constantly, and many people share one IP |

A blocked client receives HTTP `429` with a JSON body and a `Retry-After` header:

```json
{ "error": "Too many links created. Please try again later.", "retryAfter": 900 }
```

`RateLimit` and `RateLimit-Policy` headers (draft-7 standard) tell clients how much of their allowance is left. All numbers can be changed through environment variables (see [Configure the server](#2-configure-the-server)).

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB database (local or Atlas)

### 1. Clone and install

```bash
git clone https://github.com/amitava-code/nano-url.git
cd nano-url

cd server && npm install
cd ../client && npm install
```


### 2. Run it

In two terminals:

```bash
# terminal 1: backend (port 3000)
cd server
npm run dev

# terminal 2: frontend (port 5173)
cd client
npm run dev
```

Open <http://localhost:5173>.

## API reference

| Method   | Endpoint        | Description |
| -------- | --------------- | ----------- |
| `POST`   | `/api/url`      | Create a short URL. Body: `{ "url": "https://..." }` |
| `GET`    | `/api/url`      | List all URLs, newest first |
| `DELETE` | `/api/url/:id`  | Delete a URL by its MongoDB `_id` |
| `GET`    | `/:code`        | Redirect to the original URL and add a click |

**Create a link**

```bash
curl -X POST http://localhost:3000/api/url \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/some/very/long/path"}'
```

```json
{
  "message": "URL shortened successfully",
  "data": {
    "originalUrl": "https://example.com/some/very/long/path",
    "shortCode": "Dovd4d"
  }
}
```

**A rejected link** returns `400` with the reason:

```json
{ "error": "private or local addresses are not allowed" }
```

**Status codes**

| Status | When |
| ------ | ---- |
| `201`  | Link created |
| `302`  | Redirect to the original URL |
| `400`  | URL failed validation, or an invalid id on delete |
| `404`  | Unknown short code or id |
| `429`  | Rate limit exceeded (see `retryAfter` and the `Retry-After` header) |
| `500`  | Unexpected server error |

## Frontend

A React single-page app that talks to the API through Axios.

- Paste a URL and press Enter or click Shorten
- The new short link is shown right away, and the list refreshes
- Each row shows the short code, the original URL, the click count, and Copy and Delete buttons
- Short links point straight at the backend (`http://localhost:3000/<code>`), since that is the server that does the redirect

**How the two halves talk.** The frontend calls relative paths like `/api/url`. Vite proxies anything under `/api` to the backend, so there are no CORS issues in development:

```js
// client/vite.config.js
server: {
  proxy: { '/api': 'http://localhost:3000' },
}
```

## Design decisions

- **Random short codes.** `crypto.randomBytes` gives unguessable codes. Six characters from a 64-character alphabet is about 68.7 billion combinations. A unique index on `shortCode` guards against the rare collision.
- **Parse first, then check.** `new URL()` normalizes disguised addresses (`0x7f.1`, `2130706433`) into `127.0.0.1`, so one check covers every spelling.
- **Allowlist, not blocklist.** Only `http:` and `https:` are accepted, so anything unexpected fails by default.
- **Store what was checked.** The normalized URL is saved, so the string that was validated is the string that is redirected to.
- **Fixed window rate limiting.** It is simple and uses almost no memory (one counter and one timestamp per client). Its known weakness is a burst of up to twice the limit at a window boundary. A sliding window counter or token bucket would smooth that out.
- **Counters in memory.** Fine for one server. They reset on restart and are not shared between instances, so a shared store such as Redis is the next step when scaling.
- **302 redirects.** A `302` always returns to the server, so every click is counted. A cached `301` would skip the counter.
- **Routes and controllers split.** Routes describe the API surface. Controllers hold the logic.

## Roadmap

Done:

- [x] URL validation (protocol allowlist, private-address blocking, normalization)
- [x] Routes and controllers split
- [x] Per-route rate limiting with `429` responses

Next:

- [ ] Show API errors and a rate-limit countdown in the UI
- [ ] Retry on duplicate short codes
- [ ] Pagination and indexes on the link list
- [ ] Standardized API responses and centralized error handling
- [ ] Automated tests and CI
- [ ] Authentication, so users can only list and delete their own links
- [ ] Reputation check on new links (Google Safe Browsing)
- [ ] Deployment with a live demo link

Later:

- [ ] Link expiry (TTL index)
- [ ] Custom aliases
- [ ] Redis caching for redirects
- [ ] Click analytics (time, referrer, device)
- [ ] QR code for each short link

## Known limitations

- **No reputation check yet.** A well-formed public phishing site passes validation. Catching those needs a service like Google Safe Browsing.
- **DNS-based bypasses.** Domains that deliberately resolve to private IPs (for example `localtest.me`) pass, because validation inspects the hostname text only. This is harmless while the server only redirects, and matters if it ever fetches URLs itself.
- **No authentication yet.** Anyone can list and delete links. Fine for local use, not for a public deployment.
- **Rate limit counters live in memory.** They reset on restart and are not shared across instances.
- **Duplicate short codes** are very unlikely (random 6 characters) but not yet retried. The unique index would surface a collision as a `500`.

## What I learned

- Browsers hitting the Vite dev server (`5173`) will 404 on API routes unless you set up a proxy.
- Mongoose throws a `CastError` if you pass a non-ObjectId string to `findById`, so validate ids first.
- Order matters in Express: the `/api/url` router has to be mounted before the catch-all `/:code` redirect.
- React list items need a stable `key`, and short codes aren't a safe choice when they can repeat. Use `_id`.
- Never validate with a regex when a standard parser exists. `new URL()` normalizes disguises, so one check covers every spelling.
- "It parses" does not mean "it's safe": `javascript:alert(1)` is a perfectly valid URL.
- ES modules run their imports in order, so `dotenv/config` has to be the first import, or files that read `process.env` at load time see empty values.
- Behind a proxy, set `trust proxy` correctly, or every user shares one rate limit.