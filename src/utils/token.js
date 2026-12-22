const jwt = require('jsonwebtoken');

exports.signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

exports.publicUser = (u) => {
  const o = u.toObject ? u.toObject() : { ...u };
  delete o.password;
  delete o.__v;
  return o;
};
