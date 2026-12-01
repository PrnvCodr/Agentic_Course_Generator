const mongoose = require('mongoose');

mongoose.set('bufferCommands', false);

module.exports = async function connectDB() {
  if (!process.env.MONGO_URI) return;
  await mongoose.connect(process.env.MONGO_URI, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 8000,
  });
};
