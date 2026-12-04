import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import cookieParser from "cookie-parser";

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: ["http://localhost:3000"],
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





app.listen(port, () => {
  console.log(`Server is running on ${port}`);
});
