require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');

const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
const avatar = (n) => `https://randomuser.me/api/portraits/${n % 2 ? 'women' : 'men'}/${(n * 7) % 90}.jpg`;

const departments = [
  ['Cardiology', 'heart', 'Heart rhythm, blood pressure and cardiac care.'],
  ['Neurology', 'brain', 'Headaches, nerve and brain conditions.'],
  ['Pediatrics', 'baby', 'Healthcare for infants, children and teens.'],
  ['Dermatology', 'sparkles', 'Skin, hair and nail conditions.'],
  ['Orthopedics', 'bone', 'Bones, joints, spine and sports injuries.'],
  ['General Medicine', 'stethoscope', 'First-line care for everyday illnesses.'],
  ['Psychiatry', 'smile', 'Mental health, stress and sleep support.'],
  ['Dentistry', 'tooth', 'Dental checkups, pain and oral surgery.'],
];

const doctors = [
  ['Dr. Ananya Sharma', 'Cardiology', 12, 1500, 'Dhaka', 'Square Hospital Heart Center', 'Interventional cardiologist focused on preventive heart care and hypertension.'],
  ['Dr. Rafiq Ahmed', 'Cardiology', 18, 2000, 'Chattogram', 'Parkview Cardiac Unit', 'Senior cardiologist with experience in arrhythmia and heart failure management.'],
  ['Dr. Meera Reddy', 'Orthopedics', 15, 1800, 'Dhaka', 'Labaid Orthopedic Clinic', 'Orthopedic surgeon specialising in knee replacement and sports injuries.'],
  ['Dr. Vikram Singh', 'Dermatology', 10, 1200, 'Sylhet', 'SkinFirst Clinic', 'Dermatologist treating acne, eczema and chronic skin conditions.'],
  ['Dr. Nusrat Jahan', 'Pediatrics', 9, 1000, 'Dhaka', 'Little Steps Children Clinic', 'Pediatrician caring for newborns, vaccinations and childhood illness.'],
  ['Dr. Imran Hossain', 'Neurology', 14, 2200, 'Dhaka', 'NeuroCare Center', 'Neurologist treating migraines, epilepsy and movement disorders.'],
  ['Dr. Farzana Karim', 'General Medicine', 8, 700, 'Khulna', 'CityCare Medical', 'General physician for fever, diabetes and lifestyle conditions.'],
  ['Dr. Sohel Rana', 'Psychiatry', 11, 1600, 'Dhaka', 'MindWell Clinic', 'Psychiatrist supporting anxiety, depression and sleep concerns.'],
  ['Dr. Tahmina Akter', 'Dentistry', 7, 900, 'Rajshahi', 'BrightSmile Dental', 'Dental surgeon for root canals, braces and routine care.'],
  ['Dr. Arif Chowdhury', 'Orthopedics', 20, 2500, 'Chattogram', 'Spine & Joint Institute', 'Spine surgeon with two decades of experience in back pain care.'],
];

const reviews = [
  'Explained everything clearly and the online visit started right on time.',
  'Very patient and thorough. I felt heard and the prescription was easy to follow.',
  'Booking took two minutes and the consultation was exactly what I needed.',
  'Professional, kind and the follow-up advice really helped my recovery.',
];

