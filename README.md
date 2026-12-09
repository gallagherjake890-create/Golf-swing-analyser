# Fairway Form

A small golf-swing review app built with Python’s standard library, SQLite, and plain HTML, CSS, and JavaScript. It has sign-in, private video uploads, a swing history, frame-linked reports, and an optional AI vision provider.

## Run it locally

You need Python 3.10 or newer. No packages need to be installed.

1. Open a terminal in this project folder.
2. Copy `.env.example` to `.env` if you want to change the defaults.
3. Run `python server.py`.
4. Open `http://127.0.0.1:8000` in your browser and create an account.

The app starts in **demo mode**. Demo reports are fictional examples and are clearly labelled; they do not analyse the uploaded swing. Files and the SQLite database are created in `data/` the first time the server starts.

## Turn on real AI analysis

Set these values in `.env`, then restart the server:

```text
ANALYSIS_MODE=ai
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=an_image-capable_model_available_to_your_account
```

Choose a model available to your API account that supports image inputs and JSON output in the Responses API. Keep the API key private; `.env` is ignored by Git. The server sends the selected JPEG frames and the user’s swing context to the configured provider. It does not send the original video to the provider. The request asks the provider not to store the response, but provider processing and retention are governed by the provider’s current account settings and terms. AI API use may incur charges.

## Folder guide

```text
server.py       The small web server, sign-in, database, uploads, and AI connection
static/
  index.html    The page shell
  styles.css    Colours, layout, and mobile-friendly styling
  app.js        Screens, forms, uploads, and video-frame sampling
data/           Private local database and uploaded videos (created when run)
.env.example    Settings you can copy into a local .env file
```

The browser samples up to eight JPEG images across a clip and the AI reviews those still images. This is not continuous frame-by-frame video analysis, motion capture, or a 3D swing measurement. The browser checks that clips are no longer than 60 seconds; the server independently checks file size, extension, and video-file signature.

## Data and privacy

- Passwords are stored as salted scrypt hashes. Session tokens are random, stored as hashes, and held in HTTP-only, same-site cookies. Mutating requests use a CSRF token.
- Videos are kept outside the public `static/` folder. Each video request checks that the signed-in account owns the analysis.
- The app deletes video files after 30 days. A background cleanup runs hourly and at server startup. The analysis notes and report remain until the user deletes the analysis.
- Users can delete an analysis and its video from the report page. Deletion removes the database row and private video file.
- In AI mode, the upload page asks for consent before sending sampled frames and notes to the configured provider. Demo mode sends no images to an AI provider.

## Important deployment limit

This is a local prototype, not ready to expose directly to the public internet. It binds to `127.0.0.1`, uses a single SQLite database, and runs background work in the web-server process. A public service needs HTTPS, secure cookies (`APP_SECURE_COOKIES=1` behind HTTPS), a production web server, durable background jobs, managed database and private object storage, monitoring, backups, and a reviewed privacy policy. Do not set `APP_HOST=0.0.0.0` on an untrusted network with this prototype.

## Settings

See `.env.example`. The server reads a simple local `.env` file without overriding environment values already set by the operating system. `APP_DATA_DIR` can point to a private folder outside the project. `APP_PORT` changes the local port.

