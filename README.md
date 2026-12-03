# Fin Tobis

Next-bus ETA for Casablanca Casabus lines. Pick a line, a direction and your stop, and it tells you when the next bus should arrive. It works on Home Servers and connects using tailscale.

## About this project

Hi! I'm a med student, and this is a side project I built in my free time. I vibe coded it with Claude Opus 5.5, because with my studies that was the only way I could make it happen.

For the same reason, updates may come quite late. A local app for the phone is on the way.

If you run into a problem, feel free to contact me by opening an issue on this repository. I'll answer, no problem.

## How it works

- Stops and coordinates of each line come from OpenStreetMap (`stops_data.py`).
- Travel time from the terminus to your stop is estimated from the distance between stops until you press Refresh.
- Refresh asks the HERE routing API for a live travel time. It is the only action that uses HERE, and it is capped per day.
- The next bus is the first scheduled departure that has not yet reached your stop, plus the one before and the one after.
- If a line has no timetable, a bus every 15 minutes is assumed and marked as estimated.
- Your browser remembers your last line, direction and stop.

## Missing for now

- No stops yet, so no ETA: lines 1, 52, 302, 308, 511.
- Stops but no timetable, so a bus every 15 minutes is assumed: lines BW1, BW2, 40, 79, 97B, 169, and line 109 direction B.

## Run

    pip install -r requirements.txt
    HERE_API_KEY=your_key python app.py

The key is optional. Without it, times are estimated only.

    # It runs on docker locally
    cd ~/Casabus-Tracking--main
    sudo docker build -t casabus-tracker:latest .
    sudo docker run -d -p host_port:your_port casabus-tracker:latest

Replace `host_port` with the port you want to open on your machine, and `your_port` with the port the app listens on inside the container.

## Front end

The page is plain HTML, CSS and JavaScript modules. There is no build step.

    index.html            markup only; app.py fills in the default line and stop
    static/css/
      tokens.css          colours for both themes, accents, type, spacing
      components.css      the design system's ft-* components
      app.css             page layout, tabs and picker grids
    static/js/
      theme.js            theme, accent and language, applied before the first paint
      main.js             entry point
      home.js             Next bus view
      sheets.js           line and stop pickers
      saved.js            Saved stops
      settings.js         Settings view
      i18n/en.js, fr.js   all the text, one file per language
      icons.js            Lucide icons used by the page

To see every UI state with fake data, without Flask or a HERE key:

    python3 preview/serve.py    # then open http://127.0.0.1:8099

Format with `npx prettier@3 --write index.html static`.

## Deploy

`docker-compose.yml` runs the app with a Tailscale sidecar. It ships with empty `HERE_API_KEY=` and `TS_AUTHKEY=`. Fill them in on your server only, and never commit them.

## Data credit

Stops and coordinates: (c) OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright
