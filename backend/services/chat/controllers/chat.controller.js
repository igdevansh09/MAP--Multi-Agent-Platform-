import mongoose from "mongoose";
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";

export const createConversation = async (req, res) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const conversation = await Conversation.create({ userId });
    return res.status(201).json(conversation);
  } catch (error) {
    console.error("Conversation creation error:", error);
    return res.status(500).json({ message: "Conversation creation error" });
  }
};

export const getConversations = async (req, res) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const conversation = await Conversation.find({
      userId,
    }).sort({ updatedAt: -1 });

    return res.status(200).json(conversation);
  } catch (error) {
    console.error("Conversation fetch error:", error);
    return res.status(500).json({ message: "Conversation fetch error" });
  }
};

export const updateConversation = async (req, res) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const id = req.params.id || req.body?.id;
  const { title } = req.body ?? {};
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "A valid conversation id is required" });
  }
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ message: "A non-empty title is required" });
  }

  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: id, userId },
      { title: title.trim() },
      { new: true, runValidators: true },
    );
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    return res.status(200).json(conversation);
  } catch (error) {
    console.error("Conversation update error:", error);
    return res.status(500).json({ message: "Conversation update error" });
  }
};

export const saveMessage = async (req, res) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const { images, role, content, artifacts } = req.body ?? {};
  const conversationId =
    req.params.conversationId || req.body?.conversationId;

  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({ message: "A valid conversation id is required" });
  }
  if (!["user", "assistant"].includes(role)) {
    return res.status(400).json({ message: "role must be user or assistant" });
  }
  if (typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ message: "A non-empty content string is required" });
  }

  try {
    const conversation = await Conversation.exists({
      _id: conversationId,
      userId,
    });
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const message = await Message.create({
      conversationId,
      role,
      content: content.trim(),
      images,
      artifacts
    });

    return res.status(201).json(message);
  } catch (error) {
    console.error("Message save error:", error);
    return res.status(500).json({ message: "Message save error" });
  }
};


export const getMessages = async (req, res) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const conversationId =
    req.params.conversationId ||
    req.query.conversationId ||
    req.body?.conversationId;
  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({ message: "A valid conversation id is required" });
  }

  try {
    const conversation = await Conversation.exists({
      _id: conversationId,
      userId,
    });
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const messages = await Message.find({ conversationId }).sort({
      createdAt: 1,
      _id: 1,
    });

    return res.status(200).json(messages);
  } catch (error) {
    console.error("Message get error:", error);
    return res.status(500).json({ message: "Message get error" });
  }
};
