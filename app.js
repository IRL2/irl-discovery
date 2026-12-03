const express = require("express");
const app = express();
const expressWs = require('express-ws')(app);
app.set("trust proxy", true);
app.use(express.json());
app.use(require('cors')());
const port = process.env.PORT || 3001;

/** @type {Map<string, any>} */
const servers = new Map();

const chars = "0123456789";
function random_char() {
  return chars[Math.floor(Math.random() * chars.length)];
}

function random_id() {
  return new Array(4).fill(0).map(random_char).join("");
}

app.ws("/", function(ws, req) {
  const id = random_id();
  ws.send(JSON.stringify({ id }));

  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });

  ws.on("message", function(msg) {
    try {
      const data = JSON.parse(msg);
      servers.set(id, { ...data, ip: req.ip });
    } catch (e) {
      ws.send(e.toString());
    }
  });

  ws.on("close", () => {
    console.log("DISCONNECT", id);
    servers.delete(id);
  });
});

// Ping every connection, and drop any that didn't answer the previous ping. A server that loses power or its
// network never closes its connection, so without this its entry stays listed until this service restarts.
// WebSocket clients (browsers, Python websockets, .NET) answer pings automatically.
const PING_SECONDS = Number(process.env.PING_SECONDS) || 30;
setInterval(() => {
  for (const ws of expressWs.getWss().clients) {
    if (!ws.isAlive) {
      ws.terminate();  // emits "close", which removes the entry
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, PING_SECONDS * 1000);

app.get("/", (req, res) => {
  const elements = [];

  elements.push("<ul>");
  for (const [code, data] of servers.entries()) {
    const status = data.ip == req.ip ? "neighbour" : "unavailable";
    elements.push(`<li><b>${code}:</b> <a href="${data.https}">${data.name}</a> (${status})</li>`);
  }
  elements.push("</ul>");

  res.type("html").send(html.replace("<!--SERVER_LIST-->", elements.join("")));
});

app.get("/list", (req, res) => {
  const data = Array.from(servers.entries().map(([code, info]) => ({ code, info })));
  res.type('json').send(data);
});

app.get("/item/:id", (req, res) => {
  const data = servers.get(req.params.id);
  res.type("json").send(data);
});

app.get("/go/:id", (req, res) => {
  const data = servers.get(req.params.id);
  res.redirect(data.web);
});

const server = app.listen(port, () => console.log(`Example app listening on port ${port}!`));

server.keepAliveTimeout = 120 * 1000;
server.headersTimeout = 120 * 1000;

const html = `
<!DOCTYPE html>
<html>
  <head>
    <title>IRL Server Discovery</title>
    <style>
      @import url("https://p.typekit.net/p.css?s=1&k=vnd5zic&ht=tk&f=39475.39476.39477.39478.39479.39480.39481.39482&a=18673890&app=typekit&e=css");
      @font-face {
        font-family: "neo-sans";
        src: url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/l?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("woff2"), url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/d?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("woff"), url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/a?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("opentype");
        font-style: normal;
        font-weight: 700;
      }
      html {
        font-family: neo-sans;
        font-weight: 700;
        font-size: calc(62rem / 16);
      }
      body {
        background: white;
      }
      section {
        border-radius: 1em;
        padding: 1em;
        position: absolute;
        top: 50%;
        left: 50%;
        margin-right: -50%;
        transform: translate(-50%, -50%);
      }
    </style>
  </head>
  <body>
    <section>
      <!--SERVER_LIST-->
    </section>
  </body>
</html>
`
