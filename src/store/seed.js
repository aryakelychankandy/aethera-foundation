/**
 * Demo data. Everything here is fictional. Amounts are internally consistent:
 * approved utilization never exceeds collected funds for a person or cause.
 * Replace via the admin console, or wire src/store to a real backend.
 */
import { sha256 } from '../lib/sha256.js';
import { pad } from '../lib/id.js';
import { recordOnLedger, anchorOnChain, donorRef } from '../services/ledger.js';
import { birthdayDates, birthdayMilestone } from './programme.js';
import { BIRTHDAY_PROGRAMME } from '../config/app.js';
import { CAUSE_IMAGES } from '../config/causeImages.js';

export const STATE_VERSION = 3;

export const hashPassword = (email, pw) => sha256('aethera:' + String(email).toLowerCase() + ':' + pw);

const FLOW = ['scheduled', 'packed', 'dispatched', 'out_for_delivery', 'delivered'];
const EVENT_NOTE = {
  scheduled: 'Kit planned and funds reserved.',
  packed: 'Items packed and checked by the foundation team.',
  dispatched: 'Handed to the delivery partner.',
  out_for_delivery: 'On the way to the family.',
  delivered: 'Delivered and acknowledged by the family.',
};

export function seedState() {
  const NOW = Date.now();
  const DAY = 86400000;
  const HOUR = 3600000;
  const at = (n, h = 12, m = 0) => { const d = new Date(NOW + n * DAY); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const ago = (hours) => new Date(NOW - hours * HOUR).toISOString();
  const anchored = (type, rec, when) => anchorOnChain(recordOnLedger(type, rec, when), when);
  const dobFor = (age, daysToNext) => {
    const nb = new Date(NOW + daysToNext * DAY); nb.setHours(12, 0, 0, 0);
    const d = new Date(nb); d.setFullYear(nb.getFullYear() - (age + 1));
    return d.toISOString();
  };
  let seedRand = 42;
  const rnd = () => { seedRand = (seedRand * 1664525 + 1013904223) % 4294967296; return seedRand / 4294967296; };
  const digits = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join('');

  /* ---------- Users ---------- */
  const pw = (email) => hashPassword(email, 'demo1234');
  const mkUser = (id, name, email, role, city, phone, extra = {}) => ({
    id, name, email, password: pw(email), role, phone, city, state: 'Tamil Nadu', country: 'India',
    address: '', pincode: '', pan: '', displayName: name, anonymousDefault: false, createdAt: at(-420), ...extra,
  });
  const users = [
    mkUser('u_maker', 'Rhea Menon', 'maker@aethera.org', 'maker', 'Chennai', '9840011001'),
    mkUser('u_checker', 'Karthik Iyer', 'checker@aethera.org', 'checker', 'Chennai', '9840011002'),
    mkUser('u_priya', 'Priya Raman', 'priya@example.com', 'donor', 'Chennai', '9841122334', { displayName: 'Priya Raman', address: '14, Lake View Road, Mylapore', pincode: '600004', createdAt: at(-410) }),
    mkUser('u_arjun', 'Arjun Nair', 'arjun@example.com', 'donor', 'Kochi', '9847766554', { createdAt: at(-330) }),
    mkUser('u_fatima', 'Fatima Sheikh', 'fatima@example.com', 'donor', 'Bengaluru', '9880012345', { createdAt: at(-260), anonymousDefault: true }),
    mkUser('u_suresh', 'Suresh Babu', 'suresh@example.com', 'donor', 'Coimbatore', '9842200110', { createdAt: at(-240) }),
    mkUser('u_lakshmi', 'Lakshmi Narayanan', 'lakshmi@example.com', 'donor', 'Madurai', '9865544332', { createdAt: at(-200) }),
    mkUser('u_daniel', 'Daniel Joseph', 'daniel@example.com', 'donor', 'Chennai', '9840098765', { createdAt: at(-190) }),
    mkUser('u_anita', 'Anita Deshmukh', 'anita@example.com', 'donor', 'Pune', '9822233445', { createdAt: at(-170) }),
    mkUser('u_vikram', 'Vikram Rao', 'vikram@example.com', 'donor', 'Hyderabad', '9848899001', { displayName: 'The Rao Family', createdAt: at(-160) }),
  ];
  const donorKey = { pr: 'u_priya', ar: 'u_arjun', fa: 'u_fatima', su: 'u_suresh', la: 'u_lakshmi', da: 'u_daniel', an: 'u_anita', vi: 'u_vikram' };

  const donorTitles = [
    { id: 't1', name: 'Wayfinder', min: 1, blurb: 'You lit the first step of a journey.' },
    { id: 't2', name: 'Companion', min: 5000, blurb: 'You walk beside the children you support.' },
    { id: 't3', name: 'Guardian', min: 25000, blurb: 'You keep a promise alive, year after year.' },
    { id: 't4', name: 'Luminary', min: 100000, blurb: 'Your giving lights whole classrooms and villages.' },
    { id: 't5', name: 'Beacon', min: 500000, blurb: 'Others find their way by your example.' },
  ];

  /* ---------- Beneficiaries ---------- */
  const mkBen = (o) => ({ photo: null, status: 'published', consent: true, programme: true, createdAt: at(o.joined), ...o });
  const beneficiaries = [
    mkBen({
      id: 'b_aarav', name: 'Aarav K.', city: 'Chennai', state: 'Tamil Nadu', focus: 'Education', joined: -400, dob: dobFor(9, 6),
      tagline: 'Folds paper rockets, and wants to build real ones.',
      story: "Aarav lives with his mother and grandmother in a one-room home in north Chennai. His mother works shifts at a garment unit, and the family's income covers rent and food, and little else.\n\nAarav is in Grade 4 and reads everything he can find, mostly books borrowed from a neighbour. The foundation covers his school fees, books and a daily nutrition supplement, and marks every birthday until he turns eighteen. Your support keeps his school year unbroken and his shelf growing.",
      needs: ['School fees', 'Books and stationery', 'Nutrition'], targetAmount: 120000, guardian: 'K. Lakshmi (mother)',
    }),
    mkBen({
      id: 'b_meera', name: 'Meera S.', city: 'Madurai', state: 'Tamil Nadu', focus: 'Education', joined: -170, dob: dobFor(12, 245),
      tagline: 'Wants to become a forensic scientist, like the people who helped her family.',
      story: "Meera's father, a police constable, died in the line of duty three years ago. Her mother now supports the family as a cook in a school canteen.\n\nMeera is first in her class in science and has been shortlisted for a state Olympiad. Partners from the uniformed services arranged her last birthday and were invited to her school's annual day, where she was honoured for her science project. Support here covers tuition, fees and the Olympiad preparation.",
      needs: ['Tuition', 'School fees', 'Science kit'], targetAmount: 150000, guardian: 'S. Kalaivani (mother)',
    }),
    mkBen({
      id: 'b_ismail', name: 'Ismail A.', city: 'Tiruchirappalli', state: 'Tamil Nadu', focus: 'Health', joined: -220, dob: dobFor(7, 150),
      tagline: 'Back in his classroom after a long recovery.',
      story: "Ismail spent much of last year away from school recovering from surgery. He is back now, catching up on lessons and building his strength.\n\nHe needs regular follow-up check-ups, medicines and a nutrition plan for the next two years. Every rupee here goes to his care and to keeping him in class.",
      needs: ['Follow-up care', 'Medicines', 'Nutrition'], targetAmount: 90000, guardian: 'A. Rahman (father)',
    }),
    mkBen({
      id: 'b_divya', name: 'Divya P.', city: 'Salem', state: 'Tamil Nadu', focus: 'Education', joined: -335, dob: dobFor(16, 35),
      tagline: 'Class 10 topper with an engineering seat in sight.',
      story: "Divya scored 93% in her Class 10 board exams while helping her father, an auto-rickshaw driver, with the household accounts.\n\nShe now has two years of higher-secondary study ahead, then entrance exams. Support covers coaching, a laptop for study, and the costs of getting her to college. Her graduation from higher secondary will be one of the foundation's proudest milestones.",
      needs: ['Coaching fees', 'Laptop', 'College preparation'], targetAmount: 180000, guardian: 'P. Murugan (father)',
    }),
    mkBen({
      id: 'b_rohit', name: 'Rohit M.', city: 'Vellore', state: 'Tamil Nadu', focus: 'Sports', joined: -270, dob: dobFor(14, 105),
      tagline: 'A striker selected for the state under-15 trials.',
      story: "Rohit plays football barefoot on a dusty ground behind his school, and his coach says he has the best first touch in the district.\n\nHe was selected for the state under-15 trials. Support covers boots, kit, travel and the nutrition an athlete needs, so that talent is not lost for want of a pair of shoes.",
      needs: ['Football kit', 'Travel', 'Nutrition'], targetAmount: 100000, guardian: 'M. Selvi (mother)',
    }),
    mkBen({
      id: 'b_sana', name: 'Sana F.', city: 'Chennai', state: 'Tamil Nadu', focus: 'Early years', joined: -105, dob: dobFor(5, 265),
      tagline: 'Starting school with a bag almost as big as she is.',
      story: "Sana joined the foundation's programme at four and started school this year. Her uniform, admission fee and first set of books were covered by donors.\n\nShe needs steady support through her early years so that school feels like a place where she belongs, from the first day to the first prize.",
      needs: ['Admission and uniform', 'Books', 'Nutrition'], targetAmount: 80000, guardian: 'F. Nisha (mother)',
    }),
  ];
  const benById = Object.fromEntries(beneficiaries.map((b) => [b.id, b]));

  /* ---------- Causes ---------- */
  const mkCause = (o) => ({ image: CAUSE_IMAGES[o.id] || null, status: 'published', createdAt: at(-430), ...o });
  const causes = [
    mkCause({ id: 'c_classroom', title: 'Classroom kits for 1,000 children', category: 'Education', location: 'Tamil Nadu', targetAmount: 750000, impactUnit: { label: 'classroom kit', cost: 750 },
      summary: 'A bag, notebooks, geometry box and a reading book for every child who starts the year without them.',
      description: "Too many children begin the school year borrowing pencils. Each classroom kit holds a school bag, six notebooks, a geometry box, a water bottle and a graded reading book.\n\nKits are packed by volunteers and handed over in school, with a photo of every batch. You can see each batch's cost and delivery on the transparency page." }),
    mkCause({ id: 'c_nutrition', title: 'Nutrition mornings', category: 'Nutrition', location: 'Chennai and Madurai', targetAmount: 400000, impactUnit: { label: 'week of school breakfasts', cost: 300 },
      summary: 'A hot, balanced breakfast before the first bell, so that lessons begin on a full stomach.',
      description: "Teachers tell us the same thing: children who come to school hungry cannot hold a pencil steadily by ten o'clock. Nutrition mornings serve a hot breakfast of millets, eggs or lentils to children in partner schools.\n\nFunds go directly to ingredients and cooks' wages, itemised by week." }),
    mkCause({ id: 'c_water', title: 'Clean water points', category: 'Water and sanitation', location: 'Villages near Salem', targetAmount: 900000, impactUnit: { label: 'family with clean water for a year', cost: 1800 },
      summary: 'Hand-pumps and filtration units that end long walks for water and long weeks of illness.',
      description: "In several villages, families still walk over a kilometre for water that makes children sick. Each point we build is tested before and after installation.\n\nEvery installation is documented with photographs, a water-quality report and the community committee that maintains it." }),
    mkCause({ id: 'c_uniform', title: 'Uniforms and school shoes', category: 'Education', location: 'Tamil Nadu', targetAmount: 300000, impactUnit: { label: 'uniform set', cost: 900 },
      summary: 'Two uniforms and a pair of shoes so that no child stays home from embarrassment.',
      description: "A uniform is often the difference between attending school and staying away. Each set includes two uniforms, socks and a pair of school shoes, sized to the child.\n\nDistribution happens in school, and sizes are collected in advance so nothing is wasted." }),
    mkCause({ id: 'c_health', title: 'Healing hands medical fund', category: 'Health', location: 'Tamil Nadu', targetAmount: 1000000, impactUnit: { label: 'health check-up', cost: 500 },
      summary: 'Health camps, check-ups and follow-up care for children in the foundation programme and their schools.',
      description: "Routine check-ups catch vision, hearing and nutrition problems early, while they are cheap to fix. The fund also covers follow-up care for children we support.\n\nEach camp is reported with the number of children examined, referrals made and the cost per child." }),
    mkCause({ id: 'c_birthdays', title: "Every child's birthday", category: 'Celebration', location: 'Across the programme', targetAmount: 500000, impactUnit: { label: 'birthday kit', cost: 1500 },
      summary: 'A 500g cake, a book and a gift, delivered on the day, for every child in the programme until they turn eighteen.',
      description: "For many children in our programme, a birthday passes without a cake. The foundation promises that every child will receive a 500g cake, a book and a gift on their birthday, every year until they turn eighteen.\n\nMost kits are delivered with help from our logistics partners, including uniformed-services volunteers. Each delivery is tracked from packing to doorstep." }),
  ];

  /* ---------- Milestones ---------- */
  const milestones = [];
  const utilizations = [];
  const deliveries = [];
  let dlSeq = 0;

  const proofsOf = (list) => list.map(([type, name, caption], i) => ({ id: `pf_${sha256(name + i).slice(0, 7)}`, type, name, caption: caption || '', url: null, digest: sha256(name) }));
  const mediaOf = (list) => proofsOf(list);

  function makeDelivery({ b, ms, util, items, partner, status, deliveredDay, cost, fundSource, createdAgoHours, key }) {
    dlSeq += 1;
    const id = `dl_${key || dlSeq}`;
    const code = `DLV-2026-${pad(dlSeq, 4)}`;
    const idx = FLOW.indexOf(status);
    let times;
    if (status === 'delivered') {
      const d = new Date(at(deliveredDay, 11, 30)).getTime();
      times = [d - 72 * HOUR, d - 48 * HOUR, d - 20 * HOUR, d - 3 * HOUR, d];
    } else {
      const base = NOW - (createdAgoHours || 24) * HOUR;
      times = [0, 0.3, 0.55, 0.85, 1].map((f) => base + f * (createdAgoHours || 24) * HOUR);
    }
    const events = FLOW.slice(0, idx + 1).map((s, i) => ({
      id: `${id}_e${i}`, status: s, at: new Date(times[i]).toISOString(),
      note: EVENT_NOTE[s], location: i < 2 ? 'Foundation office' : i === 2 ? 'Partner hub' : b.city,
    }));
    const dl = {
      id, code, beneficiaryId: b.id, milestoneId: ms ? ms.id : null, utilizationId: util ? util.id : null,
      fundSource: fundSource || (util ? { targetType: util.targetType, targetId: util.targetId } : null),
      items, partner, status, eta: status === 'delivered' ? events[events.length - 1].at : at(ms ? Math.max(1, Math.round((new Date(ms.date) - NOW) / DAY)) : 2),
      cost: cost || (util ? util.amount : 0), events, proof: null, ledger: null,
      createdAt: events[0].at,
    };
    if (status === 'delivered') {
      dl.proof = { name: 'Delivery photo', caption: 'Photo taken with the family', url: null, digest: sha256(id + ':pod'), receivedBy: 'Family member' };
      dl.ledger = anchored('delivery', dl, events[events.length - 1].at);
    }
    if (ms) ms.deliveryId = id;
    if (util) util.deliveryId = id;
    deliveries.push(dl);
    return dl;
  }

  function makeUtil({ n, src, ben, amt, day, cat, title, desc, proofs, status = 'approved', maker = 'u_maker', ms }) {
    const u = {
      id: `ut_${n}`, targetType: src[0], targetId: src[1], beneficiaryId: ben || (src[0] === 'person' ? src[1] : null),
      amount: amt, category: cat, title, description: desc, date: at(day, 10), proofs: proofsOf(proofs || []),
      milestoneId: ms ? ms.id : null, deliveryId: null, status, makerId: maker, checkerId: status === 'approved' ? 'u_checker' : null,
      decidedAt: status === 'approved' ? at(day, 15) : null, rejectReason: '', createdAt: at(day, 10), ledger: null,
    };
    if (status === 'approved') u.ledger = anchored('utilization', u, at(day, 15));
    if (ms) ms.notes = ms.notes || '';
    utilizations.push(u);
    return u;
  }

  const finishMilestone = (m, completedAt) => {
    m.status = 'completed'; m.completedAt = completedAt; m.ledger = anchored('milestone', m, completedAt);
  };

  /* Birthdays: every one from joining date to the programme's end age */
  let kitN = 0;
  beneficiaries.forEach((b) => {
    birthdayDates(b.dob, b.createdAt).forEach(({ age, date }) => {
      const m = birthdayMilestone(b.id, age, date, `ms_${b.id.slice(2)}_bd${age}`);
      const past = new Date(date) < NOW;
      if (past) {
        m.description = `A 500g cake, a book and a gift, delivered by our partner volunteers. ${b.name.split(' ')[0]} celebrated with family and neighbours.`;
        m.media = mediaOf([['photo', 'Cake cutting', 'Photo from the celebration']]);
        kitN += 1;
        const u = makeUtil({ n: `kit${kitN}`, src: ['cause', 'c_birthdays'], ben: b.id, amt: BIRTHDAY_PROGRAMME.estimatedCost, day: Math.round((new Date(date) - NOW) / DAY) - 1, cat: 'Celebration kit', title: `${m.title} kit for ${b.name}`, desc: '500g cake, book and gift, with volunteer delivery.', proofs: [['document', 'Bakery and bookshop invoice'], ['photo', 'Kit packed for delivery']], ms: m });
        const partner = b.id === 'b_meera' ? 'Uniformed services logistics partner' : 'Foundation volunteers';
        makeDelivery({ b, ms: m, util: u, items: ['500g cake', 'A book', 'A gift'], partner, status: 'delivered', deliveredDay: Math.round((new Date(date) - NOW) / DAY), key: `kit${kitN}` });
        finishMilestone(m, date);
      }
      milestones.push(m);
    });
  });

  /* Upcoming kit deliveries already in motion */
  const aarav10 = milestones.find((m) => m.id === 'ms_aarav_bd10');
  {
    const u = makeUtil({ n: 'kit_aarav10', src: ['cause', 'c_birthdays'], ben: 'b_aarav', amt: 1500, day: -1, cat: 'Celebration kit', title: '10th birthday kit for Aarav K.', desc: '500g cake, book and gift for the upcoming birthday.', proofs: [['document', 'Bakery order confirmation']], status: 'pending', ms: aarav10 });
    makeDelivery({ b: benById.b_aarav, ms: aarav10, util: u, items: ['500g cake', 'A book', 'A gift'], partner: 'Foundation volunteers', status: 'packed', createdAgoHours: 30, key: 'aarav10' });
  }
  {
    const m = milestones.find((x) => x.id === 'ms_divya_bd17');
    makeDelivery({ b: benById.b_divya, ms: m, util: null, items: ['500g cake', 'A book', 'A gift'], partner: 'Community partner network', status: 'scheduled', createdAgoHours: 2, cost: 0, fundSource: { targetType: 'cause', targetId: 'c_birthdays' }, key: 'divya17' });
  }

  /* Special milestones and the funded work behind them */
  const special = (o) => {
    const m = {
      id: `ms_${o.key}`, beneficiaryId: o.b, type: o.type, title: o.title, date: at(o.day), status: 'scheduled', completedAt: null,
      programme: false, description: o.desc, foundation: { kit: false, invited: false, honoured: false, attended: false, ...(o.foundation || {}) },
      media: o.media ? mediaOf(o.media) : [], notes: o.notes || '', deliveryId: null, ledger: null,
    };
    milestones.push(m);
    if (o.done) finishMilestone(m, m.date);
    return m;
  };

  // Enrolments
  beneficiaries.forEach((b) => special({ key: `${b.id.slice(2)}_enrol`, b: b.id, type: 'intervention', title: 'Joined the foundation programme', day: Math.round((new Date(b.createdAt) - NOW) / DAY), desc: 'A home visit, a guardian conversation and a plan for the years ahead. The birthday promise begins.', done: true }));

  // Aarav
  {
    const m1 = special({ key: 'aarav_grade', b: 'b_aarav', type: 'achievement', title: 'Promoted to Grade 4 with honours', day: -200, desc: 'Aarav finished Grade 3 among the top five in his class and received a reading award.', done: true, media: [['photo', 'Report card', 'Report card shared by the school']] });
    void m1;
    const mFees = special({ key: 'aarav_books', b: 'b_aarav', type: 'intervention', title: 'School year supplies', day: -75, desc: 'Books, a school bag and stationery for the new year, handed over at school.', done: true, media: [['photo', 'Books and bag', 'Aarav with his new school bag']] });
    const u1 = makeUtil({ n: 'a1', src: ['person', 'b_aarav'], amt: 6000, day: -110, cat: 'Education', title: 'Term 2 school fees', desc: 'Paid directly to the school.', proofs: [['document', 'Fee receipt, Term 2', 'Issued by the school office'], ['photo', 'Fee counter receipt', 'Photo of the stamped receipt']] });
    const u2 = makeUtil({ n: 'a2', src: ['person', 'b_aarav'], amt: 3200, day: -75, cat: 'Education', title: 'Books, bag and stationery', desc: 'Bought from the school-recommended bookshop.', proofs: [['document', 'Bookshop invoice'], ['photo', 'Aarav with his new school bag']], ms: mFees });
    void u1; void u2;
    makeUtil({ n: 'a3', src: ['person', 'b_aarav'], amt: 2400, day: -25, cat: 'Nutrition', title: 'Nutrition supplement, 3 months', desc: 'Prescribed by the school health officer.', proofs: [['document', 'Pharmacy invoice']] });
    makeUtil({ n: 'a4', src: ['person', 'b_aarav'], amt: 6000, day: -2, cat: 'Education', title: 'Term 3 school fees', desc: 'Awaiting checker approval before payment.', proofs: [['document', 'Fee notice, Term 3']], status: 'pending' });
  }
  // Meera
  {
    makeUtil({ n: 'm1', src: ['person', 'b_meera'], amt: 9000, day: -150, cat: 'Education', title: 'School fees and uniform', desc: 'Annual fees plus two uniform sets.', proofs: [['document', 'Fee receipt'], ['photo', 'Uniform fitting']] });
    makeUtil({ n: 'm2', src: ['person', 'b_meera'], amt: 4500, day: -90, cat: 'Education', title: 'Science Olympiad preparation kit', desc: 'Reference books, a scientific calculator and a lab kit.', proofs: [['document', 'Invoice: science supplies'], ['photo', 'Meera with her lab kit']] });
    makeUtil({ n: 'm3', src: ['person', 'b_meera'], amt: 8000, day: -60, cat: 'Education', title: 'Tuition, 6 months', desc: 'Weekend science and maths tuition.', proofs: [['document', 'Tuition receipt']] });
    const ann = special({ key: 'meera_annual', b: 'b_meera', type: 'occasion', title: 'School annual day, foundation invited', day: -13, desc: 'The foundation was told about the annual day and sent an invitation. Guests from our uniformed-services partners attended and honoured Meera for her science project, presenting her with a memento.', foundation: { invited: true, honoured: true, attended: true }, done: true, media: [['photo', 'On stage', 'Meera receiving her memento'], ['photo', 'With guests', 'With our partner guests']] });
    const u = makeUtil({ n: 'm4', src: ['person', 'b_meera'], amt: 3500, day: -14, cat: 'Celebration kit', title: 'Annual-day outfit and memento', desc: 'An outfit for the stage and a framed memento.', proofs: [['document', 'Tailor and framing invoice']], ms: ann });
    makeDelivery({ b: benById.b_meera, ms: ann, util: u, items: ['Annual-day outfit', 'Framed memento'], partner: 'Uniformed services logistics partner', status: 'delivered', deliveredDay: -14, key: 'meera_annual' });
  }
  // Ismail
  {
    special({ key: 'ismail_care', b: 'b_ismail', type: 'intervention', title: 'Follow-up check-up completed', day: -50, desc: 'His cardiologist confirmed steady recovery and cleared him for full school days.', done: true, media: [['document', 'Discharge summary', 'Shared with the family, redacted']] });
    makeUtil({ n: 'i1', src: ['person', 'b_ismail'], amt: 5500, day: -50, cat: 'Health', title: 'Follow-up care and medicines', desc: 'Consultation, tests and 3 months of medicines.', proofs: [['document', 'Hospital bill'], ['document', 'Pharmacy invoice']] });
    const nut = special({ key: 'ismail_nutrition', b: 'b_ismail', type: 'intervention', title: 'Nutrition kit delivered', day: -28, desc: 'A monthly kit of dry fruits, millets and protein supplements.', done: true, media: [['photo', 'Nutrition kit', 'Packed kit before delivery']] });
    const u = makeUtil({ n: 'i2', src: ['person', 'b_ismail'], amt: 3000, day: -28, cat: 'Nutrition', title: 'Nutrition kit', desc: 'Three months of supplements.', proofs: [['document', 'Supplier invoice']], ms: nut });
    makeDelivery({ b: benById.b_ismail, ms: nut, util: u, items: ['Millet mix', 'Dry fruits', 'Protein supplement'], partner: 'Community partner network', status: 'delivered', deliveredDay: -28, key: 'ismail_nut' });
  }
  // Divya
  {
    special({ key: 'divya_result', b: 'b_divya', type: 'achievement', title: 'Class 10 board results, 93%', day: -60, desc: 'Divya finished with 93% and the school topper award in mathematics.', done: true, media: [['photo', 'Result sheet', 'Marks statement shared by the school'], ['photo', 'With her teachers', 'On results day']] });
    special({ key: 'divya_grad', b: 'b_divya', type: 'graduation', title: 'Higher-secondary graduation', day: 240, desc: 'Divya completes Class 12. The foundation would like to attend, honour her and celebrate with the family. We have not been told the date yet.', foundation: { invited: false } });
    makeUtil({ n: 'd1', src: ['person', 'b_divya'], amt: 9000, day: -120, cat: 'Education', title: 'Coaching fees, Class 10', desc: 'Board-exam coaching in mathematics and science.', proofs: [['document', 'Coaching centre receipt']] });
    const lap = special({ key: 'divya_laptop', b: 'b_divya', type: 'intervention', title: 'Laptop for higher-secondary study', day: -30, desc: 'A refurbished laptop with study software installed.', done: true, media: [['photo', 'Divya with her laptop', 'Handover at home']] });
    const u = makeUtil({ n: 'd2', src: ['person', 'b_divya'], amt: 8500, day: -31, cat: 'Education', title: 'Refurbished laptop', desc: 'Warranty-backed refurbished laptop.', proofs: [['document', 'Invoice and warranty card'], ['photo', 'Laptop before handover']], ms: lap });
    makeDelivery({ b: benById.b_divya, ms: lap, util: u, items: ['Refurbished laptop', 'Carry bag'], partner: 'Courier partner', status: 'delivered', deliveredDay: -30, key: 'divya_laptop' });
  }
  // Rohit
  {
    special({ key: 'rohit_trials', b: 'b_rohit', type: 'achievement', title: 'Selected for state under-15 trials', day: -45, desc: 'Rohit was picked from 300 players at the district camp for the state trials.', done: true, media: [['photo', 'District camp', 'Rohit with his coach']] });
    const kit = special({ key: 'rohit_kit', b: 'b_rohit', type: 'intervention', title: 'Football boots and kit', day: -68, desc: 'His first pair of proper boots, plus jersey, shorts and shin guards.', done: true, media: [['photo', 'First pair of boots', 'On the practice ground']] });
    const u = makeUtil({ n: 'r1', src: ['person', 'b_rohit'], amt: 4200, day: -69, cat: 'Sports', title: 'Boots and playing kit', desc: 'Sized at the shop with his coach.', proofs: [['document', 'Sports shop invoice'], ['photo', 'Rohit trying on boots']], ms: kit });
    makeDelivery({ b: benById.b_rohit, ms: kit, util: u, items: ['Football boots', 'Jersey and shorts', 'Shin guards'], partner: 'Community partner network', status: 'delivered', deliveredDay: -68, key: 'rohit_kit' });
    makeUtil({ n: 'r2', src: ['person', 'b_rohit'], amt: 3800, day: -38, cat: 'Sports', title: 'Travel and stay for trials', desc: 'Train tickets and two nights of lodging for Rohit and his coach.', proofs: [['document', 'Ticket and lodging receipts']] });
  }
  // Sana
  {
    const first = special({ key: 'sana_first', b: 'b_sana', type: 'occasion', title: 'First day of school', day: -12, desc: 'A new uniform, a new bag and a big smile. A volunteer walked Sana to the gate with her mother.', foundation: { kit: true }, done: true, media: [['photo', 'At the school gate', 'First morning in uniform']] });
    const u = makeUtil({ n: 's1', src: ['person', 'b_sana'], amt: 3800, day: -14, cat: 'Education', title: 'Admission fee and uniform', desc: 'Admission, two uniforms and shoes.', proofs: [['document', 'Admission receipt'], ['document', 'Uniform invoice']], ms: first });
    makeDelivery({ b: benById.b_sana, ms: first, util: u, items: ['Two uniforms', 'School bag', 'School shoes'], partner: 'Foundation volunteers', status: 'delivered', deliveredDay: -12, key: 'sana_first' });
    const books = makeUtil({ n: 's2', src: ['person', 'b_sana'], amt: 1200, day: -1, cat: 'Education', title: 'Term 2 books', desc: 'Awaiting checker approval; the delivery is already on its way.', proofs: [['document', 'Book list from school']], status: 'pending' });
    makeDelivery({ b: benById.b_sana, ms: null, util: books, items: ['Term 2 textbooks', 'Notebooks'], partner: 'Courier partner', status: 'out_for_delivery', createdAgoHours: 52, key: 'sana_books' });
  }
  // Causes
  makeUtil({ n: 'c1', src: ['cause', 'c_classroom'], amt: 44250, day: -130, cat: 'Education', title: 'Classroom kits, Batch 1 (59 kits, Chennai)', desc: '59 kits at ₹750 each, distributed in three schools.', proofs: [['document', 'Supplier invoice, Batch 1'], ['photo', 'Kits packed'], ['photo', 'Distribution day']] });
  makeUtil({ n: 'c2', src: ['cause', 'c_classroom'], amt: 22500, day: -5, cat: 'Education', title: 'Classroom kits, Batch 2 (30 kits, Madurai)', desc: '30 kits at ₹750 each for two schools in Madurai.', proofs: [['document', 'Supplier invoice, Batch 2'], ['photo', 'Kits in the classroom']] });
  makeUtil({ n: 'c3', src: ['cause', 'c_nutrition'], amt: 12000, day: -40, cat: 'Nutrition', title: 'Breakfast programme, 8 weeks', desc: 'Ingredients and cooks for 40 children.', proofs: [['document', 'Weekly ingredient bills'], ['photo', 'Breakfast being served']] });
  makeUtil({ n: 'c4', src: ['cause', 'c_water'], amt: 60000, day: -100, cat: 'Water and sanitation', title: 'Hand-pump installation, first village', desc: 'Borewell, hand-pump and platform, with a committee in charge of upkeep.', proofs: [['document', 'Contractor invoice'], ['photo', 'Completed pump'], ['document', 'Water-quality report']] });
  makeUtil({ n: 'c5', src: ['cause', 'c_water'], amt: 8000, day: -35, cat: 'Water and sanitation', title: 'Water-quality testing', desc: 'Before-and-after tests at three sites.', proofs: [['document', 'Laboratory report']] });
  makeUtil({ n: 'c6', src: ['cause', 'c_uniform'], amt: 5400, day: -50, cat: 'Education', title: 'Uniform sets for 6 children', desc: '6 sets at ₹900.', proofs: [['document', 'Tailor invoice'], ['photo', 'Children in new uniforms']] });
  makeUtil({ n: 'c7', src: ['cause', 'c_health'], amt: 15000, day: -40, cat: 'Health', title: 'School health camp, 30 check-ups', desc: 'Vision, hearing and nutrition screening in one school.', proofs: [['document', 'Camp report'], ['photo', 'Health camp']] });

  /* ---------- Donations ---------- */
  // [donor, type, target, amount, daysAgo, anonymous?]
  const specs = [
    ['pr', 'person', 'b_aarav', 5000, -140], ['ar', 'person', 'b_aarav', 2000, -120], ['fa', 'person', 'b_aarav', 3000, -95, 1], ['su', 'person', 'b_aarav', 1500, -60], ['pr', 'person', 'b_aarav', 2500, -30], ['da', 'person', 'b_aarav', 4000, -14],
    ['pr', 'person', 'b_meera', 10000, -170], ['an', 'person', 'b_meera', 5000, -130], ['vi', 'person', 'b_meera', 7500, -100], ['la', 'person', 'b_meera', 3000, -55], ['da', 'person', 'b_meera', 2000, -20], ['ar', 'person', 'b_meera', 5000, -9],
    ['su', 'person', 'b_ismail', 5000, -80], ['fa', 'person', 'b_ismail', 4000, -65, 1], ['la', 'person', 'b_ismail', 2000, -40], ['an', 'person', 'b_ismail', 3500, -18],
    ['vi', 'person', 'b_divya', 10000, -150], ['pr', 'person', 'b_divya', 5000, -85], ['ar', 'person', 'b_divya', 3000, -50], ['da', 'person', 'b_divya', 6000, -25],
    ['la', 'person', 'b_rohit', 4000, -110], ['su', 'person', 'b_rohit', 2500, -75], ['an', 'person', 'b_rohit', 1500, -45], ['fa', 'person', 'b_rohit', 5000, -22, 1],
    ['da', 'person', 'b_sana', 3000, -35], ['ar', 'person', 'b_sana', 2500, -16], ['pr', 'person', 'b_sana', 1500, -6],
    ['pr', 'cause', 'c_classroom', 7500, -200], ['vi', 'cause', 'c_classroom', 25000, -190], ['an', 'cause', 'c_classroom', 12000, -160], ['su', 'cause', 'c_classroom', 5000, -100], ['la', 'cause', 'c_classroom', 10000, -70], ['ar', 'cause', 'c_classroom', 3000, -40], ['fa', 'cause', 'c_classroom', 9000, -12, 1],
    ['da', 'cause', 'c_nutrition', 6000, -180], ['an', 'cause', 'c_nutrition', 4000, -120], ['pr', 'cause', 'c_nutrition', 2000, -60], ['la', 'cause', 'c_nutrition', 5000, -30],
    ['vi', 'cause', 'c_water', 50000, -210], ['su', 'cause', 'c_water', 20000, -150], ['fa', 'cause', 'c_water', 15000, -90, 1], ['da', 'cause', 'c_water', 10000, -45],
    ['ar', 'cause', 'c_uniform', 3600, -140], ['pr', 'cause', 'c_uniform', 1800, -75], ['an', 'cause', 'c_uniform', 2700, -33],
    ['la', 'cause', 'c_health', 6000, -160], ['su', 'cause', 'c_health', 3000, -100], ['vi', 'cause', 'c_health', 12000, -55], ['pr', 'cause', 'c_health', 1000, -10],
    ['pr', 'cause', 'c_birthdays', 3000, -400], ['an', 'cause', 'c_birthdays', 6000, -380], ['da', 'cause', 'c_birthdays', 4500, -180], ['ar', 'cause', 'c_birthdays', 3000, -100], ['la', 'cause', 'c_birthdays', 1500, -45], ['vi', 'cause', 'c_birthdays', 5000, -15],
  ].sort((a, b) => a[4] - b[4]);
  const methods = ['upi', 'card', 'netbanking', 'wallet', 'upi', 'upi'];
  const userById = Object.fromEntries(users.map((u) => [u.id, u]));
  const donations = specs.map(([dk, type, target, amount, day, anon], i) => {
    const u = userById[donorKey[dk]];
    const when = at(day, 9 + (i % 9), (i * 7) % 60);
    const d = {
      id: `don_${pad(i + 1, 4)}`, donorId: u.id, donorRef: donorRef(u.id), targetType: type, targetId: target, amount, currency: 'INR',
      donor: { name: u.name, email: u.email, phone: u.phone, city: u.city, state: u.state, pincode: u.pincode, address: u.address, pan: '' },
      anonymous: Boolean(anon), displayName: anon ? 'Anonymous' : u.displayName, dedication: '', message: '',
      gateway: { provider: 'Zoho Payments', paymentId: 'pay_' + digits(14), sessionId: 'zps_' + digits(12), method: methods[i % methods.length], status: 'succeeded' },
      channel: 'online', status: 'captured', createdAt: when,
      certificate: { id: `CERT-${new Date(when).getFullYear()}-${pad(i + 1)}`, issuedAt: when },
      ledger: null,
    };
    d.ledger = anchored('donation', d, when);
    return d;
  });
  // A couple of personal touches for the demo donor
  const priya1 = donations.find((d) => d.donorId === 'u_priya' && d.targetId === 'b_meera');
  if (priya1) { priya1.dedication = 'In memory of my father, who loved to teach.'; priya1.message = 'For every book Meera needs. Keep going, Meera.'; }

  return {
    version: STATE_VERSION,
    users, donorTitles, beneficiaries, causes, milestones, utilizations, deliveries, donations,
  };
}
