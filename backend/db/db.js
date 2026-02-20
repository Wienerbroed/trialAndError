import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { MongoClient, ObjectId } from "mongodb";
import bcrypt from "bcrypt";
import crypto from "crypto";
import nodemailer from "nodemailer";

const SALT_ROUNDS = 15;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const client = new MongoClient(process.env.DB_URL);
let db;

const connectDB = async () => {
    if (!db) {
        await client.connect();
        db = client.db("Node");
        console.log("✅ Connected to MongoDB");
    }
};

const getUserCollection = async () => {
    await connectDB();
    return db.collection("Users");
};

const getPostCollection = async () => {
    await connectDB();
    return db.collection("post");
};

/* ================= USERS ================= */
const insertNewUser = async (userName, password, email) => {
    const users = await getUserCollection();
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    return users.insertOne({
        userName,
        email,
        password: hashedPassword,
        swoosh: 100,
        lastSwooshUpdate: Date.now(),
        resetToken: null,
        resetTokenExpires: null,
        createdAt: new Date()
    });
};

const loginUser = async (userName, password) => {
    const users = await getUserCollection();
    const user = await users.findOne({ userName });
    if (!user) return null;
    const match = await bcrypt.compare(password, user.password);
    if (!match) return null;
    return user;
};

/* ================= SWOOSH ================= */
const updateSwoosh = async (userId) => {
    const users = await getUserCollection();
    const user = await users.findOne({ _id: new ObjectId(userId) });
    if (!user) return null;
    const now = Date.now();
    const minutesPassed = Math.floor((now - user.lastSwooshUpdate) / 60000);
    if (minutesPassed > 0) {
        const newSwoosh = user.swoosh + minutesPassed;
        await users.updateOne({ _id: user._id }, { $set: { swoosh: newSwoosh, lastSwooshUpdate: now } });
        return newSwoosh;
    }
    return user.swoosh;
};

/* ================= MARKETPLACE ================= */
const createSalesPost = async (sellerId, title, description, price, amount, category, imageUrl) => {
    const posts = await getPostCollection();
    return posts.insertOne({
        type: "salespost",
        sellerId: new ObjectId(sellerId),
        title,
        description,
        price: Number(price),
        amount: Number(amount),
        category,
        imageUrl: imageUrl || null,
        stars: 0,
        reviews: [],
        status: "active",
        createdAt: new Date()
    });
};

const getActiveSalesPosts = async () => {
    const posts = await getPostCollection();
    const result = await posts.find({ type: "salespost", status: "active" }).toArray();
    return result.map(p => ({
        _id: p._id.toString(),
        sellerId: p.sellerId.toString(),
        title: p.title,
        description: p.description,
        price: p.price,
        category: p.category,
        amount: p.amount,
        imageUrl: p.imageUrl,
        stars: p.stars || 0,
        reviews: p.reviews || [],
        status: p.status,
        createdAt: p.createdAt
    }));
};

// Only fetch sales posts for user (exclude transactions)
const getPostsByUser = async (userId) => {
    const posts = await getPostCollection();
    const result = await posts.find({ type: "salespost", sellerId: new ObjectId(userId) }).toArray();
    return result.map(p => ({
        _id: p._id.toString(),
        sellerId: p.sellerId.toString(),
        title: p.title,
        description: p.description,
        price: p.price,
        category: p.category,
        amount: p.amount,
        imageUrl: p.imageUrl,
        stars: p.stars || 0,
        reviews: p.reviews || [],
        status: p.status,
        createdAt: p.createdAt
    }));
};

const buyPost = async (buyerId, postId) => {
    const users = await getUserCollection();
    const posts = await getPostCollection();

    const post = await posts.findOne({ _id: new ObjectId(postId) });
    if (!post || post.status !== "active") throw new Error("Post not available");
    if (post.sellerId.toString() === buyerId) throw new Error("Cannot buy your own post");
    if (post.amount <= 0) throw new Error("Out of stock");

    const buyer = await users.findOne({ _id: new ObjectId(buyerId) });
    const seller = await users.findOne({ _id: post.sellerId });
    if (!buyer || !seller) throw new Error("Buyer or seller not found");
    if (buyer.swoosh < post.price) throw new Error("Not enough swoosh");

    // Update balances
    await users.updateOne({ _id: buyer._id }, { $inc: { swoosh: -post.price } });
    await users.updateOne({ _id: seller._id }, { $inc: { swoosh: post.price } });

    // Update post amount
    const newAmount = post.amount - 1;
    const newStatus = newAmount <= 0 ? "sold" : "active";
    await posts.updateOne({ _id: post._id }, { $set: { amount: newAmount, status: newStatus } });

    // Insert transaction document
    await posts.insertOne({
        type: "transaction",
        buyerId: new ObjectId(buyerId),
        sellerId: post.sellerId,
        postId: post._id,
        price: post.price,
        createdAt: new Date()
    });

    return { message: "Purchase successful", postId, price: post.price };
};

