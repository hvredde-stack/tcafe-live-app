// A pretend station for the emulator: generated tones and made-up songs, so
// testing never counts as a listener on the real station. Needs ffmpeg.
//   node tests/station.mjs
// Change what it does while the app runs:
//   curl "http://127.0.0.1:8099/set?live=false"     off air (true: back)
//   curl "http://127.0.0.1:8099/set?stream=cut"     drop and refuse listeners
//   curl "http://127.0.0.1:8099/set?stream=silent"  stay connected, send nothing
//   curl "http://127.0.0.1:8099/set?stream=ok"      play again
//   curl "http://127.0.0.1:8099/set?api=false"      status fails, sound goes on
//   curl "http://127.0.0.1:8099/set?song=1"         pick a song
//   curl "http://127.0.0.1:8099/set?message=approved"  or aired, rejected
//   curl "http://127.0.0.1:8099/set?crowd=1240"     pretend that many listen
//   curl "http://127.0.0.1:8099/set?sky=rain&much=3&wind=45"  the weather; also
//                          sky=snow, fog, clear…, celsius=31, white=true
//   curl "http://127.0.0.1:8099/set?push=test"      notifications: on, test, off
//   curl "http://127.0.0.1:8099/log"                what the app asked for
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";

const port = Number(process.env.PORT ?? 8099);
const songs = [
  { title: "సామజవరగమన", artist: "పరీక్ష గాయకుడు" },
  {
    title: "Test Tone In A Major",
    artist: "The Oscillators",
    album: "Test Film",
  },
  { title: "క్షణం క్షణం ప్రేమ స్వర్గం", artist: null },
  { title: "Gowri + Obulesu · After-song RJ", artist: null },
  // Two lines of title, and two lines of singers.
  {
    title: "సామజవరగమన నిను చూసి ఆగగలనా మనసు మీద",
    artist: "పరీక్ష గాయకుడు, పరీక్ష గాయని",
  },
  {
    title: "పరీక్ష పాట",
    artist: "పరీక్ష గాయకుడు, పరీక్ష గాయని, రెండో గాయకుడు మరియు బృందం",
  },
];
const state = { live: true, stream: "ok", api: true, song: 0, crowd: 0 };
const numbers = ["song", "crowd", "much", "wind", "celsius"];
const words = ["stream", "message", "sky", "push"];
// Three talks to hear again; the last one has no sound.
const talks = [
  ["1".repeat(32), "గోదావరి గట్టు మీద ఒక రోజు", "Gowri & Obulesu", 0, 20],
  ["2".repeat(32), "The Bus That Never Came", "Bujji", 2, 20],
  ["3".repeat(32), "పోయిన కబురు", "Manjula & Muniraju", 0, 45],
].map(([id, title, hosts, part, seconds], index) => ({
  ...{ id, title, hosts, part, seconds },
  at: new Date(Date.now() - (index * 26 + 1) * 3_600_000).toISOString(),
}));
const talkSound = spawnSync("ffmpeg", [
  ...["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i"],
  "sine=frequency=220:beep_factor=4:sample_rate=24000:duration=20",
  ...["-af", "volume=0.3", "-b:a", "64k", "-f", "mp3", "pipe:1"],
]).stdout;
const listeners = new Set();
const log = [];
const note = (text) =>
  log.push(`${new Date().toISOString().slice(11, 23)} ${text}`);
const started = Date.now();
let recent = [];

