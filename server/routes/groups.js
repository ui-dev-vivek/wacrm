// server/routes/groups.js

const express = require("express");
const router = express.Router();
const { client } = require("../services/whatsapp");

router.get("/all", async (req, res) => {
  try {
    const chats = await client.getChats();
    const groups = chats
      .filter((chat) => chat.isGroup)
      .map((group) => ({
        id: group.id._serialized,
        name: group.name,
        participants: group.participants?.length || 0,
      }));

    res.json(groups);
  } catch (error) {
    console.error("❌ Error fetching groups:", error);
    res.status(500).json({ error: "Failed to fetch groups" });
  }
});
// server/routes/groups.js
router.get("/:id/members", async (req, res) => {
  const groupId = req.params.id;
  try {
    const chats = await client.getChats();
    const group = chats.find((chat) => chat.id._serialized === groupId && chat.isGroup);

    if (!group) return res.status(404).json({ error: "Group not found" });

    const members = group.participants.map((p) => ({
      id: p.id._serialized,
      name: p.name || p.pushname || "Unknown",
    }));

    res.json(members);
  } catch (error) {
    console.error("Error extracting members:", error);
    res.status(500).json({ error: "Failed to extract members" });
  }
});


module.exports = router;