const updateSalesPost = async (userId, postId, data) => {
    const posts = await getPostCollection();
    const post = await posts.findOne({ _id: new ObjectId(postId) });
    if (!post) throw new Error("Post not found");
    if (post.sellerId.toString() !== userId) throw new Error("Not owner");

    const updateData = {};
    if (data.title) updateData.title = data.title;
    if (data.description) updateData.description = data.description;
    if (data.price !== undefined) updateData.price = Number(data.price);
    if (data.amount !== undefined) updateData.amount = Number(data.amount);
    if (data.category && ["toys","electronics","food","furniture","misc"].includes(data.category)) updateData.category = data.category;
    if (data.image) updateData.imageUrl = data.image;

    await posts.updateOne({ _id: post._id }, { $set: updateData });
    return { message: "Post updated" };
};

const deleteSalesPost = async (userId, postId) => {
    const posts = await getPostCollection();
    const post = await posts.findOne({ _id: new ObjectId(postId) });
    if (!post) throw new Error("Post not found");
    if (post.sellerId.toString() !== userId) throw new Error("Not owner");

    await posts.deleteOne({ _id: post._id });
    return { message: "Post deleted" };
};

const addReview = async (userId, postId, stars) => {
    if (stars < 0 || stars > 5) throw new Error("Invalid rating");
    const posts = await getPostCollection();
    const post = await posts.findOne({ _id: new ObjectId(postId) });
    if (!post) throw new Error("Post not found");

    const review = { userId, stars, createdAt: new Date() };
    const newReviews = [...(post.reviews || []), review];
    const avgStars = newReviews.reduce((sum, r) => sum + r.stars, 0) / newReviews.length;

    await posts.updateOne({ _id: post._id }, { $set: { reviews: newReviews, stars: avgStars } });
    return { message: "Review added", stars: avgStars };
};

/* ================= PASSWORD RESET ================= */
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

const createResetToken = async (email) => {
    const users = await getUserCollection();
    const user = await users.findOne({ email });
    if (!user) return; // silently ignore

    const token = crypto.randomBytes(32).toString("hex");
    const expires = Date.now() + 3600000; // 1 hour

    await users.updateOne({ email }, { $set: { resetToken: token, resetTokenExpires: expires } });

    // SPA hash routing: #/reset-password
    const resetLink = `http://localhost:8080/#/reset-password?token=${token}`;

    await transporter.sendMail({
        to: email,
        subject: "Password Reset",
        html: `<p>Click to reset password:</p>
            <a href="http://localhost:8080/#/reset-password?token=${token}">Reset Password</a>`
    });

    console.log("Reset link:", resetLink); // for testing
};

// ---------------- Reset Password ----------------
const resetPassword = async (token, newPassword) => {
    const users = await getUserCollection();
    const user = await users.findOne({
        resetToken: token,
        resetTokenExpires: { $gt: Date.now() }
    });

    if (!user) throw new Error("Invalid or expired token");

    const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await users.updateOne(
        { _id: user._id },
        { $set: { password: hashedPassword }, $unset: { resetToken: "", resetTokenExpires: "" } }
    );

    return true;
};

/* ================= TRANSACTIONS ================= */
const getTransactionsByUser = async (userId, fromDate = null, toDate = null) => {
    const posts = await getPostCollection();
    const users = await getUserCollection();

    // Build query
    let query = { type: "transaction", $or: [{ buyerId: new ObjectId(userId) }, { sellerId: new ObjectId(userId) }] };
    if (fromDate) query.createdAt = { ...query.createdAt, $gte: new Date(fromDate) };
    if (toDate) query.createdAt = { ...query.createdAt, $lte: new Date(toDate) };

    // Fetch transactions sorted by newest first
    const transactions = await posts.find(query).sort({ createdAt: -1 }).toArray();

    // Fetch all involved user IDs to map to usernames
    const userIds = [
        ...new Set(transactions.flatMap(t => [t.buyerId.toString(), t.sellerId.toString()]))
    ];
    const usersData = await users.find({ _id: { $in: userIds.map(id => new ObjectId(id)) } }).toArray();
    const userMap = {};
    usersData.forEach(u => {
        userMap[u._id.toString()] = u.userName;
    });

    // Map transactions to include usernames
    return transactions.map(t => ({
        _id: t._id.toString(),
        buyerId: t.buyerId.toString(),
        buyerUsername: userMap[t.buyerId.toString()] || "Unknown",
        sellerId: t.sellerId.toString(),
        sellerUsername: userMap[t.sellerId.toString()] || "Unknown",
        postId: t.postId.toString(),
        price: t.price,
        createdAt: t.createdAt
    }));
};




export {
    insertNewUser,
    loginUser,
    updateSwoosh,
    createSalesPost,
    getActiveSalesPosts,
    getPostsByUser,
    buyPost,
    updateSalesPost,
    deleteSalesPost,
    addReview,
    createResetToken,
    getUserCollection,
    getPostCollection,
    getTransactionsByUser,
    resetPassword
};