const encoder = spawn(
  "ffmpeg",
  [
    ...["-hide_banner", "-loglevel", "error", "-re", "-f", "lavfi", "-i"],
    "sine=frequency=440:beep_factor=2:sample_rate=48000",
    ...["-af", "volume=0.3", "-b:a", "128k", "-f", "mp3", "pipe:1"],
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
encoder.stdout.on("data", (chunk) => {
  recent = [...recent, chunk].slice(-24);
  if (state.stream === "ok")
    for (const response of listeners) response.write(chunk);
});

createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/live.mp3") {
    if (state.stream === "cut" || !state.live) {
      note("stream refused");
      return response.writeHead(503).end();
    }
    note(`stream opened ${url.search}`);
    response.writeHead(200, { "Content-Type": "audio/mpeg" });
    if (state.stream === "ok")
      for (const chunk of recent) response.write(chunk);
    listeners.add(response);
    return response.on("close", () => {
      listeners.delete(response);
      note("stream closed");
    });
  }
  if (url.pathname === "/api/station") {
    if (!state.api) return response.writeHead(503).end();
    const track = asTrack(songs[state.song]);
    return json(response, {
      name: "TCafe Live",
      live: state.live,
      track: track.title,
      streamUrl: `http://${request.headers.host}/live.mp3`,
      hlsUrl: null,
      listeners: listeners.size + state.crowd,
      currentTrack: track,
      recentTracks: songs.map(asTrack),
      currentShow: {
        id: "test",
        title: "Test Show · East Coast",
        description: "",
        hostName: "Gowri & Obulesu",
        daysOfWeek: [1],
        startTime: "00:00",
        endTime: "23:59",
        timezone: "America/New_York",
      },
      updatedAt: new Date().toISOString(),
      playback: {
        id: 1,
        positionSeconds: ((Date.now() - started) / 1000) % 180,
        durationSeconds: 180,
      },
    });
  }
  if (url.pathname === "/api/shoutouts" && request.method === "POST") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    return request.on("end", () => {
      note(`message ${body}`);
      if (!state.api) return response.writeHead(400).end("{}");
      state.message = "pending";
      response.writeHead(201).end(
        JSON.stringify({
          shoutout: {
            ...JSON.parse(body),
            ...{ id: "test-message", status: "pending" },
            createdAt: new Date().toISOString(),
          },
        }),
      );
    });
  }
  if (url.pathname === "/api/push" && request.method === "GET")
    return json(response, {
      mode: state.push ?? "on",
      shows: [
        ["ఆదివారం భక్తి", [0], 6, ["Muniraju", "Manjula"]],
        [
          "ఫిల్టర్ కాఫీ ఎక్స్‌ప్రెస్",
          [1, 2, 3, 4, 5],
          7,
          ["RJ Nitya", "Sunny"],
        ],
        ["The Long Way Home With Songs", [1, 3, 6], 17, ["Gowri", "Obulesu"]],
      ].map(([title, days, startHour, hosts]) => ({
        ...{ title, days, startHour, hosts },
      })),
      hosts: ["Muniraju", "Manjula", "RJ Nitya", "Sunny", "Gowri", "Obulesu"],
    });
  if (url.pathname === "/api/push") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    return request.on("end", () => {
      note(`push ${body}`);
      if (!state.api) return response.writeHead(503).end();
      json(response, { on: true, code: "abcd1234" });
    });
  }
  if (url.pathname === "/api/shoutouts/test-message")
    return json(response, { status: state.message });
  if (url.pathname === "/api/listen") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    return request.on("end", () => {
      note(`listen ${body}`);
      json(response, {});
    });
  }
  if (url.pathname === "/api/listeners/places")
    return json(response, {
      places: [
        { name: "Dallas", lat: 32.78, lon: -96.8, share: 1 },
        { name: "New Jersey", lat: 40.74, lon: -74.17, share: 0.8 },
        { name: "San Jose", lat: 37.34, lon: -121.89, share: 0.6 },
        { name: "Toronto", lat: 43.65, lon: -79.38, share: 0.3 },
        { name: "Mumbai", lat: 19.08, lon: 72.88, share: 0.1 },
      ],
    });
  if (url.pathname === "/api/temperature" && state.api) {
    note(`temperature ${url.search}`);
    // Made up, but colder in the north.
    const lat = Number(url.searchParams.get("lat"));
    const { celsius = 30 - Math.abs(lat) * 0.75, sky = null } = state;
    const { much = 0, wind = 0, white = false } = state;
    return json(response, { celsius, sky, much, wind, white });
  }
  if (url.pathname === "/api/talks" && state.api)
    return json(response, { talks });
  if (/^\/api\/talks\/[12]{32}\.mp3$/.test(url.pathname)) {
    note(`talk ${url.pathname}`);
    response.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Content-Length": talkSound.length,
    });
    return response.end(talkSound);
  }
  if (url.pathname === "/api/votes" || url.pathname === "/api/reactions") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    return request.on("end", () => {
      note(`${url.pathname} ${body}`);
      response.writeHead(state.api ? 200 : 400).end("{}");
    });
  }
  if (url.pathname === "/set") {
    for (const [key, value] of url.searchParams)
      state[key] = numbers.includes(key)
        ? Number(value)
        : words.includes(key)
          ? value
          : value === "true";
    note(`set ${url.search}`);
    if (state.stream === "cut" || !state.live)
      for (const listener of listeners) listener.destroy();
    return json(response, state);
  }
  if (url.pathname === "/log")
    return json(response, { state, listeners: listeners.size, log });
  response.writeHead(404).end();
}).listen(port, "127.0.0.1", () =>
  console.log(`Test station on http://127.0.0.1:${port}`),
);

function asTrack(song) {
  return {
    album: null,
    ...song,
    artworkUrl: null,
    startedAt: null,
    durationSeconds: null,
  };
}
function json(response, value) {
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value, null, 1));
}
process.on("exit", () => encoder.kill());
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => process.exit());
