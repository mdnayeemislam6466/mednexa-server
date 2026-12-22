const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    role: { type: String, enum: ['admin', 'operator', 'user'], default: 'user' },
    image: { type: String, default: '' },
    phone: String,
    bio: String,
    authProvider: { type: String, default: 'credentials' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    // doctor / operator fields
    specialty: String,
    experience: Number,
    fee: Number,
    location: String,
    clinic: String,
    licenseNo: String,
    licenseDoc: String,
    verification: { type: String, enum: ['pending', 'approved', 'rejected'] },
    verified: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    saved: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

userSchema.index({ role: 1, verification: 1, status: 1, specialty: 1, fee: 1, location: 1 });

module.exports = model('User', userSchema);
