const { Schema, model } = require('mongoose');

module.exports = model(
  'Ticket',
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true },
      subject: { type: String, required: true },
      message: { type: String, required: true },
      user: { type: Schema.Types.ObjectId, ref: 'User' },
      status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
    },
    { timestamps: true }
  )
);
