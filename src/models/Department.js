const { Schema, model } = require('mongoose');

module.exports = model(
  'Department',
  new Schema(
    {
      name: { type: String, required: true, unique: true, trim: true },
      slug: { type: String, required: true, unique: true },
      description: String,
      icon: { type: String, default: 'stethoscope' },
    },
    { timestamps: true }
  )
);
