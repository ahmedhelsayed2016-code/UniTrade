import express from "express";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Item from "../models/Item.js";
import { requireStudent } from "./requireStudent.js";

const router = express.Router();
router.use(express.json());


function formatUser(user) {
    if (!user || typeof user !== "object") return null;
    return {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        university: user.university,
        major: user.major
    };
}

function formatConversation(conv, currentStudentId, unreadCount = 0, lastMsg = null) {
    const isBuyer = String(conv.buyer?._id || conv.buyer) === String(currentStudentId);
    const otherRaw = isBuyer ? conv.seller : conv.buyer;
    const item = conv.item && typeof conv.item === "object" && conv.item._id
        ? {
            id: conv.item._id,
            title: conv.item.title,
            price: conv.item.price,
            category: conv.item.category,
            condition: conv.item.condition || "used",
            status: conv.item.status,
            imageUrl: conv.item.imageType
                ? `/api/items/${conv.item._id}/image?v=${conv.item.updatedAt?.getTime() ?? 0}`
                : null
        }
        : null;

    return {
        id: conv._id,
        role: isBuyer ? "buyer" : "seller",
        otherUser: formatUser(otherRaw),
        item,
        lastMessageText: lastMsg?.text ?? conv.lastMessageText ?? "",
        lastMessageAt: lastMsg?.createdAt ?? conv.lastMessageAt ?? conv.updatedAt,
        unreadCount
    };
}

function formatMessage(msg) {
    const senderObj = msg.sender && typeof msg.sender === "object" && msg.sender._id
        ? formatUser(msg.sender)
        : { id: msg.sender };

    return {
        id: msg._id,
        text: msg.text,
        sender: senderObj,
        isRead: Boolean(msg.isRead),
        createdAt: msg.createdAt
    };
}

// بدء محادثة جديدة أو فتح محادثة موجودة بخصوص منتج
async function startConversation(req, res) {
    try {
const itemId = req.body?.itemId || req.body?.item || req.body?.id || req.params?.itemId;        if (!mongoose.isValidObjectId(itemId)) {
            return res.status(400).json({ message: "Invalid item id." });
        }

        const item = await Item.findById(itemId);
        if (!item) {
            return res.status(404).json({ message: "Item not found." });
        }

        if (String(item.seller) === String(req.student._id)) {
            return res.status(400).json({ message: "You cannot start a chat on your own listing." });
        }

        let conv = await Conversation.findOne({
            item: item._id,
            buyer: req.student._id
        });

        if (!conv) {
            conv = await Conversation.create({
                item: item._id,
                buyer: req.student._id,
                seller: item.seller
            });
        }

        await conv.populate([
            { path: "buyer", select: "firstName lastName username university major" },
            { path: "seller", select: "firstName lastName username university major" },
            { path: "item", select: "title price category condition status imageType updatedAt" }
        ]);

        return res.status(201).json({
            conversation: formatConversation(conv, req.student._id, 0)
        });
    } catch {
        return res.status(500).json({ message: "Could not start conversation." });
    }
}

router.post("/conversations", requireStudent, startConversation);
router.post("/", requireStudent, startConversation);

router.get("/conversations", requireStudent, async (req, res) => {
    try {
        const conversations = await Conversation.find({
            $or: [{ buyer: req.student._id }, { seller: req.student._id }]
        })
            .populate("buyer", "firstName lastName username university major")
            .populate("seller", "firstName lastName username university major")
            .populate("item", "title price category condition status imageType updatedAt")
            .sort({ updatedAt: -1 });

        const validConversations = conversations.filter(conv => conv.item !== null);

        const formatted = await Promise.all(
            validConversations.map(async conv => {
                const [unreadCount, lastMsg] = await Promise.all([
                    Message.countDocuments({
                        conversation: conv._id,
                        sender: { $ne: req.student._id },
                        isRead: false
                    }),
                    Message.findOne({ conversation: conv._id })
                        .sort({ createdAt: -1 })
                        .select("text createdAt")
                ]);
                return formatConversation(conv, req.student._id, unreadCount, lastMsg);
            })
        );

        const totalUnread = formatted.reduce((sum, c) => sum + c.unreadCount, 0);

        return res.json({
            conversations: formatted,
            totalUnread
        });
    } catch {
        return res.status(500).json({ message: "Could not load conversations." });
    }
});

// جلب رسائل محادثة معينة وتعليمها كمقروءة
router.get("/conversations/:id/messages", requireStudent, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation id." });
        }

        const conv = await Conversation.findById(req.params.id)
            .populate("buyer", "firstName lastName username university major")
            .populate("seller", "firstName lastName username university major")
            .populate("item", "title price category condition status imageType updatedAt");

        if (!conv) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        const isParticipant =
            String(conv.buyer?._id || conv.buyer) === String(req.student._id) ||
            String(conv.seller?._id || conv.seller) === String(req.student._id);

        if (!isParticipant) {
            return res.status(403).json({ message: "Not allowed." });
        }

        await Message.updateMany(
            {
                conversation: conv._id,
                sender: { $ne: req.student._id },
                isRead: false
            },
            { $set: { isRead: true } }
        );

        const messages = await Message.find({ conversation: conv._id })
            .populate("sender", "firstName lastName username")
            .sort({ createdAt: 1 });

        return res.json({
            conversation: formatConversation(conv, req.student._id, 0),
            messages: messages.map(formatMessage)
        });
    } catch {
        return res.status(500).json({ message: "Could not load messages." });
    }
});

// إرسال رسالة جديدة
router.post("/conversations/:id/messages", requireStudent, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation id." });
        }

        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        if (!text) {
            return res.status(400).json({ message: "Message text is required." });
        }

        const conv = await Conversation.findById(req.params.id);
        if (!conv) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        const isParticipant =
            String(conv.buyer) === String(req.student._id) ||
            String(conv.seller) === String(req.student._id);

        if (!isParticipant) {
            return res.status(403).json({ message: "Not allowed." });
        }

        const msg = await Message.create({
            conversation: conv._id,
            sender: req.student._id,
            text,
            isRead: false
        });

        conv.updatedAt = new Date();
        await conv.save();

        await msg.populate("sender", "firstName lastName username");

        return res.status(201).json({
            message: formatMessage(msg)
        });
    } catch {
        return res.status(500).json({ message: "Could not send message." });
    }
});

// تعليم رسائل محادثة كمقروءة عند فتحها
router.patch("/conversations/:id/read", requireStudent, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid conversation id." });
        }

        await Message.updateMany(
            {
                conversation: req.params.id,
                sender: { $ne: req.student._id },
                isRead: false
            },
            { $set: { isRead: true } }
        );

        return res.json({ ok: true });
    } catch {
        return res.status(500).json({ message: "Could not mark messages as read." });
    }
});

export default router;