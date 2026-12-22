const { Schema, model } = require('mongoose');

const paymentSchema = new Schema(
  {
    appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true },
    patient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'BDT' },
    transactionId: { type: String, required: true, unique: true },
    bookingRef: String,
    status: { type: String, enum: ['Paid', 'Unpaid', 'Failed', 'Cancelled'], default: 'Unpaid' },
    gateway: { type: String, default: 'Stripe' },
    gatewaySessionId: { type: String, index: true },
    valId: String,
    note: String,
    paidAt: Date,
  },
  { timestamps: true }
);

paymentSchema.index(
  { appointment: 1 },
  {
    unique: true,
    partialFilterExpression: { gateway: 'Stripe', status: 'Unpaid' },
    name: 'one_unpaid_stripe_payment_per_appointment',
  }
);

module.exports = model('Payment', paymentSchema);
