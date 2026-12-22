class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const slotStart = (date, time) => new Date(`${date}T${time}:00${process.env.CLINIC_TZ_OFFSET || '+06:00'}`);
const isPast = (date, time) => slotStart(date, time).getTime() < Date.now();
const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
module.exports = { HttpError, slotStart, isPast, toMin };
