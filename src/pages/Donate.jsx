import { Fragment, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Art, Field, IconCheck, Portrait, Seg, usePageTitle } from '../components/ui.jsx';
import { LedgerPanel } from '../components/domain.jsx';
import { useAuth } from '../store/hooks.js';
import { createDonation } from '../store/store.js';
import { totalsFor, titleForAmount, donorTotal } from '../store/selectors.js';
import { BANKS, PAYMENT_METHODS, WALLETS, collectPayment, createPaymentSession } from '../services/paymentGateway.js';
import { BIRTHDAY_PROGRAMME, DEMO_MODE, MAX_DONATION, MIN_DONATION, PAYMENT_PROVIDER, QUICK_AMOUNTS } from '../config/app.js';
import { firstName, inr } from '../lib/format.js';

const STEPS = ['Choose', 'Your details', 'Payment'];

function Stepper({ step }) {
  return (
    <div className="stepper" aria-label="Donation steps">
      {STEPS.map((label, i) => (
        <Fragment key={label}>
          <div className={`s ${step === i + 1 ? 'on' : ''} ${step > i + 1 ? 'done' : ''}`}>
            <b>{step > i + 1 ? <IconCheck size={12} /> : i + 1}</b>{label}
          </div>
          {i < STEPS.length - 1 && <span className="sep" />}
        </Fragment>
      ))}
    </div>
  );
}

