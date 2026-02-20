import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "supersecret";

const generateToken = (user) => {
    // user object: { id, username, swoosh }
    return jwt.sign(
        { id: user.id, username: user.username, swoosh: user.swoosh },
        SECRET,
        { expiresIn: "1h" }
    );
};

const verifyToken = (token) => {
    return jwt.verify(token, SECRET);
};

export { generateToken, verifyToken };
