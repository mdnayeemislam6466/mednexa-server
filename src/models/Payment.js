const { Schema, model } = require('mongoose');

module.exports = model(
  'Payment',
  new Schema(
    {
      appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true },
      patient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      amount: { type: Number, required: true, min: 0, validate: Number.isFinite },
      currency: { type: String, default: 'BDT' },
      transactionId: { type: String, required: true, unique: true },
      bookingRef: String,
      status: { type: String, enum: ['Paid', 'Unpaid', 'Failed', 'Cancelled'], default: 'Unpaid' },
      gateway: { type: String, default: 'SSLCommerz' },
      valId: String,
      note: String,
      paidAt: Date,
    },
    { timestamps: true }
  )
);
