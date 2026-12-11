// server.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.text());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Folder for each device’s message file
const dataDir = path.join(__dirname, "device_data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

function getDeviceFile(id) {
  return path.join(dataDir, `${id}.txt`);
}

// =====================================
// GET /message?id=device1
// =====================================
app.get("/message", (req, res) => {
  const id = req.query.id || "default";
  const file = getDeviceFile(id);

  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "0000000000 000");
  }

  fs.readFile(file, "utf8", (err, data) => {
    if (err) return res.status(500).send("ERROR");
    console.log(`📡 ${id} fetched: ${data.trim()}`);
    res.type("text/plain").send(data.trim());
  });
});

// =====================================
// POST /message (update device message)
// =====================================
app.post("/message", (req, res) => {
  const id = req.body.id?.trim();
  const newMessage = req.body.message?.trim();

  if (!id || !newMessage) return res.status(400).send("Missing ID or message");

  const file = getDeviceFile(id);
  fs.writeFile(file, newMessage, (err) => {
    if (err) return res.status(500).send("Failed to write");
    console.log(`✅ Updated ${id}: ${newMessage}`);
    res.send(`
      <html>
        <body style="font-family:Arial;background:#0d1117;color:#c9d1d9;text-align:center;margin-top:100px;">
          <h2>✅ Message Updated for ${id}</h2>
          <p><b>${newMessage}</b></p>
          <a href="/" style="color:#58a6ff;">Go Back</a>
        </body>
      </html>
    `);
  });
});

// =====================================
// BRIGHTNESS API
// GET /brightness?id=device2 returns 0..100
// POST /brightness saves form values id + brightness
// =====================================
const brightnessDir = path.join(__dirname, "brightness_data");
if (!fs.existsSync(brightnessDir)) fs.mkdirSync(brightnessDir);

function getBrightnessFile(id) {
  const safeId = String(id || "default").replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(brightnessDir, `${safeId}.txt`);
}

app.get("/brightness", (req, res) => {
  const id = String(req.query.id || "default");
  const file = getBrightnessFile(id);

  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "100");
  }

  fs.readFile(file, "utf8", (err, data) => {
    if (err) return res.status(500).type("text/plain").send("ERROR");
    const parsed = parseInt(data.trim(), 10);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 100;
    res.type("text/plain").send(String(value));
  });
});

app.post("/brightness", (req, res) => {
  const id = String(req.body.id || "").trim();
  const rawBrightness = req.body.brightness;

  if (!id || rawBrightness === undefined) {
    return res.status(400).type("text/plain").send("Missing ID or brightness");
  }

  const parsed = parseInt(rawBrightness, 10);
  if (!Number.isFinite(parsed)) {
    return res.status(400).type("text/plain").send("Invalid brightness");
  }

  const value = Math.max(0, Math.min(100, parsed));
  const file = getBrightnessFile(id);

  fs.writeFile(file, String(value), (err) => {
    if (err) return res.status(500).type("text/plain").send("Failed to save brightness");
    console.log(`🔆 Brightness for ${id}: ${value}%`);
    res.send(`
      <html>
        <body style="font-family:Arial;background:#0d1117;color:#c9d1d9;text-align:center;margin-top:100px;">
          <h2>🔆 Brightness saved for ${id}</h2>
          <p><b>${value}%</b></p>
          <a href="/" style="color:#58a6ff;">Go Back</a>
        </body>
      </html>
    `);
  });
});

// =====================================
// CONTROL PANEL PAGE
// =====================================
app.get("/", (req, res) => {
  const files = fs.existsSync(dataDir)
    ? fs.readdirSync(dataDir).filter(f => f.endsWith(".txt"))
    : [];

  let list = files.map(f => `<li>${f.replace(".txt", "")}</li>`).join("") || "<li>No devices yet</li>";

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Samtronics Multi-Device Control</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body { font-family: Arial; background: #0d1117; color: #c9d1d9; text-align: center; margin-top: 40px; }
        form { background: #161b22; padding: 20px; border-radius: 10px; width: 320px; margin: auto; }
        input, button { padding: 10px; margin: 5px; border-radius: 5px; border: none; width: 90%; }
        button { background: #238636; color: white; cursor: pointer; }
        ul { list-style: none; padding: 0; margin-top: 20px; }
      </style>
    </head>
    <body>
      <h1>Price display</h1>
      <form action="/message" method="POST">
        <input type="text" name="id" placeholder="Device ID (e.g. device1)" required><br>
        <input type="text" name="message" placeholder="Message (e.g. 0741842196 100)" required><br>
        <button type="submit">Update Message</button>
      </form>
      <form action="/brightness" method="POST" style="margin-top:18px;">
        <h3>🔆 Display Brightness</h3>
        <input type="text" name="id" placeholder="Device ID (e.g. device2)" required>
        <input type="range" id="brightness" name="brightness" min="0" max="100" value="100" style="width:90%;">
        <p><span id="brightnessValue">100</span>%</p>
        <button type="submit">Save Brightness</button>
      </form>
      <script>
        const slider = document.getElementById('brightness');
        const valueLabel = document.getElementById('brightnessValue');
        slider.addEventListener('input', () => valueLabel.textContent = slider.value);
      </script>
      <h3>📋 Active Devices</h3>
      <ul>${list}</ul>
    </body>
    </html>
  `);
});

// =====================================
// START SERVER
// =====================================
app.listen(PORT, () => {
  console.log(`✅ Samtronics Server running at: http://10.185.135.31:${PORT}`);
  console.log(`📡 Endpoint for ESP8266: http://10.185.135.31:${PORT}/message?id=device1`);
});
