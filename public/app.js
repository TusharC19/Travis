const $ = (q) => document.querySelector(q),
  dlg = $("dialog"),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons();
const id = (localStorage.roam ||= crypto.randomUUID().replaceAll("-", ""));
async function api(path, body, method = "POST") {
  let r = await fetch("/api/" + path, {
    method: body ? method : "GET",
    headers: { "x-trip": id, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error(path);
  return r.json();
}
let state,
  config,
  map,
  markers = [],
  signals = [],
  route,
  queue = Promise.resolve();
const trip = () => state.trips[state.index],
  day = () => trip().days[trip().day],
  mobile = () => innerWidth <= 780;
const place = (name, desc, time, x, y, img) => ({
  name,
  desc,
  time,
  xy: [x, y],
  img,
});
const starter = {
  name: "Kyoto, Japan",
  date: "2027-04-12",
  day: 0,
  xy: [135.77, 35],
  days: [
    [
      place(
        "Fushimi Inari Shrine",
        "Shrine • 1 hr 30 min",
        "08:00",
        135.7727,
        34.9671,
        2,
      ),
      place("Kiyomizu-dera", "Temple • 1 hr", "10:30", 135.785, 34.9949, 8),
      place(
        "Gion District",
        "Historic district • 1 hr",
        "12:00",
        135.775,
        35.003,
        1,
      ),
      place(
        "Nishiki Market",
        "Food market • 1 hr 30 min",
        "13:30",
        135.764,
        35.005,
        5,
      ),
    ],
    [
      place("Arashiyama Bamboo Grove", "Nature", "09:00", 135.671, 35.017),
      place("Tenryu-ji", "Temple", "10:00", 135.674, 35.015),
    ],
    [
      place("Kinkaku-ji", "Temple", "09:00", 135.7292, 35.0394),
      place("Nijō Castle", "Castle", "11:00", 135.748, 35.014),
    ],
    [place("Philosopher’s Path", "Scenic walk", "10:00", 135.794, 35.025)],
  ],
};
function modal(title, html) {
  dlg.innerHTML =
    "<h2>" +
    esc(title) +
    '<button onclick="dlg.close()">' +
    icon("x") +
    "</button></h2>" +
    html;
  icons();
  dlg.showModal();
}
function notify(s) {
  $("output").innerText = s;
  $("output").hidden = false;
  setTimeout(() => ($("output").hidden = true), 4000);
}
function save() {
  dlg.close();
  render();
  let copy = structuredClone(state);
  queue = queue
    .then(() => api("state", copy, "PUT"))
    .catch(() => notify("Save failed. Check your connection."));
}
function date(i, end = false) {
  let d = new Date(trip().date + "T12:00");
  d.setDate(d.getDate() + i);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: end ? "numeric" : undefined,
  });
}
function directions() {
  let a = day().map((p) => p.xy.slice().reverse().join(","));
  if (!a.length)
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(trip().name)
    );
  let url = "https://www.google.com/maps/dir/?api=1&destination=" + a.pop();
  if (a.length) url += "&origin=" + a.shift();
  return (
    url + (a.length ? "&waypoints=" + encodeURIComponent(a.join("|")) : "")
  );
}
function render() {
  let t = trip(),
    a = day();
  $("aside").innerHTML =
    `<div class=cover><button title="Edit trip" onclick="edit()">${icon("pencil")}</button><h1>${esc(t.name)}</h1><div class=row>${icon("calendar-days")} ${date(0)} – ${date(t.days.length - 1, true)}</div></div>
<div class=days>${t.days.map((_, i) => `<button class="${i === t.day ? "selected" : ""}" onclick="trip().day=${i};save()">Day ${i + 1}</button>`).join("")}<button title="Add day" onclick="trip().day=trip().days.push([])-1;save()">${icon("plus")}</button></div>
<div class=list><h2>Itinerary <small>• &nbsp;${a.length} stops</small></h2><section>${a.map((p, i) => `<button class=stop onclick="details(${i})"><b class=number>${i + 1}</b>${p.img ? `<img src="/${p.img}.jpg" alt="">` : ""}<span><time>${new Date("2000-01-01T" + p.time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>${esc(p.name)}<small>${esc(p.desc)}</small></span>${icon("chevron-right")}</button>`).join("")}</section>
<button class=add onclick="search()">${icon("plus")} Add a stop</button></div>
<footer><a class=primary href="${directions()}" target=_blank>${icon("navigation")} ${a.length ? "Get directions" : "Open in Google Maps"}${icon("arrow-up-right")}</a></footer>`;
  $(".selected").scrollIntoView({ block: "nearest", inline: "nearest" });
  icons();
  if (map) draw();
}
function fit() {
  let b = new maplibregl.LngLatBounds();
  day().forEach((p) => b.extend(p.xy));
  if (b.isEmpty()) b.extend(trip().xy);
  map.fitBounds(b, {
    padding: {
      left: mobile() ? 48 : Math.min(520, innerWidth - 250),
      top: 110,
      right: mobile() ? 60 : 135,
      bottom: 115,
    },
    maxZoom: 14,
    duration: 0,
  });
}
function draw() {
  markers.forEach((m) => m.remove());
  signals.forEach((m) => m.remove());
  signals = [];
  markers = day().map((p, i) => {
    let el = document.createElement("div");
    el.className = "pin";
    el.innerHTML = "<b>" + (i + 1) + "</b><span>" + esc(p.name) + "</span>";
    el.onclick = () => details(i);
    return new maplibregl.Marker({ element: el, offset: [0, 15] })
      .setLngLat(p.xy)
      .addTo(map);
  });
  fit();
  if (!map.getSource("path")) return;
  let coords = day().map((p) => p.xy),
    demo =
      JSON.stringify(coords) ===
      JSON.stringify(starter.days[0].map((p) => p.xy));
  map
    .getSource("path")
    .setData(
      coords.length < 2
        ? { type: "FeatureCollection", features: [] }
        : demo
          ? route
          : { type: "LineString", coordinates: coords },
    );
  map.setPaintProperty("line", "line-dasharray", demo ? [1, 0] : [1, 2]);
}
async function start() {
  config = await api("state");
  state = config.state || {
    trips: [structuredClone(starter)],
    index: 0,
    saved: [],
  };
  render();
  let style = await (await fetch("style.json")).json();
  for (let l of style.layers) {
    let c = {
      background: "#f6f4ef",
      park: "#bee6c7",
      landcover_wood: "#b5dfbc",
      water: "#99d5f2",
      waterway: "#99d5f2",
      landuse_residential: "#f2efe9",
      building: "#e8e5df",
    }[l.id];
    if (c) l.paint[l.type + "-color"] = c;
  }
  route = (await (await fetch("route.json")).json()).routes[0].geometry;
  map = new maplibregl.Map({
    container: "map",
    style,
    center: trip().xy,
    zoom: 12,
  });
  draw();
  map.on("resize", fit);
  map.on("load", () => {
    map.addSource("path", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    for (let [id, color, width] of [
      ["outline", "white", 8],
      ["line", "#008c80", 5],
    ])
      map.addLayer({
        id,
        type: "line",
        source: "path",
        paint: { "line-color": color, "line-width": width },
        layout: { "line-cap": "round", "line-join": "round" },
      });
    draw();
  });
}
start().catch((e) => {
  console.error(e);
  notify("Could not load planner or map");
});
function trips() {
  modal(
    "My trips",
    state.trips
      .map(
        (t, i) =>
          `<button onclick="state.index=${i};save()">${esc(t.name)} · ${t.days.length} days</button>`,
      )
      .join("") +
      '<button class=primary onclick="search(true)">+ New trip</button>',
  );
}
function edit() {
  modal(
    "Edit trip",
    `<form onsubmit="event.preventDefault();trip().name=this.titleInput.value;trip().date=this.start.value;save()">Trip name<input name=titleInput required maxlength=40 value="${esc(trip().name)}">Start date<input name=start type=date required value="${trip().date}"><button class=primary>Save changes</button></form>`,
  );
}
let results = [];
function search(create = false) {
  modal(
    create ? "New trip" : "Explore places",
    `<form id=find><input required placeholder="${create ? "City or destination" : "Place and city"}" autofocus>${create ? 'Start date<input required type=date value="' + new Date().toISOString().slice(0, 10) + '">' : ""}<button class=primary>Search</button></form><div id=results></div>`,
  );
  $("#find").onsubmit = async (e) => {
    e.preventDefault();
    let box = $("#results"),
      q = $("#find input").value;
    box.innerText = "Searching…";
    try {
      let found = await api("search?q=" + encodeURIComponent(q));
      if (!box.isConnected) return;
      results = found;
      box.innerHTML =
        found
          .map(
            (p, i) =>
              `<button onclick="choose(${i},${create})">${esc(p.name)} <small>${esc(p.desc)}</small></button>`,
          )
          .join("") || "No matches. Try including the city.";
    } catch {
      box.innerText = "Search unavailable. Please retry.";
    }
  };
}
function choose(i, create) {
  let p = results[i];
  if (create) {
    state.index =
      state.trips.push({
        ...p,
        date: $("#find input[type=date]").value,
        days: [[]],
        day: 0,
      }) - 1;
    save();
  } else details(-1, p);
}
function saved() {
  modal(
    "Saved places",
    state.saved
      .map(
        (p, i) =>
          `<button onclick="details(-1,state.saved[${i}])">${esc(p.name)}</button>`,
      )
      .join("") || "Open a stop to bookmark it.",
  );
}
function details(i, p = day()[i]) {
  let j = state.saved.findIndex((x) => String(x.xy) === String(p.xy));
  modal(
    p.name,
    `<p>${esc(p.desc)}</p>Visit time<input id=time type=time value="${p.time || "15:00"}"><button class=primary id=add>${i < 0 ? "Add to day " + (trip().day + 1) : "Update time"}</button><button id=bookmark>${icon("bookmark")}${j < 0 ? "Save place" : "Remove bookmark"}</button><a target=_blank href="https://www.google.com/maps/search/?api=1&query=${p.xy[1]},${p.xy[0]}">View in Google Maps</a>${i >= 0 ? '<button onclick="day().splice(' + i + ',1);save()">Remove stop</button>' : ""}`,
  );
  $("#bookmark").onclick = () => {
    j < 0 ? state.saved.push({ ...p }) : state.saved.splice(j, 1);
    save();
  };
  $("#add").onclick = () => {
    if (!$("#time").value) return;
    day().splice(i < 0 ? day().length : i, i < 0 ? 0 : 1, {
      ...p,
      time: $("#time").value,
    });
    day().sort((a, b) => a.time.localeCompare(b.time));
    save();
  };
}
function ask() {
  modal(
    "Ask Roam",
    config.ai
      ? '<form id=chat><input required maxlength=800 placeholder="Ask about your day…"><button class=primary>Ask about this itinerary</button></form><p id=answer></p>'
      : '<p>Local planner · AI is offline until an OpenAI key is configured.</p><button onclick="plan()">Summarize my day</button><button onclick="nearby(\'cafe\')">Find cafés</button><button onclick="nearby(\'restaurant\')">Find restaurants</button>',
  );
  if (config.ai)
    $("#chat").onsubmit = async (e) => {
      e.preventDefault();
      let out = $("#answer");
      out.innerText = "Thinking…";
      try {
        out.innerText = await api("ask", {
          question: $("#chat input").value,
          destination: trip().name,
          date: date(trip().day, true),
          stops: day(),
        });
      } catch {
        out.innerText = "AI unavailable. Check the server key and try again.";
      }
    };
}
function nearby(type) {
  search();
  $("#find input").value = type + " " + trip().name;
  $("#find").requestSubmit();
}
function plan() {
  let km = day()
    .slice(1)
    .reduce(
      (s, p, i) =>
        s + maplibregl.LngLat.convert(p.xy).distanceTo(day()[i].xy) / 1000,
      0,
    );
  modal(
    "Day " + (trip().day + 1),
    day().length
      ? "<p>" +
          day()
            .map((p) => p.time + "  " + esc(p.name))
            .join("\n") +
          "</p>" +
          km.toFixed(1) +
          ' km between stops in straight lines. Check travel times before leaving.<a target=_blank href="' +
          directions() +
          '">Get directions</a>'
      : "Add a stop to get started.",
  );
}
function locate() {
  navigator.geolocation.getCurrentPosition(
    ({ coords: c }) => {
      map.flyTo({
        center: [c.longitude, c.latitude],
        zoom: 15,
        offset: [mobile() ? 0 : 200, 0],
      });
      new maplibregl.Marker().setLngLat([c.longitude, c.latitude]).addTo(map);
    },
    () => notify("Location unavailable. Check browser permissions."),
  );
}
function traffic() {
  let center = map.unproject([
    innerWidth / 2 + (mobile() ? 0 : 200),
    $("#map").clientHeight / 2,
  ]);
  modal(
    "Traffic",
    `<a target=_blank href="${directions()}">Check route in Google Maps ${icon("external-link")}</a>${config.key ? "<button id=live>Show Google traffic</button><div id=google></div>" : ""}<p>Signal locations within 1.2 km of the map center come from OpenStreetMap. Coverage varies. Live light colors are unavailable.</p><button id=lights>${signals.length ? "Hide" : "Show"} traffic lights</button><small id=status></small>`,
  );
  if (config.key)
    $("#live").onclick = async () => {
      try {
        if (!window.google)
          await new Promise((ok, no) => {
            let s = document.createElement("script");
            s.src =
              "https://maps.googleapis.com/maps/api/js?key=" +
              encodeURIComponent(config.key);
            s.onload = ok;
            s.onerror = no;
            document.head.append(s);
          });
        $("#google").style.height = "300px";
        let g = new google.maps.Map($("#google"), {
          center: { lat: center.lat, lng: center.lng },
          zoom: 14,
        });
        new google.maps.TrafficLayer().setMap(g);
      } catch {
        $("#status").innerText = "Google traffic unavailable.";
      }
    };
  $("#lights").onclick = async () => {
    if (signals.length) {
      signals.forEach((m) => m.remove());
      signals = [];
      dlg.close();
      return;
    }
    let status = $("#status");
    status.innerText = "Checking OpenStreetMap…";
    try {
      let points = await api("signals?xy=" + center.toArray());
      if (!status.isConnected || !dlg.open) return;
      if (!points.length) {
        status.innerText = "No mapped signals here.";
        return;
      }
      signals = points.map((xy) => {
        let el = document.createElement("div");
        el.innerText = "🚦";
        el.style.filter = "grayscale(1)";
        return new maplibregl.Marker({ element: el }).setLngLat(xy).addTo(map);
      });
      dlg.close();
      map.flyTo({ center, zoom: 15, offset: [mobile() ? 0 : 200, 0] });
    } catch {
      status.innerText = "Signal data unavailable. Try again later.";
    }
  };
}
