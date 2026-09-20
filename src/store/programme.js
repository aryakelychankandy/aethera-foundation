import { uid } from '../lib/id.js';
import { ordinal } from '../lib/format.js';
import { BIRTHDAY_PROGRAMME } from '../config/app.js';

/** Every birthday of a beneficiary on/after `fromIso`, up to the programme's end age. */
export function birthdayDates(dobIso, fromIso, untilAge = BIRTHDAY_PROGRAMME.untilAge) {
  const dob = new Date(dobIso);
  const from = new Date(fromIso);
  const out = [];
  for (let age = 1; age <= untilAge; age++) {
    const d = new Date(dob);
    d.setFullYear(dob.getFullYear() + age);
    d.setHours(12, 0, 0, 0);
    if (d >= from) out.push({ age, date: d.toISOString() });
  }
  return out;
}

export function birthdayMilestone(beneficiaryId, age, date, id) {
  return {
    id: id || uid('ms'),
    beneficiaryId,
    type: 'birthday',
    title: `${ordinal(age)} birthday`,
    date,
    status: 'scheduled',
    completedAt: null,
    programme: true,
    age,
    description: `The foundation's birthday promise: ${BIRTHDAY_PROGRAMME.kit.join(', ').toLowerCase()}, delivered in time for the day.`,
    foundation: { kit: true, invited: false, honoured: false, attended: false },
    media: [],
    notes: '',
    deliveryId: null,
    ledger: null,
  };
}
