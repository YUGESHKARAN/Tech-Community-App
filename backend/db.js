
const mongoose = require("mongoose");
const { MongoClient } = require("mongodb");
const dns = require("dns");
const dotenv   = require("dotenv");
dotenv.config();

const isPreview = process.env.VERCEL_ENV === "preview";

function getMongoUrl() {
  const uri = process.env.MONGODB_URL;
  if (!uri) {
    throw new Error("MONGODB_URL environment variable is not set");
  }
  if (isPreview) {
    let options;
    try {
      options = new MongoClient(uri).options;
    } catch {
      throw new Error("MONGODB_URL is not a valid MongoDB connection string");
    }
    const hosts = options.srvHost ? [options.srvHost] : options.hosts.map(host => host.host);
    if (hosts.some(host => host.toLowerCase().replace(/\.$/, "") === "blog.adtwl.mongodb.net")) {
      throw new Error("MONGODB_URL must not point to the production database host in preview");
    }
  }
  return uri;
}

if (isPreview) getMongoUrl();
console.log("Database configuration: MONGODB_URL");

if (process.env.NODE_ENV === "development") {
  // dns.setServers(["8.8.8.8", "8.8.4.4"]);
  const dnsServers = (process.env.DNS_SERVERS || "8.8.8.8,8.8.4.4")
  .split(",")
  .map((server) => server.trim())
  .filter(Boolean);

if (dnsServers.length > 0) {
  dns.setServers(dnsServers);
}

}

const connectToDatabase = async (retries = 3) => {
  const uri = getMongoUrl();

  if (mongoose.connection.readyState === 1) return;

  if (mongoose.connection.readyState === 2) {
    await new Promise((resolve, reject) => {
      mongoose.connection.once('connected', resolve);
      mongoose.connection.once('error',     reject);
    });
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`DB connect attempt ${attempt}/${retries}`);
      await mongoose.connect(uri, {
        maxPoolSize:              10,
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS:          60000,
        family:                  4,
        retryWrites:             true,
      });
      console.log("MongoDB connected");
      return;
    } catch (err) {
      console.error(`Attempt ${attempt} failed:`, err.message);
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)));
    }
  }
};

mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));
mongoose.connection.on("reconnected",  () => console.log("MongoDB reconnected"));
mongoose.connection.on("error", (err)  => console.error("MongoDB error:", err.message));

module.exports = connectToDatabase;