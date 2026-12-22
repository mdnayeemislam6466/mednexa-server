const router = require('express').Router();
const User = require('../models/User');
const Department = require('../models/Department');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/http');

const KEYWORDS = {
  Cardiology: ['chest', 'heart', 'palpitation', 'blood pressure', 'breath'],
  Neurology: ['headache', 'migraine', 'dizz', 'numb', 'seizure', 'memory', 'tingling'],
  Pediatrics: ['child', 'baby', 'infant', 'toddler', 'my son', 'my daughter'],
  Dermatology: ['skin', 'rash', 'acne', 'itch', 'eczema', 'hair'],
  Orthopedics: ['bone', 'joint', 'knee', 'back pain', 'fracture', 'shoulder', 'sprain'],
  'General Medicine': ['fever', 'cold', 'cough', 'fatigue', 'stomach', 'nausea', 'sore throat'],
};
const DISCLAIMER =
  'This is general guidance only and does not replace professional medical advice. If symptoms are severe or sudden, call your local emergency number.';
const EMERGENCY = /(chest pain|can'?t breathe|cannot breathe|unconscious|stroke|severe bleeding|suicid)/i;

function fallback(text) {
  const t = text.toLowerCase();
  let best = 'General Medicine';
  let score = 0;
  for (const [dept, words] of Object.entries(KEYWORDS)) {
    const s = words.filter((w) => t.includes(w)).length;
    if (s > score) {
      best = dept;
      score = s;
    }
  }
  return {
    department: best,
    reply: `Thanks for sharing that. Based on your symptoms, consulting a ${best} specialist is recommended. Note when the symptoms started, how severe they are, and any medicines you take, and share these with the doctor.`,
  };
}

router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const messages = (req.body.messages || [])
      .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    if (!messages.length || messages[messages.length - 1].role !== 'user') throw new HttpError(400, 'Please describe your symptoms.');

    const lastUser = messages[messages.length - 1].content;
    const departments = (await Department.find().select('name').lean()).map((d) => d.name);
    let reply;
    let department;

    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const Anthropic = require('@anthropic-ai/sdk');
        const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
        const out = await client.messages.create({
          model: process.env.AI_MODEL || 'claude-sonnet-4-5',
          max_tokens: 500,
          system:
            `You are the MEDNEXA AI Health Assistant. Help patients describe symptoms and choose the right medical department. ` +
            `Be calm, concise (under 120 words) and never diagnose or prescribe. If a message suggests an emergency, tell them to contact emergency services immediately. ` +
            `Ask at most one clarifying question. When you can, recommend exactly one department from: ${departments.join(', ')}, ` +
            `phrased like "Based on your symptoms, consulting a Cardiologist is recommended." ` +
            `End your reply with a final line in the exact form DEPARTMENT: <name from the list> (or DEPARTMENT: NONE if you still need more information).`,
          messages,
        });
        const text = out.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
        const m = text.match(/DEPARTMENT:\s*(.+)\s*$/im);
        reply = text.replace(/DEPARTMENT:\s*.+\s*$/im, '').trim();
        const found = m && departments.find((d) => d.toLowerCase() === m[1].trim().toLowerCase());
        department = found || undefined;
      } catch (e) {
        console.error('AI error:', e.message);
      }
    }
    if (!reply) ({ reply, department } = fallback(lastUser));

    const emergency = EMERGENCY.test(lastUser);
    const doctors = department
      ? await User.find({ role: 'operator', verification: 'approved', status: 'active', specialty: department })
          .sort({ rating: -1 })
          .limit(3)
          .select('name image specialty fee rating ratingCount location')
          .lean()
      : [];

    res.json({ reply, department: department || null, doctors, emergency, disclaimer: DISCLAIMER });
  })
);

module.exports = router;
