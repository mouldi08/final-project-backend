
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Ensure the environment variable exists
    if (!process.env.MONGODB_URI) {
      throw new Error(
        'MONGODB_URI is not defined. Please add it to your .env file.'
      );
    }

    // Connect to MongoDB Atlas
    const conn = await mongoose.connect(process.env.MONGODB_URI);

    // ----------------------------------------------------
    // SUCCESS LOGS — EXACTLY WHAT YOUR 'www' WILL DISPLAY
    // ----------------------------------------------------
    console.log('✅ Successfully connected to MongoDB');
    console.log(`   Host: ${conn.connection.host}`);
    console.log(`   Database: ${conn.connection.name}`);
    // ----------------------------------------------------

    // Handle runtime database errors
    mongoose.connection.on('error', (err) => {
      console.error(`❌ MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected');
    });

    return conn;

  } catch (error) {
    console.error('❌ ERROR: Failed to connect to MongoDB');
    console.error(`   ${error.message}`);
    console.error('');
    console.error('💡 Troubleshooting:');
    console.error('   1. Verify .env contains a valid MONGODB_URI');
    console.error('   2. Ensure your IP is allowed in Atlas Network Access');
    console.error('   3. Check your database username/password');
    console.error('   4. Confirm internet connection');
    process.exit(1);
  }
};

module.exports = connectDB;
