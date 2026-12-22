const { Schema, model } = require('mongoose');

const slotSchema = new Schema(
  {
    doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctorName: { type: String, required: true },
    clinic: String,
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:MM
    endTime: { type: String, required: true },
    fee: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ['In-Person', 'Online'], default: 'Online' },
    isBooked: { type: Boolean, default: false },
  },
  { timestamps: true }
);
slotSchema.index({ doctor: 1, date: 1, startTime: 1 }, { unique: true });

module.exports = model('Slot', slotSchema);
