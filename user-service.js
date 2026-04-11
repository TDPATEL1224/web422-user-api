const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const mongoDBConnectionString = process.env.MONGO_URL;

const userSchema = new mongoose.Schema({
  userName: {
    type: String,
    unique: true,
  },
  password: String,
  favourites: [String],
});

let User;
let connectionPromise = null;

module.exports.connect = function () {
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = new Promise(function (resolve, reject) {
    const db = mongoose.createConnection(mongoDBConnectionString);

    db.on("error", (err) => {
      reject(err);
    });

    db.once("open", () => {
      User = db.model("users", userSchema);
      resolve();
    });
  });

  return connectionPromise;
};

module.exports.registerUser = async function (userData) {
  await module.exports.connect();

  if (userData.password != userData.password2) {
    throw "Passwords do not match";
  }

  const hash = await bcrypt.hash(userData.password, 10);
  userData.password = hash;

  const newUser = new User(userData);

  try {
    await newUser.save();
    return "User " + userData.userName + " successfully registered";
  } catch (err) {
    if (err.code == 11000) {
      throw "User Name already taken";
    } else {
      throw "There was an error creating the user: " + err;
    }
  }
};

module.exports.checkUser = async function (userData) {
  await module.exports.connect();

  try {
    const user = await User.findOne({ userName: userData.userName }).exec();

    if (!user) {
      throw "Unable to find user " + userData.userName;
    }

    const res = await bcrypt.compare(userData.password, user.password);

    if (res === true) {
      return user;
    } else {
      throw "Incorrect password for user " + userData.userName;
    }
  } catch (err) {
    throw err.message || err;
  }
};

module.exports.getFavourites = async function (id) {
  await module.exports.connect();

  try {
    const user = await User.findById(id).exec();
    return user.favourites;
  } catch (err) {
    throw `Unable to get favourites for user with id: ${id}`;
  }
};

module.exports.addFavourite = async function (id, favId) {
  await module.exports.connect();

  try {
    const user = await User.findById(id).exec();

    if (user.favourites.length < 50) {
      const updatedUser = await User.findByIdAndUpdate(
        id,
        { $addToSet: { favourites: favId } },
        { new: true }
      ).exec();

      return updatedUser.favourites;
    } else {
      throw `Unable to update favourites for user with id: ${id}`;
    }
  } catch (err) {
    throw err.message || err;
  }
};

module.exports.removeFavourite = async function (id, favId) {
  await module.exports.connect();

  try {
    const user = await User.findByIdAndUpdate(
      id,
      { $pull: { favourites: favId } },
      { new: true }
    ).exec();

    return user.favourites;
  } catch (err) {
    throw `Unable to update favourites for user with id: ${id}`;
  }
};