# Roam

Use Node.js 24. Run `npm ci`, then `npm start` and visit http://localhost:3000. The local SQLite database is created automatically. Internet access and WebGL are required for the map. Location requires localhost or HTTPS and browser permission.

Open My trips → New trip, search for a city and select a result. Use Add a stop with a place and city. Tap a stop to edit its time or bookmark it. Stops sort by time. Use the plus beside the days to extend the trip.

## Optional services

Export these environment variables before starting the server, or put them in a private .env file and run `node --env-file=.env server.js`.

- OPENAI_API_KEY enables Ask Roam through the Responses API using gpt-4.1-mini. Each question sends the selected day's itinerary to OpenAI. Without a key the planner offers summaries and searches.
- GOOGLE_MAPS_BROWSER_KEY enables the Traffic panel's Google Maps JavaScript TrafficLayer. Enable billing and Maps JavaScript API, then restrict the browser key to that API and your HTTP referrers. This key is public by design. Directions open Google Maps without a key.

## Scope

Personal prototype. Data access depends on a random browser-local token. Clearing site data loses access. Before public deployment add user authentication, request limits, spending controls, backups and privacy controls. Public map and search services have usage limits. Review provider terms before scaling.

Kyoto day one uses a saved OSRM driving route. Other connections are straight lines for planning. Verify routes, waypoint limits and current conditions in Google Maps. OpenStreetMap signal positions via Overpass can be incomplete or unavailable and never show live states. Map data © OpenStreetMap contributors, OpenFreeMap Positron, OpenMapTiles, MapLibre GL JS. Search uses Photon. Illustrative photos from Unsplash. Icons by Lucide, DM Sans via Fontsource.

With the server running and Chromium at /usr/bin/chromium, run npm test for a browser smoke test.
