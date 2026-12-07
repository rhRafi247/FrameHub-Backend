import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import cookieParser from "cookie-parser";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
const port = process.env.PORT || 5000;

const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "https://frame-hub-client.vercel.app",
      process.env.CLIENT_URL,
    ].filter(Boolean),
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

const client = new MongoClient(process.env.MONGODB_CLIENT_ID);
export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}
await connectToMongoDB();

const db = client.db("frame-hub");
const studioCollection = db.collection("studio");
const bookingCollection = db.collection("booking-data");


const JWKS = createRemoteJWKSet(new URL(`${clientUrl}/api/auth/jwks`));

const verifyApi = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .send({ msg: "Unauthorized user: No token provided" });
  }

  const token = authHeader.split(" ")[1];

  if (!token || token === "undefined" || token === "null") {
    return res.status(401).send({ msg: "Unauthorized user: Invalid token" });
  }

  try {
    const { payload } = await jwtVerify(token, JWKS);
    req.user = payload;
    next();
  } catch (error) {
    console.error("JWT Verify Error:", error.message);
    return res
      .status(401)
      .send({ msg: "Unauthorized user: Token verification failed" });
  }
};

app.get("/", (req, res) => {
  res.send({ message: "It is working!!" });
});

app.get("/studio", async (req, res) => {
  try {
    const studioData = await studioCollection.find({}).toArray();
    res.send(studioData);
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch studios", error });
  }
});

app.get("/studio/:id", async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid studio ID format" });
    }

    const query = { _id: new ObjectId(id) };
    const result = await studioCollection.findOne(query);

    if (!result) {
      return res.status(404).send({ message: "Studio not found" });
    }

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch studio details", error });
  }
});

app.get("/studios/:email", verifyApi, async (req, res) => {
  try {
    const email = req.params.email;
    const query = { email: email };
    const result = await studioCollection.find(query).toArray();

    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to fetch studios", error: error.message });
  }
});

app.post("/studio", verifyApi, async (req, res) => {
  try {
    const studioData = req.body;
    const result = await studioCollection.insertOne(studioData);
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to create studio", error: error.message });
  }
});

app.post("/studio-booking", verifyApi, async (req, res) => {
  try {
    const bookingData = req.body;
    const result = await bookingCollection.insertOne(bookingData);
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to create booking", error: error.message });
  }
});

app.get("/studio-booking", verifyApi, async (req, res) => {
  try {
    const bookingData = await bookingCollection.find({}).toArray();
    res.send(bookingData);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to fetch bookings", error: error.message });
  }
});

app.get("/studio-booking/:email", verifyApi, async (req, res) => {
  try {
    const email = req.params.email;
    const query = { userEmail: email };
    const result = await bookingCollection.find(query).toArray();
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to fetch user bookings", error: error.message });
  }
});

app.patch("/studio/:id", verifyApi, async (req, res) => {
  try {
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid studio ID" });
    }

    const updatedData = req.body;
    delete updatedData._id;

    const filter = { _id: new ObjectId(id) };
    const updateDoc = {
      $set: updatedData,
    };

    const result = await studioCollection.updateOne(filter, updateDoc);
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to update studio", error: error.message });
  }
});

app.delete("/studio-booking/:id", verifyApi, async (req, res) => {
  try {
    const id = req.params.id;
    const email = req.query.email;

    if (!email) {
      return res.status(400).send({ message: "User email is required" });
    }

    const idCondition = ObjectId.isValid(id)
      ? { $or: [{ _id: new ObjectId(id) }, { _id: id }] }
      : { _id: id };

    const query = {
      ...idCondition,
      userEmail: email,
    };

    const result = await bookingCollection.deleteOne(query);
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to delete booking", error: error.message });
  }
});

app.delete("/studio/:id", verifyApi, async (req, res) => {
  try {
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid studio ID" });
    }

    const query = { _id: new ObjectId(id) };
    const result = await studioCollection.deleteOne(query);
    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to delete studio", error: error.message });
  }
});

// ------------------------------Featured Studio--------------------------------
app.get("/featured-studios", async (req, res) => {
  try {
    const result = await studioCollection.find().limit(5).toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({
      message: "Failed to fetch featured studios",
      error: error.message,
    });
  }
});

if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`Server is running on ${port}`);
  });
}

export default app;