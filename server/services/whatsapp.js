// server/services/whatsapp.js

const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode");

let qrCodeData = "";
let isClientReady = false;

const client = new Client({
  authStrategy: new LocalAuth({ clientId: "whatsapp-crm-session" }),
  puppeteer: {
    headless: true, // <-- change this to debug, keep false
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

client.on("qr", async (qr) => {
  console.log("⚠️ QR Code received, scan it with WhatsApp.");
  qrCodeData = await qrcode.toDataURL(qr);
});

client.on("ready", () => {
  console.log("✅ WhatsApp is ready!");
  isClientReady = true;
});

client.on("authenticated", () => {
  console.log("🔐 WhatsApp authenticated.");
});

client.on("disconnected", (reason) => {
  console.log("❌ WhatsApp disconnected: ", reason);
  isClientReady = false;
  qrCodeData = "";
  client.initialize();
});

client.initialize();

module.exports = {
  client,
  getQRCode: () => qrCodeData,
  isReady: () => isClientReady,
};