(async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Department.deleteMany({}), Slot.deleteMany({}), Appointment.deleteMany({}), Payment.deleteMany({})]);
  await Department.insertMany(departments.map(([name, icon, description]) => ({ name, icon, description, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })));

  const hash = (p) => bcrypt.hashSync(p, 10);
  await User.create({ name: 'MEDNEXA Admin', email: 'admin@mednexa.com', password: hash('MednexaAdmin@2026'), role: 'admin', image: avatar(1) });
  const patients = await User.create([
    { name: 'Rahim Uddin', email: 'patient@mednexa.com', password: hash('MednexaPatient@2026'), role: 'user', image: avatar(2), phone: '01711000001' },
    { name: 'Sadia Islam', email: 'sadia@mednexa.com', password: hash('MednexaPatient@2026'), role: 'user', image: avatar(3), phone: '01711000002' },
    { name: 'Tanvir Alam', email: 'tanvir@mednexa.com', password: hash('MednexaPatient@2026'), role: 'user', image: avatar(4), phone: '01711000003' },
  ]);
  const docs = await User.create(
    doctors.map(([name, specialty, experience, fee, location, clinic, bio], i) => ({
      name, specialty, experience, fee, location, clinic, bio,
      email: i === 0 ? 'doctor@mednexa.com' : `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@mednexa.com`,
      password: hash('MednexaDoctor@2026'), role: 'operator', image: avatar(i + 5),
      licenseNo: `BMDC-A-${10240 + i * 37}`, verification: 'approved', verified: true,
    }))
  );
  // one pending doctor for the admin verification queue
  await User.create({
    name: 'Dr. Kamal Hasan', email: 'kamal.pending@mednexa.com', password: hash('MednexaDoctor@2026'), role: 'operator',
    specialty: 'Neurology', experience: 6, fee: 1400, location: 'Dhaka', clinic: 'Brainwave Clinic', licenseNo: 'BMDC-A-55871',
    licenseDoc: 'https://example.com/license-kamal-hasan.pdf', bio: 'Neurologist applying to join MEDNEXA.', verification: 'pending', image: avatar(30),
  });

  // future slots (3 per day for 7 days)
  const times = [['09:00', '09:30'], ['10:30', '11:00'], ['14:30', '15:00'], ['17:00', '17:30']];
  const slots = [];
  docs.forEach((d, i) => {
    for (let day = 1; day <= 7; day++) {
      times.forEach(([s, e], t) => {
        if ((day + t + i) % 3 === 0) return;
        slots.push({ doctor: d._id, doctorName: d.name, clinic: d.clinic, date: iso(day), startTime: s, endTime: e, fee: d.fee, mode: (t + i) % 2 ? 'In-Person' : 'Online' });
      });
    }
  });
  await Slot.insertMany(slots);

  // completed history for analytics, ratings and testimonials
  let n = 0;
  for (const d of docs) {
    for (let k = 0; k < 6; k++) {
      const patient = patients[(n + k) % patients.length];
      const date = iso(-(k * 11 + 3 + (n % 5)));
      const startTime = times[k % 4][0];
      const rating = 4 + ((n + k) % 2 ? 1 : 0) - (k === 5 && n % 3 === 0 ? 1 : 0);
      const slot = await Slot.create({ doctor: d._id, doctorName: d.name, clinic: d.clinic, date, startTime, endTime: times[k % 4][1], fee: d.fee, mode: 'Online', isBooked: true });
      const appt = await Appointment.create({
        patient: patient._id, doctor: d._id, slot: slot._id, date, startTime, endTime: slot.endTime, mode: 'Online', fee: d.fee,
        status: 'Completed', paymentStatus: 'Paid', holdsSlot: true, attended: true, symptoms: 'Routine consultation and follow-up.',
        consultationNotes: 'Patient is responding well. Continue the plan and review in four weeks.',
        prescription: { medicines: [{ name: 'Paracetamol 500mg', dosage: '1 tablet twice daily', duration: '5 days' }], advice: 'Stay hydrated and rest.', issuedAt: new Date(date) },
        rating, review: reviews[(n + k) % reviews.length],
      });
      const paidAt = new Date(`${date}T10:00:00Z`);
      await Payment.create({ appointment: appt._id, patient: patient._id, doctor: d._id, amount: d.fee, transactionId: `CSSEED${n}${k}`, bookingRef: `BK-${String(appt._id).slice(-6).toUpperCase()}`, status: 'Paid', paidAt });
    }
    n++;
  }
  for (const d of docs) {
    const rated = await Appointment.find({ doctor: d._id, rating: { $exists: true } }).lean();
    d.rating = Math.round((rated.reduce((a, r) => a + r.rating, 0) / rated.length) * 10) / 10;
    d.ratingCount = rated.length;
    await d.save();
  }

  console.log('Seed complete.\n  Admin:    admin@mednexa.com / MednexaAdmin@2026\n  Doctor:   doctor@mednexa.com / MednexaDoctor@2026\n  Patient:  patient@mednexa.com / MednexaPatient@2026');
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
