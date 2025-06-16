const express = require("express");
const app = express();
require('express-ws')(app);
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

  ws.on("message", function(msg) {
    try {
      const data = JSON.parse(msg);
      servers.set(id, data);
    } catch (e) {
      ws.send(e.toString());
    }
  });

  ws.on("close", () => {
    console.log("DISCONNECT", id);
    servers.delete(id);
  });
});

app.get("/list", (req, res) => {
  const data = Array.from(servers.entries());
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
