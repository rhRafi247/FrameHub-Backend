import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import cookieParser from "cookie-parser";
import { createRemoteJWKSet, jwtVerify } from "jose";
// const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
// const JWKS = createRemoteJWKSet(new URL(`${clientUrl}/api/auth/jwks`));

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: [process.env.CLIENT_URL],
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
const mongodbConnect = await connectToMongoDB();
const db = client.db("frame-hub");
const studioCollection = db.collection("studio");
const bookingCollection = db.collection("booking-data");

const verifyApi = async (req, res, next) => {
  console.log("verifyApi hit! Header:", req.headers.authorization);
  const authHeader = req.headers.authorization;

  // ১. হেডার আছে কি না এবং Bearer দিয়ে শুরু হয়েছে কি না চেক
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .send({ msg: "Unauthorized user: No token provided" });
  }

  // ২. Bearer বাদ দিয়ে মূল টোকেনটি বের করা
  const token = authHeader.split(" ")[1];

  // ৩. টোকেন খালি বা "undefined" স্ট্রিং কি না চেক
  if (!token || token === "undefined" || token === "null") {
    return res.status(401).send({ msg: "Unauthorized user: Invalid token" });
  }

  const JWKS = createRemoteJWKSet(
    new URL(`${process.env.CLIENT_URL}/api/auth/jwks`),
  );

  try {
    const { payload } = await jwtVerify(token, JWKS);
    next();
  } catch (error) {
    return res.status(500).send({ msg: "Internal Server Problem" });
  }
};

// const verifyApi = async (req, res, next) => {
//   const authHeader = req.headers.authorization;

//   if (!authHeader || !authHeader.startsWith("Bearer ")) {
//     return res.status(401).send({ msg: "Unauthorized: No token provided" });
//   }

//   const token = authHeader.split(" ")[1];
//   if (!token || token === "undefined" || token === "null") {
//     return res.status(401).send({ msg: "Unauthorized: Invalid token" });
//   }

//   try {
//     const { payload } = await jwtVerify(token, JWKS);
//     req.user = payload;
//     next();
//   } catch (error) {
//     console.error("JWT Verify Error:", error.message);
//     return res.status(401).send({ msg: "Unauthorized: Token verification failed" });
//   }
// };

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

    // findOne এর বদলে find().toArray() ব্যবহার করা হয়েছে
    const result = await studioCollection.find(query).toArray();

    res.send(result);
  } catch (error) {
    res
      .status(500)
      .send({ message: "Failed to fetch studios", error: error.message });
  }
});

app.post("/studio", verifyApi, async (req, res) => {
  const studioData = req.body;
  const result = await studioCollection.insertOne(studioData);
  res.send(result);
});

app.post("/studio-booking", verifyApi, async (req, res) => {
  const bookingData = req.body;
  const result = await bookingCollection.insertOne(bookingData);
  res.send(result);
});

app.get("/studio-booking", verifyApi, async (req, res) => {
  const bookingData = await bookingCollection.find({}).toArray();
  res.send(bookingData);
});

app.get("/studio-booking/:email", verifyApi, async (req, res) => {
  const email = req.params.email;
  const query = { userEmail: email };
  const result = await bookingCollection.find(query).toArray();
  res.send(result);
});

app.patch("/studio/:id", verifyApi, async (req, res) => {
  try {
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid studio ID" });
    }

    const updatedData = req.body;
    // _id ফিল্ড যেন আপডেট না হয় সেজন্য বাদ দেওয়া হলো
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
    const email = req.query.email; // ফ্রন্টএন্ড থেকে পাঠানো ইউজারের ইমেইল

    if (!email) {
      return res.status(400).send({ message: "User email is required" });
    }

    // আইডি (ObjectId বা String) এবং লগইন করা ইউজারের ইমেইল দুটোই ম্যাচ করবে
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

app.delete("/studio/:id", async (req, res) => {
  const id = req.params.id;
  const query = { _id: new ObjectId(id) };
  const result = await studioCollection.deleteOne(query);
  res.send(result);
});

// ------------------------------Future Studio--------------------------------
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

app.listen(port, () => {
  console.log(`Server is running on ${port}`);
});

export default app