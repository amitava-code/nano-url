# :) shrtn

> Paste a long link. Get a short one. Watch the click counter climb.

A tiny URL shortener that lives inside a retro desktop window, on green grid paper, with hard shadows and chunky buttons. Full stack: React + Vite on the front, Express + MongoDB on the back.


## What it does

- Shortens any `http://` or `https://` link into a 6-character code
- Redirects `localhost:3000/<code>` to the original URL
- Counts every click (the dark pill on each row)
- Lists all your links, newest first
- One-click copy for the short link, with a "COPIED" confirmation
- Deletes links you no longer want

## The look

The UI is styled as an old-school desktop window: traffic-light title bar, cream panels, near-black ink, and offset shadows that squish when you press a button. The grid-paper background and the floating stickers around the window are pure CSS, with no extra markup or image files.

## Tech stack

| Layer    | Tools                                  |
| -------- | -------------------------------------- |
| Frontend | React, Vite, Tailwind CSS v4, Axios    |
| Backend  | Node.js, Express                       |
| Database | MongoDB with Mongoose                  |
| Styling  | Hand-written CSS, Space Grotesk font   |

## Project structure

```
url-shortener/
├── client/
│   ├── vite.config.js        # dev proxy: /api -> backend
│   └── src/
│       ├── main.jsx
│       └── app/
│           ├── App.jsx       # UI + API calls
│           └── App.css       # the retro window theme
└── server/
    └── src/
        ├── app.js            # express setup, router + redirect mounting
        ├── routes/
        │   └── url.routes.js # create, list, delete, redirect
        ├── models/
        │   └── urlmodel.js   # originalUrl, shortCode, clicks
        └── utils/
            └── generateCode.js
```

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB database (local or Atlas)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd url-shortener

cd server && npm install
cd ../client && npm install
```

### 2. Configure the server

Create `server/.env` with your own values. The variable names must match what your server code reads:

```env
MONGO_URI=your_mongodb_connection_string
PORT=3000
```

Never commit this file.

### 3. Run it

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

### How the two halves talk

The frontend calls relative paths like `/api/url`. Vite proxies anything under `/api` to the backend, so there are no CORS headaches in development:

```js
// client/vite.config.js
server: {
  proxy: { '/api': 'http://localhost:3000' },
}
```

Short links themselves point straight at the backend (`http://localhost:3000/<code>`), since that's the server that does the redirect.

## API

| Method   | Endpoint        | Description                          |
| -------- | --------------- | ------------------------------------ |
| `POST`   | `/api/url`      | Create a short URL. Body: `{ "url": "https://..." }` |
| `GET`    | `/api/url`      | List all URLs, newest first          |
| `DELETE` | `/api/url/:id`  | Delete a URL by its MongoDB `_id`    |
| `GET`    | `/:code`        | Redirect to the original URL and add a click |

**Example**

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

