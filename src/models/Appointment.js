const { Schema, model } = require('mongoose');

const appointmentSchema = new Schema(
  {
    patient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    slot: { type: Schema.Types.ObjectId, ref: 'Slot', required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    mode: { type: String, enum: ['In-Person', 'Online'], required: true },
    fee: { type: Number, required: true, min: 0, validate: Number.isFinite },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'In-Progress', 'Completed', 'Cancelled'],
      default: 'Pending',
    },
    paymentStatus: { type: String, enum: ['Paid', 'Unpaid'], default: 'Unpaid' },
    transactionId: String,
    symptoms: { type: String, default: '' },
    attended: { type: Boolean, default: false },
    holdsSlot: { type: Boolean, default: false },
    consultationNotes: String,
    prescription: {
      medicines: [{ name: String, dosage: String, duration: String }],
      advice: String,
      issuedAt: Date,
    },
    rating: { type: Number, min: 1, max: 5 },
    review: String,
  },
  { timestamps: true }
);

// Database-level guard against double booking: only one appointment may hold a doctor/date/time.
appointmentSchema.index(
  { doctor: 1, date: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { holdsSlot: true } }
);

module.exports = model('Appointment', appointmentSchema);
