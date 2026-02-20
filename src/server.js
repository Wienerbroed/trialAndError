import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";
import { ObjectId } from "mongodb";

import {
    loginUser,
    insertNewUser,
    createResetToken,
    getUserCollection,
    createSalesPost,
    getActiveSalesPosts,
    getPostsByUser,
    buyPost,
    addReview,
    updateSalesPost,
    deleteSalesPost,
    getTransactionsByUser,
} from "../backend/db/db.js";

import { generateToken, verifyToken } from "./utils/jwt.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// ---------------- Multer ----------------
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, "../uploads")),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// ---------------- Auth Middleware ----------------
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No token provided" });
    const token = authHeader.split(" ")[1];
    try {
        req.user = verifyToken(token);
        next();
    } catch {
        return res.status(401).json({ error: "Invalid token" });
    }
};

// ---------------- Auth Routes ----------------
app.post("/register", async (req, res) => {
    const { username, password, email } = req.body;
    if (!username || !password || !email) return res.status(400).json({ error: "Missing fields" });
    try {
        await insertNewUser(username, password, email);
        res.json({ message: "User registered" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Registration failed" });
    }
});

app.post("/login", async (req, res) => {
    const { username, password } = req.body;
    const user = await loginUser(username, password);
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const token = generateToken({ id: user._id.toString(), username: user.userName, swoosh: user.swoosh });
    res.json({ token });
});

app.get("/protected", authMiddleware, async (req, res) => {
    try {
        const users = await getUserCollection();
        const user = await users.findOne({ _id: new ObjectId(req.user.id) });
        res.json({ user: { id: user._id.toString(), username: user.userName, swoosh: user.swoosh } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not fetch user" });
    }
});

// ---------------- Marketplace ----------------
// Create new post
app.post("/sales", authMiddleware, upload.single("image"), async (req, res) => {
    const { title, description, price, amount, category } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
    if (!title || !description || !price || !amount || !category)
        return res.status(400).json({ error: "Missing fields" });
    try {
        await createSalesPost(req.user.id, title, description, price, amount, category, imageUrl);
        res.json({ message: "Sales post created" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not create post" });
    }
});

// Get all active sales posts
app.get("/sales", async (req, res) => {
    try {
        const posts = await getActiveSalesPosts();
        res.json(posts);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not fetch posts" });
    }
});

// Get logged-in user's sales posts only (exclude transactions)
app.get("/sales/user", authMiddleware, async (req, res) => {
    try {
        const posts = await getPostsByUser(req.user.id);
        res.json(posts);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not fetch user posts" });
    }
});

// Buy post
app.post("/buy/:postId", authMiddleware, async (req, res) => {
    const { postId } = req.params;
    try {
        const result = await buyPost(req.user.id, postId);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Purchase failed" });
    }
});

// Edit post
app.put("/sales/:postId", authMiddleware, upload.single("image"), async (req, res) => {
    const { postId } = req.params;
    const { title, description, price, amount, category } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
    try {
        await updateSalesPost(req.user.id, postId, { title, description, price, amount, category, image: imageUrl });
        res.json({ message: "Post updated" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Could not update post" });
    }
});

// Delete post
app.delete("/sales/:postId", authMiddleware, async (req, res) => {
    const { postId } = req.params;
    try {
        await deleteSalesPost(req.user.id, postId);
        res.json({ message: "Post deleted" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Could not delete post" });
    }
});

// Add review (stars only)
app.post("/review/:postId", authMiddleware, async (req, res) => {
    const { postId } = req.params;
    const { stars } = req.body;
    try {
        const result = await addReview(req.user.id, postId, Number(stars));
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Could not add review" });
    }
});

// ---------------- Transactions ----------------
// Fetch transactions for logged-in user, optional date range
app.get("/transactions", authMiddleware, async (req, res) => {
    try {
        const { fromDate, toDate } = req.query;
        const transactions = await getTransactionsByUser(req.user.id, fromDate, toDate);
        res.json(transactions);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Could not fetch transactions" });
    }
});

// ---------------- Reset Password ----------------
// ---------------- Forgot Password ----------------
app.post("/forgot-password", async (req, res) => {
    const { email } = req.body;
    try {
        await createResetToken(email);
        res.json({ message: "Reset link sent if email exists." });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error sending email" });
    }
});

// Reset password
app.post("/reset-password", async (req, res) => {
    const { token, newPassword } = req.body;
    try {
        const users = await getUserCollection();
        const user = await users.findOne({ resetToken: token, resetTokenExpires: { $gt: Date.now() } });
        if (!user) return res.status(400).json({ error: "Invalid or expired token" });

        const hashedPassword = await bcrypt.hash(newPassword, 15);
        await users.updateOne(
            { _id: user._id },
            { $set: { password: hashedPassword }, $unset: { resetToken: "", resetTokenExpires: "" } }
        );
        res.json({ message: "Password reset successful" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error resetting password" });
    }
});


app.get("/ResetPassword", (req, res) => {
  res.sendFile(path.resolve("path/to/ResetPassword.html"));
});




// ---------------- Start Server ----------------
app.listen(3000, () => console.log("Server running on port 3000"));
