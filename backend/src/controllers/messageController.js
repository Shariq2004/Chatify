import cloudinary from "../config/cloudinary.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import fs from "fs";
import { getReceiverSocketId, io } from "../config/socket.js";

export const getAllContacts = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const filteredUsers = await User.find({
      _id: { $ne: loggedInUserId },
    }).select("-password");

    res.status(200).json(filteredUsers);
  } catch (error) {
    console.log("Error in getAllContacts:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMessagesByUserId = async (req, res) => {
  try {
    const myId = req.user._id;
    const { id: userToChatId } = req.params;

    const unreadMessages = await Message.find({
      senderId: userToChatId,
      receiverId: myId,
      isRead: false,
      isDeleted: false,
    }).select("_id");

    if (unreadMessages.length > 0) {
      const messageIds = unreadMessages.map((message) =>
        message._id.toString(),
      );

      await Message.updateMany(
        {
          _id: { $in: messageIds },
          senderId: userToChatId,
          receiverId: myId,
          isRead: false,
          isDeleted: false,
        },
        {
          $set: { isRead: true },
        },
      );

      const senderSocketId = getReceiverSocketId(userToChatId.toString());

      if (senderSocketId) {
        io.to(senderSocketId).emit("messagesRead", {
          messageIds,
          readerId: myId.toString(),
        });
      }
    }

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    })
      .populate("senderId", "fullName profilePic")
      .sort({ createdAt: 1 });

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages controller:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { text } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    const messageText = typeof text === "string" ? text.trim() : "";

    if (!messageText && !req.file) {
      return res.status(400).json({ message: "Text or image is required." });
    }

    if (senderId.equals(receiverId)) {
      return res
        .status(400)
        .json({ message: "Cannot send messages to yourself." });
    }

    const receiverExists = await User.exists({ _id: receiverId });
    if (!receiverExists) {
      return res.status(404).json({ message: "Receiver not found." });
    }

    let imageUrl;
    let imagePublicId;

    if (req.file) {
      const uploadResponse = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
        folder: "chatify-message-img",
      });

      imageUrl = uploadResponse.secure_url;
      imagePublicId = uploadResponse.public_id;

      fs.unlinkSync(req.file.path);
    }

    const newMessage = new Message({
      senderId,
      receiverId,
      text: messageText,
      image: imageUrl,
      imagePublicId,
    });

    await newMessage.save();

    // const receiverSocketId = getReceiverSocketId(receiverId);
    // if(receiverSocketId){
    //   io.to(receiverSocketId).emit("newMessage", newMessage);
    // }

    // res.status(201).json(newMessage);

    const populatedMessage = await Message.findById(newMessage._id).populate(
      "senderId",
      "fullName profilePic",
    );

    const receiverSocketId = getReceiverSocketId(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", populatedMessage);
    }

    res.status(201).json(populatedMessage);
  } catch (error) {
    console.log("Error in sendMessage controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const editMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    const userId = req.user._id;

    const updatedText = typeof text === "string" ? text.trim() : "";

    if (!updatedText) {
      return res.status(400).json({
        message: "Message text cannot be empty.",
      });
    }

    if (updatedText.length > 2000) {
      return res.status(400).json({
        message: "Message cannot exceed 2000 characters.",
      });
    }

    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({ message: "Message not found." });
    }

    if (!message.senderId.equals(userId)) {
      return res.status(403).json({
        message: "You can only edit your own messages.",
      });
    }

    if (message.isDeleted) {
      return res.status(400).json({
        message: "Deleted messages cannot be edited.",
      });
    }

    if (!message.text) {
      return res.status(400).json({
        message: "Image-only messages cannot be edited.",
      });
    }

    message.text = updatedText;
    message.isEdited = true;
    message.editedAt = new Date();

    await message.save();

    const updatedMessage = await Message.findById(id).populate(
      "senderId",
      "fullName profilePic",
    );

    // Notify both sender and receiver
    const receiverSocketId = getReceiverSocketId(message.receiverId.toString());

    const senderSocketId = getReceiverSocketId(message.senderId.toString());

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("messageEdited", updatedMessage);
    }

    if (senderSocketId) {
      io.to(senderSocketId).emit("messageEdited", updatedMessage);
    }

    return res.status(200).json(updatedMessage);
  } catch (error) {
    console.log("Error in editMessage:", error.message);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(id);

    if (!message) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    if (!message.senderId.equals(userId)) {
      return res.status(403).json({
        message: "You can only delete your own messages.",
      });
    }

    if (message.isDeleted) {
      return res.status(400).json({
        message: "Message is already deleted.",
      });
    }

    const imagePublicId = message.imagePublicId;

    message.text = "";
    message.image = "";
    message.isDeleted = true;
    message.deletedAt = new Date();

    await message.save();

    if (imagePublicId) {
      try {
        const result = await cloudinary.uploader.destroy(imagePublicId, {
          resource_type: "image",
        });

        if (result.result === "ok" || result.result === "not found") {
          message.imagePublicId = "";
          await message.save();
        }
      } catch (cloudinaryError) {
        console.error(
          "Cloudinary image deletion failed:",
          cloudinaryError.message,
        );
      }
    }

    const deletedMessage = {
      _id: message._id,
      senderId: message.senderId,
      receiverId: message.receiverId,
      text: "",
      image: "",
      isDeleted: true,
      deletedAt: message.deletedAt,
      createdAt: message.createdAt,
    };

    // Notify both sender and receiver
    const receiverSocketId = getReceiverSocketId(message.receiverId.toString());

    const senderSocketId = getReceiverSocketId(message.senderId.toString());

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("messageDeleted", deletedMessage);
    }

    if (senderSocketId) {
      io.to(senderSocketId).emit("messageDeleted", deletedMessage);
    }

    return res.status(200).json(deletedMessage);
  } catch (error) {
    console.log("Error in deleteMessage:", error.message);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getChatPartners = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;

    const messages = await Message.find({
      $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }],
    }).sort({ createdAt: -1 });

    const chatPartnerIds = [
      ...new Set(
        messages.map((msg) =>
          msg.senderId.toString() === loggedInUserId.toString()
            ? msg.receiverId.toString()
            : msg.senderId.toString(),
        ),
      ),
    ];

    const chatPartners = await User.find({
      _id: { $in: chatPartnerIds },
    }).select("-password");

    const chats = chatPartnerIds.map((partnerId) => {
      const partner = chatPartners.find(
        (user) => user._id.toString() === partnerId,
      );

      const lastMessage = messages.find(
        (msg) =>
          (msg.senderId.toString() === loggedInUserId.toString() &&
            msg.receiverId.toString() === partnerId) ||
          (msg.senderId.toString() === partnerId &&
            msg.receiverId.toString() === loggedInUserId.toString()),
      );

      const unreadCount = messages.filter(
        (msg) =>
          msg.senderId.toString() === partnerId &&
          msg.receiverId.toString() === loggedInUserId.toString() &&
          !msg.isRead &&
          !msg.isDeleted,
      ).length;

      return {
        ...partner.toObject(),
        // lastMessage: lastMessage?.text || (lastMessage?.image ? "Photo" : ""),
        lastMessage: lastMessage
          ? lastMessage.isDeleted
            ? "This message was deleted"
            : lastMessage.text || (lastMessage.image ? "Photo" : "")
          : "",
        lastMessageTime: lastMessage?.createdAt || null,
        unreadCount,
      };
    });

    res.status(200).json(chats);
  } catch (error) {
    console.error("Error in getChatPartners:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