const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export default function Donate() {
  usePageTitle('Give');
  const { user, state: s } = useAuth();
  const [params] = useSearchParams();

  const [step, setStep] = useState(1);
  const [type, setType] = useState(params.get('type') === 'cause' ? 'cause' : 'person');
  const [targetId, setTargetId] = useState(params.get('id') || '');
  const [amount, setAmount] = useState(params.get('amount') || '2500');
  const [f, setF] = useState(() => ({
    name: user.name, email: user.email, phone: user.phone || '', address: user.address || '', city: user.city || '', state: user.state || '',
    pincode: user.pincode || '', pan: user.pan || '', displayName: user.displayName || user.name, anonymous: Boolean(user.anonymousDefault),
    dedication: '', message: '', consent: false,
  }));
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState('upi');
  const [upi, setUpi] = useState('');
  const [bank, setBank] = useState(BANKS[0]);
  const [wallet, setWallet] = useState(WALLETS[0]);
  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState('');
  const [payError, setPayError] = useState('');
  const [doneId, setDoneId] = useState(null);

  const list = useMemo(() => (type === 'person' ? s.beneficiaries : s.causes).filter((x) => x.status === 'published'), [s, type]);
  const target = list.find((x) => x.id === targetId) || list[0];
  const amt = Math.round(Number(amount) || 0);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const totals = target ? totalsFor(s, type, target.id) : null;
  const tname = target ? (type === 'person' ? target.name : target.title) : '';
  const impact = useMemo(() => {
    if (!target || amt < MIN_DONATION) return '';
    if (type === 'cause' && target.impactUnit) {
      const n = Math.floor(amt / target.impactUnit.cost);
      return n >= 1 ? `About ${n} ${target.impactUnit.label}${n > 1 ? 's' : ''}.` : `${inr(target.impactUnit.cost)} pays for one ${target.impactUnit.label}.`;
    }
    if (type === 'person') {
      const n = Math.floor(amt / BIRTHDAY_PROGRAMME.estimatedCost);
      return n >= 1 ? `Enough for about ${n} birthday kit${n > 1 ? 's' : ''}, or a term of school fees. Every spend is logged with proof.` : 'Goes to their fund. Every spend is logged with proof.';
    }
    return '';
  }, [target, type, amt]);

  const goDetails = () => {
    if (!target) { setErrors({ target: 'Choose who you would like to give to.' }); return; }
    if (!(amt >= MIN_DONATION)) { setErrors({ amount: `The minimum gift is ${inr(MIN_DONATION)}.` }); return; }
    if (amt > MAX_DONATION) { setErrors({ amount: `For gifts above ${inr(MAX_DONATION)}, please contact the foundation.` }); return; }
    setErrors({});
    setStep(2);
  };

  const goPayment = () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email address.';
    if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(f.phone.replace(/\s/g, ''))) e.phone = 'Enter a 10-digit Indian mobile number.';
    if (!f.address.trim()) e.address = 'Enter your address.';
    if (!f.city.trim()) e.city = 'Enter your city.';
    if (!f.state.trim()) e.state = 'Enter your state.';
    if (!/^\d{6}$/.test(f.pincode)) e.pincode = 'Enter a 6-digit pincode.';
    if (f.pan && !PAN.test(f.pan.toUpperCase())) e.pan = 'PAN looks like ABCDE1234F.';
    if (!f.anonymous && f.displayName.trim().length < 2) e.displayName = 'Enter the name to show, or give anonymously.';
    if (!f.consent) e.consent = 'Please agree so we can issue your receipt and certificate.';
    setErrors(e);
    if (Object.keys(e).length === 0) setStep(3);
  };

  const pay = async () => {
    setPayError('');
    let instrument = 'card';
    if (method === 'upi') {
      if (!/^[\w.\-]{2,}@[\w]{2,}$/.test(upi.trim())) { setPayError('Enter a valid UPI ID, like name@bank.'); return; }
      instrument = upi.trim();
    }
    if (method === 'netbanking') instrument = bank;
    if (method === 'wallet') instrument = wallet;
    setProcessing(true);
    setStage('Contacting ' + PAYMENT_PROVIDER);
    try {
      const session = await createPaymentSession({ amount: amt });
      const res = await collectPayment({ session, method, instrument }, setStage);
      if (!res.ok) { setPayError(res.error); setProcessing(false); return; }
      setStage('Recording on the ledger');
      await new Promise((r) => setTimeout(r, 700));
      const id = createDonation({
        userId: user.id, targetType: type, targetId: target.id, amount: amt,
        donor: { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), city: f.city.trim(), state: f.state.trim(), pincode: f.pincode.trim(), address: f.address.trim(), pan: f.pan.toUpperCase() },
        anonymous: f.anonymous, displayName: f.displayName.trim(), dedication: f.dedication.trim(), message: f.message.trim(),
        gateway: { paymentId: res.paymentId, sessionId: session.sessionId, method },
      });
      setDoneId(id);
      setStep(4);
    } catch (e) {
      setPayError(e.message);
    }
    setProcessing(false);
  };

  /* ---------- Step 4: thank you ---------- */
  if (step === 4) {
    const d = s.donations.find((x) => x.id === doneId);
    if (!d) return null;
    const t = d.targetType === 'person' ? s.beneficiaries.find((b) => b.id === d.targetId) : s.causes.find((c) => c.id === d.targetId);
    const title = titleForAmount(s, donorTotal(s, user.id)).current;
    return (
      <div className="wrap section-tight">
        <header className="page-head">
          <h1 className="title animate-fade-rise">Thank you, <em>{firstName(user.name)}.</em></h1>
          <p className="lead animate-fade-rise-delay">Your gift of {inr(d.amount)} to {d.targetType === 'person' ? t?.name : t?.title} was received. Its fingerprint is being written to the ledger now.{title ? ` You are a ${title.name}.` : ''}</p>
          <div className="actions animate-fade-rise-delay-2">
            <Link to={`/certificate/${d.id}`} className="btn btn-md">View your certificate</Link>
            <Link to={`/dashboard/donations/${d.id}`} className="btn btn-outline btn-md">Follow where it goes</Link>
          </div>
        </header>
        <div className="split even">
          <LedgerPanel type="donation" record={d} title="Your donation on the ledger" />
          <div className="panel">
            <h3 className="h4">What happens next</h3>
            <ul className="col gap-s small muted mt-s">
              <li>Each spend from this fund is logged with invoices or photos and approved by a second person.</li>
              <li>You will see which purchases your rupees paid for on your dashboard.</li>
              <li>{d.targetType === 'person' ? 'Birthdays, results and graduations appear on the timeline as they happen.' : 'Batches, installations and camps appear on the cause page as they are completed.'}</li>
            </ul>
            <p className="tiny muted mt-m">Payment reference {d.gateway.paymentId}. Receipt sent to {d.donor.email}.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap">
      <header className="page-head">
        <h1 className="title animate-fade-rise">Give, <em>and follow it.</em></h1>
        <div className="actions animate-fade-rise-delay"><Stepper step={step} /></div>
      </header>

      <div className="split">
        <div>
          {/* ---------- Step 1 ---------- */}
          {step === 1 && (
            <div className="col gap-l">
              <section>
                <h2 className="h3">Who would you like to give to?</h2>
                <div className="mt-s"><Seg label="Kind of gift" value={type} onChange={(v) => { setType(v); setTargetId(''); }} options={[{ value: 'person', label: 'A child' }, { value: 'cause', label: 'A cause' }]} /></div>
                <div className="grid g2 mt-m" style={{ gap: '0.75rem' }} role="radiogroup" aria-label="Recipient">
                  {list.map((x) => (
                    <button key={x.id} type="button" role="radio" aria-checked={target?.id === x.id} className={`pick ${target?.id === x.id ? 'on' : ''}`} onClick={() => setTargetId(x.id)}>
                      <Portrait item={x} ratio="r-1" />
                      <span className="grow">
                        <span className="strong" style={{ display: 'block' }}>{type === 'person' ? x.name : x.title}</span>
                        <span className="tiny muted clamp-2">{type === 'person' ? `${x.focus}, ${x.city}` : x.category}</span>
                      </span>
                    </button>
                  ))}
                </div>
                {errors.target && <p className="error mt-xs">{errors.target}</p>}
              </section>

              <section>
                <h2 className="h3">How much?</h2>
                <div className="amount-wrap mt-s">
                  <span className="cur">₹</span>
                  <input className={`input input-amount ${errors.amount ? 'invalid' : ''}`} inputMode="numeric" aria-label="Amount in rupees" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} />
                </div>
                {errors.amount && <p className="error mt-xs">{errors.amount}</p>}
                <div className="row-wrap gap-xs mt-s">
                  {QUICK_AMOUNTS.map((q) => <button key={q} type="button" className={`chip ${amt === q ? 'on' : ''}`} onClick={() => setAmount(String(q))}>{inr(q)}</button>)}
                </div>
                {impact && <p className="small muted mt-s">{impact}</p>}
              </section>

              <div><button type="button" className="btn btn-lg" onClick={goDetails}>Continue</button></div>
            </div>
          )}

          {/* ---------- Step 2 ---------- */}
          {step === 2 && (
            <div className="col gap-l">
              <section>
                <h2 className="h3">Your details</h2>
                <p className="muted small mt-xs" style={{ maxWidth: '34rem' }}>We need these to issue your receipt and certificate. They stay in private storage; only a fingerprint goes on the ledger.</p>
                <div className="form-grid two mt-m">
                  <Field label="Full name" error={errors.name}><input className={`input ${errors.name ? 'invalid' : ''}`} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
                  <Field label="Email" error={errors.email}><input className={`input ${errors.email ? 'invalid' : ''}`} type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
                  <Field label="Mobile number" error={errors.phone}><input className={`input ${errors.phone ? 'invalid' : ''}`} type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
                  <Field label="PAN (optional)" error={errors.pan} hint="Needed only if you want a tax receipt where applicable."><input className={`input ${errors.pan ? 'invalid' : ''}`} value={f.pan} onChange={(e) => setF((x) => ({ ...x, pan: e.target.value.toUpperCase() }))} maxLength={10} /></Field>
                  <Field className="span-2" label="Address" error={errors.address}><input className={`input ${errors.address ? 'invalid' : ''}`} autoComplete="street-address" value={f.address} onChange={set('address')} /></Field>
                  <Field label="City" error={errors.city}><input className={`input ${errors.city ? 'invalid' : ''}`} autoComplete="address-level2" value={f.city} onChange={set('city')} /></Field>
                  <Field label="State" error={errors.state}><input className={`input ${errors.state ? 'invalid' : ''}`} autoComplete="address-level1" value={f.state} onChange={set('state')} /></Field>
                  <Field label="Pincode" error={errors.pincode}><input className={`input ${errors.pincode ? 'invalid' : ''}`} inputMode="numeric" maxLength={6} autoComplete="postal-code" value={f.pincode} onChange={set('pincode')} /></Field>
                </div>
              </section>

              <section>
                <h2 className="h3">How you appear</h2>
                <div className="col gap-m mt-m">
                  <label className="check"><input type="checkbox" checked={f.anonymous} onChange={set('anonymous')} /><span><strong>Give anonymously.</strong> Your name will not appear on supporter lists. Your dashboard and certificate still carry it.</span></label>
                  {!f.anonymous && <Field label="Name to show publicly" error={errors.displayName} hint="For example, “The Rao Family”."><input className={`input ${errors.displayName ? 'invalid' : ''}`} value={f.displayName} onChange={set('displayName')} /></Field>}
                  <Field label="In honour or memory of (optional)" hint="Printed on your certificate."><input className="input" value={f.dedication} onChange={set('dedication')} maxLength={80} /></Field>
                  <Field label="A message for the foundation (optional)"><textarea className="textarea" value={f.message} onChange={set('message')} maxLength={280} /></Field>
                  <label className="check"><input type="checkbox" checked={f.consent} onChange={set('consent')} /><span>I agree to the terms and to the <strong>privacy notice</strong>: my details are kept private and only a fingerprint of this gift is recorded on the ledger.</span></label>
                  {errors.consent && <p className="error">{errors.consent}</p>}
                </div>
              </section>

              <div className="row-wrap">
                <button type="button" className="btn btn-lg" onClick={goPayment}>Continue to payment</button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => setStep(1)}>Back</button>
              </div>
            </div>
          )}

          {/* ---------- Step 3 ---------- */}
          {step === 3 && (
            <div className="col gap-l">
              <section>
                <h2 className="h3">Pay with {PAYMENT_PROVIDER}</h2>
                {processing ? (
                  <div className="processing mt-m" role="status" aria-live="polite">
                    {['Contacting ' + PAYMENT_PROVIDER, 'Authorising your payment', 'Recording on the ledger'].map((label) => {
                      const order = ['Contacting ' + PAYMENT_PROVIDER, 'Authorising your payment', 'Recording on the ledger'];
                      const idx = order.indexOf(stage);
                      const mine = order.indexOf(label);
                      return (
                        <div key={label} className={`p ${mine <= idx ? 'on' : ''}`}>
                          {mine < idx ? <IconCheck size={16} /> : mine === idx ? <span className="spinner" /> : <span className="dot" />}
                          {label}
                        </div>
                      );
                    })}
                    <p className="tiny muted">Please keep this page open.</p>
                  </div>
                ) : (
                  <>
                    <div className="grid g2 mt-m" style={{ gap: '0.75rem' }} role="radiogroup" aria-label="Payment method">
                      {PAYMENT_METHODS.map((m) => (
                        <button key={m.key} type="button" role="radio" aria-checked={method === m.key} className={`method ${method === m.key ? 'on' : ''}`} onClick={() => { setMethod(m.key); setPayError(''); }}>
                          <span><span className="strong" style={{ display: 'block' }}>{m.label}</span><span className="tiny muted">{m.note}</span></span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-m">
                      {method === 'upi' && <Field label="UPI ID" hint={DEMO_MODE ? 'Demo tip: a UPI ID containing “fail” simulates a declined payment.' : undefined}><input className="input" placeholder="name@bank" autoComplete="off" value={upi} onChange={(e) => setUpi(e.target.value)} /></Field>}
                      {method === 'card' && <div className="notice"><b>Card details are entered in {PAYMENT_PROVIDER}’s secure window.</b> We never see or store your card number.</div>}
                      {method === 'netbanking' && <Field label="Your bank"><select className="select" value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></Field>}
                      {method === 'wallet' && <Field label="Wallet"><select className="select" value={wallet} onChange={(e) => setWallet(e.target.value)}>{WALLETS.map((w) => <option key={w}>{w}</option>)}</select></Field>}
                    </div>
                    {payError && <div className="notice mt-m" role="alert" style={{ borderColor: 'rgba(179,38,30,0.35)' }}><b style={{ color: 'var(--bad)' }}>Payment not completed.</b> {payError}</div>}
                  </>
                )}
              </section>
              {!processing && (
                <div className="row-wrap">
                  <button type="button" className="btn btn-lg" onClick={pay}>Pay {inr(amt)}</button>
                  <button type="button" className="btn btn-outline btn-lg" onClick={() => setStep(2)}>Back</button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ---------- Summary ---------- */}
        <aside className="sticky">
          <div className="panel">
            {target ? (
              <>
                <div className="row gap-m">
                  <div style={{ width: '4.5rem' }}><Portrait item={target} ratio="r-1" round="round-md" /></div>
                  <div className="grow">
                    <div className="tiny muted">{type === 'person' ? 'Your gift to' : 'Your gift to the cause'}</div>
                    <div className="h4">{tname}</div>
                  </div>
                </div>
                <div className="divider" />
                <div className="row between"><span className="muted small">Amount</span><span className="serif" style={{ fontSize: '2rem', lineHeight: 1 }}>{inr(amt)}</span></div>
                <div className="divider" />
                <ul className="col gap-s small muted">
                  <li>Certificate with a QR code you can share.</li>
                  <li>A ledger record that anyone can verify.</li>
                  <li>Proof for every rupee that is spent.</li>
                </ul>
                {totals && <p className="tiny muted mt-m">{inr(totals.collected)} given so far by {totals.donors} {totals.donors === 1 ? 'supporter' : 'supporters'}.</p>}
              </>
            ) : <Art seed="empty" ratio="r-43" round="round-md" />}
          </div>
        </aside>
      </div>
    </div>
  );
}
