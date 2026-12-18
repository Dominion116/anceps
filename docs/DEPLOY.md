# Putting the server online

The website is on Vercel already. The server (the loop and the API) goes on Render. Nothing here needs a key in a chat or in the repository.

## 1. The server on Render

1. In Render, choose **New** then **Blueprint**, and pick the repository `Dominion116/anceps`. Render reads `render.yaml` and makes a Docker service called `anceps-api` on the free plan.
2. When Render asks for `ANTHROPIC_API_KEY`, paste your key there. It is the only place it goes. Leave the other settings as they are.
3. Wait for the first build. It takes several minutes.
4. Open `https://<your-service>.onrender.com/api/health`. You should see `{"status":"ok","liveRuns":"closed",...}`.

## 2. Tell the website where the server is

In Vercel, open the project, then **Settings**, **Environment Variables**, and add:

| Name | Value |
| --- | --- |
| `VITE_API_URL` | The Render address, with no slash at the end |

Redeploy. On *Test a spec*, **Our shared run** now says "Not open yet", because the server is closed.

## 3. Open and close live runs

In Render, set `ANCEPS_LIVE_RUNS` to `open` and let the service restart. Set it back to `closed` to stop new runs. Runs already going carry on.

| Setting | Default | What it does |
| --- | --- | --- |
| `ANCEPS_LIVE_RUNS` | `closed` | `open` lets visitors start runs |
| `ANCEPS_DAILY_RUNS` | `1` | Live runs for everyone, each day (UTC) |
| `ANCEPS_ALLOWED_ORIGIN` | the Vercel address | The only website allowed to call the server from a browser |

A run is limited to $0.75 of model spend, and a person can start six tries an hour. At one run a day the most the public site can spend is $0.75 a day.

## What to know

- **The free server sleeps** after about 15 minutes with nobody using it. The first call after that takes about a minute. The website shows "The server is waking up".
- **The free server has no lasting disk.** A restart or a new deploy wipes it, so a run does not survive one. The website then says "This run is gone". Runs are also deleted after 30 days, as the privacy page says.
- **One run works at a time.** The others wait and see their place in the queue.
- Check a running server from a terminal with `server/checks/drive_api.py`. It plays a person over HTTP and deletes its run at the end.

## Not yet checked

- The Docker build itself. The server runs under `uvicorn` in a Codespace and passes its tests, but nobody has built the image or run it on Render.
- The website against a deployed server, in a browser.
