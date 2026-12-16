import { Server } from "socket.io";
import http from "http";
import express from "express";
import { socketAuthMiddleware } from "../middleware/socketAuthMiddleware.js";
import User from "../models/User.js";
import Message from "../models/Message.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173","https://chatify-messenger.vercel.app"],
    credentials: true,
  },
});

// apply authentication middleware to all socket connections
io.use(socketAuthMiddleware);

// we will use this function to check if the user is online or not
export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

// this is for storig online users
const userSocketMap = {}; // {userId:socketId}

io.on("connection", async (socket) => {
  console.log("A user connected", socket.user.fullName);

  const userId = socket.userId;
  userSocketMap[userId] = socket.id;

  try {
    await User.findByIdAndUpdate(userId, { isOnline: true });
  } catch (error) {
    console.error("Error updating online status:", error.message);
  }

  // io.emit() is used to send events to all connected clients
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  socket.on("markMessagesRead", async ({ senderId } = {}) => {
    try {
      const readerId = socket.userId;

      if (!senderId || String(senderId) === String(readerId)) {
        return;
      }

      const unreadMessages = await Message.find({
        senderId,
        receiverId: readerId,
        isRead: false,
      }).select("_id");

      if (unreadMessages.length === 0) return;

      const messageIds = unreadMessages.map((message) =>
        message._id.toString(),
      );

      await Message.updateMany(
        {
          _id: { $in: messageIds },
          senderId,
          receiverId: readerId,
          isRead: false,
        },
        {
          $set: { isRead: true },
        },
      );

      const senderSocketId = getReceiverSocketId(String(senderId));

      if (senderSocketId) {
        io.to(senderSocketId).emit("messagesRead", {
          messageIds,
          readerId: String(readerId),
        });
      }
    } catch (error) {
      console.error("Error marking messages as read:", error.message);
    }
  });

  
  // Typing Indicator Events
  socket.on("typing", ({ receiverId } = {}) => {
    if (!receiverId || String(receiverId) === String(userId)) return;

    const receiverSocketId = getReceiverSocketId(String(receiverId));

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("userTyping", {
        senderId: String(userId),
      });
    }
  });

  socket.on("stopTyping", ({ receiverId } = {}) => {
    if (!receiverId || String(receiverId) === String(userId)) return;

    const receiverSocketId = getReceiverSocketId(String(receiverId));

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("userStoppedTyping", {
        senderId: String(userId),
      });
    }
  });


  // with socket.on we listen for events from clients
  socket.on("disconnect", async () => {
    console.log("A user disconnected", socket.user.fullName);

    if (userSocketMap[userId] === socket.id) {
      delete userSocketMap[userId];

      try {
        await User.findByIdAndUpdate(userId, { isOnline: false });
      } catch (error) {
        console.error("Error updating offline status:", error.message);
      }
    }

    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

export { io, app, server };
