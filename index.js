import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import cookieParser from "cookie-parser";

const app = express();
const port = process.env.PORT || 5000;





app.listen(port, () => {
  console.log(`Server is running on ${port}`);
});
