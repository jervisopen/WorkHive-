import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import { Helmet } from 'react-helmet';
import styled from 'styled-components';
import PixelArt from "./Components/PixelArt";
import { AnimatePresence, m } from 'framer-motion';
import ActionButton from './Components/ActionButton';
import { SPRING_SELECT, swap } from './motion/tokens';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { UserContext } from './Routing';
import { Surface, useHidePreloader } from './Components/Shell';
import { Wordmark } from './Components/Navbar';
import { FiCheck } from 'react-icons/fi';
import { PASSWORD_RULES, passwordOk } from './Helpers/password';
import PasswordInput from './Components/PasswordInput';

const API = process.env.REACT_APP_BACKEND_URL || '';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The two halves of the page: freelancers on the left, clients on the right. Each has its own
// words, picture, colour and landing page.
const SIDES = {
    freelancer: {
        name: 'Freelancer',
        label: 'Freelancers',
        title: 'Find work you’re good at.',
        line: 'Browse jobs by budget and category, send proposals, and deliver the work from your dashboard.',
        strip: 'Looking for work?',
        art: 'hired',
        home: '/FindJobs',
        signup: 'Start finding work.',
    },
    client: {
        name: 'Client',
        label: 'Clients',
        title: 'Hire someone great.',
        line: 'Post a job once, compare proposals, hire, and mark the work complete when it’s done.',
        strip: 'Hiring?',
        art: 'post',
        home: '/Dashboard',
        signup: 'Start hiring.',
    },
};
const ORDER = ['freelancer', 'client'];
const isSide = (v) => v === 'client' || v === 'freelancer';

// Stops a request that never answers from leaving the button stuck.
const postJSON = async (path, body) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
        const res = await fetch(API + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(body),
            signal: ctrl.signal,
        });
        let data = {};
        try { data = await res.json(); } catch (e) { /* non-JSON reply */ }
        return { ok: res.ok, data };
    } finally {
        clearTimeout(timer);
    }
};

const Login = () => {
    useHidePreloader();
    const { dispatch } = useContext(UserContext);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    // The open half lives in the URL (?as=freelancer|client), so links can open one directly and the
    // browser's Back button returns to the two halves.
    const side = isSide(params.get('as')) ? params.get('as') : null;
    const S = side && SIDES[side];
    const next = params.get('next');
    const [mode, setMode] = useState(params.get('mode') === 'signup' ? 'signup' : 'login'); // login | signup
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState({});
    // The email-confirmation step: { email, role } while waiting for the 6-digit code.
    const [confirm, setConfirm] = useState(null);
    const [code, setCode] = useState('');
    const [wait, setWait] = useState(0);
    const [sentNote, setSentNote] = useState('');
    useEffect(() => {
        if (!wait) return undefined;
        const t = setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
        return () => clearTimeout(t);
    }, [wait]);
    const startConfirm = (email, role) => {
        setConfirm({ email, role: isSide(role) ? role : side });
        setCode('');
        setWait(45);
        setSentNote('');
        setErrors({});
    };

    // "Forgot password": { step: 'email' | 'code', email } while it's open.
    const [reset, setReset] = useState(null);
    const [resetForm, setResetForm] = useState({ code: '', password: '', cpassword: '' });
    const openReset = () => {
        setReset({ step: 'email', email: login.email.trim() });
        setResetForm({ code: '', password: '', cpassword: '' });
        setErrors({});
        setSentNote('');
    };

    const [login, setLogin] = useState({ email: '', password: '' });
    const [user, setUser] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', cpassword: '' });

    const onLogin = (e) => setLogin({ ...login, [e.target.name]: e.target.value });
    const onSignup = (e) => setUser({ ...user, [e.target.name]: e.target.value });

    // Open a half (and optionally a form), or pass null to go back to both halves.
    const choose = (k, m) => {
        if (m) setMode(m);
        setErrors({});
        const q = {};
        if (k) q.as = k;
        if (next) q.next = next;
        setParams(q);
    };
    const switchTo = (m) => {
        setMode(m);
        setErrors({});
    };
    // Where to go once signed in: back to the page that sent you here, else the side's home.
    const goOn = (role) => navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : SIDES[role].home);

    //* Login Auth
    const loginUser = async (e) => {
        e.preventDefault();
        const er = {};
        if (!EMAIL_RE.test(login.email)) er.email = 'Enter the email you signed up with.';
        if (!login.password) er.password = 'Enter your password.';
        setErrors(er);
        if (Object.keys(er).length) return;

        setBusy(true);
        try {
            const { ok, data } = await postJSON('/Login', { email: login.email.trim(), password: login.password, role: side });
            if (!ok && data.needsVerification) {
                // Signed up earlier but never confirmed: the server has sent a fresh code.
                startConfirm(data.email || login.email.trim(), data.role);
                return;
            }
            if (!ok) {
                // Right password, wrong side: offer the side the account is on.
                setErrors({ form: data.error || "That email and password don't match. Check them and try again.", otherSide: isSide(data.role) ? data.role : null });
                return;
            }
            const role = isSide(data.role) ? data.role : side;
            dispatch({ type: 'USER', payload: role });
            goOn(role);
        } catch (err) {
            setErrors({ form: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setBusy(false);
        }
    };

    //* Signup Auth
    const PostData = async (e) => {
        e.preventDefault();
        const er = {};
        const phone = user.phone.replace(/\D/g, '');
        if (!user.firstName.trim()) er.firstName = 'Enter your first name.';
        if (!user.lastName.trim()) er.lastName = 'Enter your last name.';
        if (!EMAIL_RE.test(user.email.trim())) er.email = 'Enter a valid email address.';
        if (phone.length < 10 || phone.length > 13) er.phone = 'Enter a phone number with 10 to 13 digits.';
        if (!passwordOk(user.password)) er.password = 'Your password needs every item in the list below.';
        if (user.cpassword !== user.password) er.cpassword = "The passwords don't match.";
        setErrors(er);
        if (Object.keys(er).length) return;

        setBusy(true);
        try {
            const firstName = user.firstName.trim();
            const lastName = user.lastName.trim();
            const { ok, data } = await postJSON('/register', {
                firstName,
                lastName,
                name: `${firstName} ${lastName}`,
                email: user.email.trim(),
                phone,
                password: user.password,
                cpassword: user.cpassword,
                role: side,
            });
            if (!ok) {
                if (data.field === 'password') return setErrors({ password: data.error });
                setErrors({ form: data.error || "We couldn't create your account. Please try again." });
                return;
            }
            if (data.verify) {
                // The account works once the code we emailed is entered.
                startConfirm(data.email || user.email.trim(), side);
                return;
            }
            dispatch({ type: 'USER', payload: side });
            goOn(side);
        } catch (err) {
            setErrors({ form: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setBusy(false);
        }
    };

    //* Confirm the email with the 6-digit code
    const confirmEmail = async (e) => {
        e.preventDefault();
        const digits = code.replace(/\D/g, '');
        if (digits.length !== 6) return setErrors({ code: 'Enter all 6 digits from the email.' });
        setBusy(true);
        try {
            const { ok, data } = await postJSON('/verify-email', { email: confirm.email, code: digits });
            if (!ok) return setErrors({ code: data.error || "That code didn't work. Try again." });
            const role = isSide(data.role) ? data.role : confirm.role;
            dispatch({ type: 'USER', payload: role });
            goOn(role);
        } catch (err) {
            setErrors({ code: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setBusy(false);
        }
    };
    const resendCode = async () => {
        setErrors({});
        setSentNote('');
        try {
            const { ok, data } = await postJSON('/resend-code', { email: confirm.email });
            if (!ok) {
                if (data.wait) setWait(data.wait);
                return setErrors({ code: data.error || "We couldn't send a new code. Try again." });
            }
            setWait(45);
            setCode('');
            setSentNote(`We sent a new code to ${confirm.email}.`);
        } catch (err) {
            setErrors({ code: "We couldn't reach the server. Check your connection and try again." });
        }
    };

    //* Forgot password, step 1: email a code
    const sendResetCode = async (e) => {
        if (e) e.preventDefault();
        const email = reset.email.trim();
        if (!EMAIL_RE.test(email)) return setErrors({ resetEmail: 'Enter the email you signed up with.' });
        setErrors({});
        setSentNote('');
        setBusy(true);
        try {
            const { ok, data } = await postJSON('/forgot-password', { email });
            if (!ok) {
                if (data.wait) setWait(data.wait);
                return setErrors(reset.step === 'code' ? { code: data.error } : { resetEmail: data.error || "We couldn't send a code. Try again." });
            }
            setWait(45);
            if (reset.step === 'code') setSentNote(`We sent a new code to ${email}.`);
            setReset({ step: 'code', email });
        } catch (err) {
            setErrors({ resetEmail: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setBusy(false);
        }
    };
    //* Forgot password, step 2: the code and a new password
    const onReset = (e) => setResetForm({ ...resetForm, [e.target.name]: e.target.value });
    const saveNewPassword = async (e) => {
        e.preventDefault();
        const er = {};
        const digits = resetForm.code.replace(/\D/g, '');
        if (digits.length !== 6) er.code = 'Enter all 6 digits from the email.';
        if (!passwordOk(resetForm.password)) er.newPassword = 'Your new password needs everything in the list below.';
        else if (resetForm.cpassword !== resetForm.password) er.cnewPassword = "The two passwords don't match.";
        setErrors(er);
        if (Object.keys(er).length) return;
        setBusy(true);
        try {
            const { ok, data } = await postJSON('/reset-password', { email: reset.email, code: digits, password: resetForm.password });
            if (!ok) return setErrors(data.field === 'password' ? { newPassword: data.error } : { code: data.error || "That didn't work. Try again." });
            const role = isSide(data.role) ? data.role : side;
            dispatch({ type: 'USER', payload: role });
            goOn(role);
        } catch (err) {
            setErrors({ code: "We couldn't reach the server. Check your connection and try again." });
        } finally {
            setBusy(false);
        }
    };

    const field = (id, label, props, err, hint) => (
        <div className="fl-field" data-invalid={!!err}>
            <label htmlFor={id}>{label}</label>
            {props.type === 'password' ? (
                <PasswordInput id={id} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} {...props} />
            ) : (
                <input id={id} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} {...props} />
            )}
            {hint && !err && <span className="hint">{hint}</span>}
            {err && <span className="fl-error" id={`${id}-err`}>{err}</span>}
        </div>
    );

    const brand = (
        <Link to="/" className="brand" aria-label="WorkHive home" onClick={(e) => e.stopPropagation()}>
            <Wordmark />
        </Link>
    );

    const resetCard = reset && (
        <div className="card">
            {reset.step === 'email' ? (
                <m.form key="reset-email" {...swap} onSubmit={sendResetCode} noValidate className="form confirm-step">
                    <div>
                        <h2>Reset your password</h2>
                        <p className="confirm-lede">Enter the email you signed up with. We'll send it a 6-digit code to choose a new password.</p>
                    </div>
                    {field('reset-email', 'Email', { type: 'email', value: reset.email, onChange: (e) => setReset({ ...reset, email: e.target.value }), autoComplete: 'email', autoFocus: true }, errors.resetEmail)}
                    <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={busy} busyLabel="Sending the code">
                        Send the code
                    </ActionButton>
                    <p className="switch confirm-links">
                        <button type="button" className="fl-link as-link" onClick={() => { setReset(null); setErrors({}); }}>
                            Back to log in
                        </button>
                    </p>
                </m.form>
            ) : (
                <m.form key="reset-code" {...swap} onSubmit={saveNewPassword} noValidate className="form confirm-step">
                    <div>
                        <h2>Choose a new password</h2>
                        <p className="confirm-lede">
                            If <b>{reset.email}</b> has a WorkHive account, we've sent it a 6-digit code. It works for 10 minutes; check your spam folder if it isn't there.
                        </p>
                    </div>
                    <div className="fl-field" data-invalid={!!errors.code}>
                        <label htmlFor="reset-code">Code from the email</label>
                        <input
                            id="reset-code"
                            className="code-input"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            placeholder="000000"
                            name="code"
                            value={resetForm.code}
                            onChange={(e) => setResetForm({ ...resetForm, code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                            aria-invalid={!!errors.code}
                            aria-describedby={errors.code ? 'reset-code-err' : sentNote ? 'reset-code-note' : undefined}
                            autoFocus
                        />
                        {errors.code && <span className="fl-error" id="reset-code-err" role="alert">{errors.code}</span>}
                        {!errors.code && sentNote && <span className="hint" id="reset-code-note" role="status">{sentNote}</span>}
                    </div>
                    <div className="fl-field" data-invalid={!!errors.newPassword}>
                        <label htmlFor="reset-pass">New password</label>
                        <PasswordInput id="reset-pass" name="password" value={resetForm.password} onChange={onReset} autoComplete="new-password" maxLength={64} aria-invalid={!!errors.newPassword} aria-describedby={`reset-pass-rules${errors.newPassword ? ' reset-pass-err' : ''}`} />
                        {errors.newPassword && <span className="fl-error" id="reset-pass-err" role="alert">{errors.newPassword}</span>}
                        <ul className="pw-rules" id="reset-pass-rules" aria-label="Your password needs">
                            {PASSWORD_RULES.map((r) => {
                                const met = resetForm.password !== '' && r.test(resetForm.password);
                                return (
                                    <li key={r.id} data-met={met}>
                                        <span className="tick" aria-hidden="true">{met ? <FiCheck /> : null}</span>
                                        {r.label}
                                        <span className="sr-only">{met ? ' (done)' : ' (not yet)'}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                    {field('reset-cpass', 'Confirm new password', { type: 'password', name: 'cpassword', value: resetForm.cpassword, onChange: onReset, autoComplete: 'new-password' }, errors.cnewPassword)}
                    <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={busy} busyLabel="Saving your new password">
                        Save new password and log in
                    </ActionButton>
                    <p className="hint">This logs you out everywhere else you're signed in.</p>
                    <p className="switch confirm-links">
                        <button type="button" className="fl-link as-link" onClick={() => sendResetCode()} disabled={wait > 0 || busy}>
                            {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
                        </button>
                        <button type="button" className="fl-link as-link" onClick={() => { setReset({ step: 'email', email: reset.email }); setErrors({}); setSentNote(''); }}>
                            Use a different email
                        </button>
                    </p>
                </m.form>
            )}
        </div>
    );

    // The forms of the open half, on a white card.
    const forms = resetCard || (confirm ? (
        <div className="card">
            <m.form key="confirm" {...swap} onSubmit={confirmEmail} noValidate className="form confirm-step">
                <div>
                    <h2>Check your email</h2>
                    <p className="confirm-lede">
                        We sent a 6-digit code to <b>{confirm.email}</b>. Enter it here to finish. It works for 10 minutes; check your spam folder if it isn't there.
                    </p>
                </div>
                <div className="fl-field" data-invalid={!!errors.code}>
                    <label htmlFor="verify-code">Confirmation code</label>
                    <input
                        id="verify-code"
                        className="code-input"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="000000"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        aria-invalid={!!errors.code}
                        aria-describedby={errors.code ? 'verify-code-err' : sentNote ? 'verify-code-note' : undefined}
                        autoFocus
                    />
                    {errors.code && <span className="fl-error" id="verify-code-err" role="alert">{errors.code}</span>}
                    {!errors.code && sentNote && <span className="hint" id="verify-code-note" role="status">{sentNote}</span>}
                </div>
                <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={busy} busyLabel="Checking the code">
                    Confirm email
                </ActionButton>
                <p className="switch confirm-links">
                    <button type="button" className="fl-link as-link" onClick={resendCode} disabled={wait > 0}>
                        {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
                    </button>
                    <button type="button" className="fl-link as-link" onClick={() => { setConfirm(null); switchTo('signup'); }}>
                        Use a different email
                    </button>
                </p>
            </m.form>
        </div>
    ) : (
        <div className="card">
            <div className="tabs" role="tablist" aria-label="Log in or sign up">
                {[['login', 'Log in'], ['signup', 'Sign up']].map(([k, label]) => (
                    <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => switchTo(k)}>
                        {label}
                        {mode === k && <m.span layoutId="login-tab" className="tab-ink" transition={SPRING_SELECT} aria-hidden="true" />}
                    </button>
                ))}
            </div>

            {errors.form && (
                <p className="fl-notice" role="alert">
                    {errors.form}
                    {errors.otherSide && (
                        <>
                            {' '}
                            <button type="button" className="fl-link as-link" onClick={() => choose(errors.otherSide, 'login')}>
                                Switch to {SIDES[errors.otherSide].name}
                            </button>
                        </>
                    )}
                </p>
            )}

            <AnimatePresence mode="wait" initial={false}>
                {mode === 'login' ? (
                    <m.form key="login" {...swap} onSubmit={loginUser} noValidate className="form">
                        {field('log-email', 'Email', { type: 'email', name: 'email', value: login.email, onChange: onLogin, autoComplete: 'email' }, errors.email)}
                        {field('log-pass', 'Password', { type: 'password', name: 'password', value: login.password, onChange: onLogin, autoComplete: 'current-password' }, errors.password)}
                        <p className="forgot">
                            <button type="button" className="fl-link as-link" onClick={openReset}>Forgot your password?</button>
                        </p>
                        <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={busy} busyLabel="Logging in">
                            Log in as a {S && S.name.toLowerCase()}
                        </ActionButton>
                        <p className="switch">New here? <button type="button" className="fl-link as-link" onClick={() => switchTo('signup')}>Create an account</button></p>
                    </m.form>
                ) : (
                    <m.form key="signup" {...swap} onSubmit={PostData} noValidate className="form">
                        <div className="fl-pair">
                            {field('su-first', 'First name', { name: 'firstName', value: user.firstName, onChange: onSignup, autoComplete: 'given-name' }, errors.firstName)}
                            {field('su-last', 'Last name', { name: 'lastName', value: user.lastName, onChange: onSignup, autoComplete: 'family-name' }, errors.lastName)}
                        </div>
                        {field('su-email', 'Email', { type: 'email', name: 'email', value: user.email, onChange: onSignup, autoComplete: 'email' }, errors.email)}
                        {field('su-phone', 'Phone number', { type: 'tel', inputMode: 'numeric', name: 'phone', value: user.phone, onChange: onSignup, autoComplete: 'tel' }, errors.phone)}
                        <div className="fl-field" data-invalid={!!errors.password}>
                            <label htmlFor="su-pass">Password</label>
                            <PasswordInput id="su-pass" name="password" value={user.password} onChange={onSignup} autoComplete="new-password" maxLength={64} aria-invalid={!!errors.password} aria-describedby={`su-pass-rules${errors.password ? ' su-pass-err' : ''}`} />
                            {errors.password && <span className="fl-error" id="su-pass-err">{errors.password}</span>}
                            <ul className="pw-rules" id="su-pass-rules" aria-label="Your password needs">
                                {PASSWORD_RULES.map((r) => {
                                    const met = user.password !== '' && r.test(user.password);
                                    return (
                                        <li key={r.id} data-met={met}>
                                            <span className="tick" aria-hidden="true">{met ? <FiCheck /> : null}</span>
                                            {r.label}
                                            <span className="sr-only">{met ? ' (done)' : ' (not yet)'}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                        {field('su-cpass', 'Confirm password', { type: 'password', name: 'cpassword', value: user.cpassword, onChange: onSignup, autoComplete: 'new-password' }, errors.cpassword)}
                        <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={busy} busyLabel="Creating your account">
                            Create {S && S.name.toLowerCase()} account
                        </ActionButton>
                        <p className="switch">Already have an account? <button type="button" className="fl-link as-link" onClick={() => switchTo('login')}>Log in</button></p>
                    </m.form>
                )}
            </AnimatePresence>
        </div>
    ));

    const half = (k) => {
        const H = SIDES[k];
        const state = !side ? 'idle' : side === k ? 'open' : 'shut';
        return (
            <section
                key={k}
                className="half"
                data-side={k}
                data-state={state}
                aria-label={H.label}
                // In the two-halves view the whole half is a target; its buttons are the keyboard route.
                onClick={state === 'idle' ? () => choose(k) : undefined}
            >
                <AnimatePresence mode="wait" initial={false}>
                    {state === 'shut' ? (
                        <m.button key="shut" type="button" className="strip" onClick={() => choose(k, 'login')} {...fade(0.32)}>
                            <span className="strip-text">
                                {H.strip} <b>{H.name} log in</b>
                            </span>
                            <FiArrowRight aria-hidden className="strip-arrow" />
                        </m.button>
                    ) : state === 'idle' ? (
                        <m.div key="idle" className="idle" {...fade(0.08)}>
                            {k === 'freelancer' && brand}
                            <div className="idle-body">
                                <PixelArt piece={H.art} className="idle-art" />
                                <h2>{H.title}</h2>
                                <p className="line">{H.line}</p>
                                <div className="idle-actions">
                                    <button type="button" className="fl-btn go" onClick={(e) => { e.stopPropagation(); choose(k, 'login'); }}>
                                        Log in <FiArrowRight aria-hidden />
                                    </button>
                                    <button type="button" className="fl-btn ghost" onClick={(e) => { e.stopPropagation(); choose(k, 'signup'); }}>
                                        Create an account
                                    </button>
                                </div>
                            </div>
                        </m.div>
                    ) : (
                        <m.div key="open" className="open" {...fade(0.26)}>
                            <div className="open-top">
                                {brand}
                                <button type="button" className="back" onClick={() => choose(null)}>
                                    <FiArrowLeft aria-hidden /> Both options
                                </button>
                            </div>
                            <div className="open-body">
                                <div className="pitch">
                                    <h1>{mode === 'login' ? 'Welcome back.' : H.signup}</h1>
                                    <p className="line">{H.line}</p>
                                    <PixelArt piece={H.art} className="open-art" />
                                </div>
                                {forms}
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>
            </section>
        );
    };

    return (
        <Surface>
            <Helmet>
                <title>{S ? `${mode === 'login' ? 'Log in' : 'Sign up'} as a ${S.name.toLowerCase()} – WorkHive` : 'Log in or sign up – WorkHive'}</title>
            </Helmet>
            <Split data-open={side || 'none'}>{ORDER.map(half)}</Split>
            <ToastContainer />
        </Surface>
    );
};

// Content cross-fades: out quickly, in after the halves have mostly finished resizing.
const fade = (delay) => ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.34, ease: [0.23, 1, 0.32, 1], delay } },
    exit: { opacity: 0, transition: { duration: 0.12, ease: [0.55, 0, 1, 0.45] } },
});

const STRIP = '76px';

const Split = styled.div`
  /* the password checklist: each rule ticks as it is met */
  .pw-rules {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 12px;
    font-size: 0.85rem;
    color: var(--fl-ink-3);
  }
  @media (max-width: 380px) {
    .pw-rules {
      grid-template-columns: 1fr;
    }
  }
  .pw-rules li {
    display: flex;
    align-items: center;
    gap: 6px;
    transition: color 0.15s ease;
  }
  .pw-rules .tick {
    flex: none;
    display: inline-grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border: 2px solid var(--fl-line-strong);
    border-radius: 4px;
    font-size: 0.7rem;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .pw-rules li[data-met="true"] {
    color: var(--fl-ink);
  }
  .pw-rules li[data-met="true"] .tick {
    background: var(--fl-clay);
    border-color: var(--fl-clay);
    color: #2b1a06;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
    --resize: 620ms cubic-bezier(0.77, 0, 0.175, 1);
    min-height: 100vh;
    min-height: 100dvh;
    min-height: 100svh;
    display: grid;
    grid-template-columns: 1fr 1fr;
    transition: grid-template-columns var(--resize);

    &[data-open='freelancer'] {
        grid-template-columns: 1fr ${STRIP};
    }
    &[data-open='client'] {
        grid-template-columns: ${STRIP} 1fr;
    }

    /* ---------- the two halves */
    .half {
        position: relative;
        min-width: 0;
        overflow: hidden;
        display: flex;
    }
    .half > * {
        flex: 1;
        min-width: 0;
    }
    .half[data-side='freelancer'] {
        background: var(--fl-deep);
        color: var(--fl-ink);
    }
    .half[data-side='client'] {
        background: var(--fl-client-half);
        color: var(--fl-ink);
    }
    .half[data-state='idle'] {
        cursor: var(--fl-cursor-pointer);
    }
    .half h1,
    .half h2 {
        color: inherit;
    }

    .brand {
        font: 800 1.5rem/1 var(--fl-display);
        letter-spacing: 0;
        color: inherit;
        text-decoration: none;
    }
    .half[data-side='freelancer'] .brand b {
        color: var(--fl-wordmark);
    }
    .half[data-side='client'] .brand b {
        color: var(--fl-wordmark);
    }
    .line {
        max-width: 38ch;
        margin: 18px 0 0;
        font-size: 1.12rem;
        line-height: 1.55;
    }
    /* supporting text is tinted from each half's own foreground, never faded */
    .half[data-side='freelancer'] .line {
        color: var(--fl-ink-2);
    }
    .half[data-side='client'] .line {
        color: var(--fl-client-line);
    }

    /* ---------- both halves showing */
    .idle {
        display: flex;
        flex-direction: column;
        padding: 40px clamp(28px, 4.5vw, 72px) 56px;
    }
    .half[data-side='client'] .idle {
        padding-top: calc(40px + 1.5rem);
    }
    .idle-body {
        margin: auto 0;
        padding-top: 32px;
    }
    .idle-art {
        width: min(100%, 400px);
        margin-bottom: 36px;
        transition: transform 420ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .half[data-state='idle']:hover .idle-art {
        transform: translateY(-6px) rotate(-1deg);
    }
    .idle h2 {
        margin: 0;
        max-width: 11ch;
        font: 800 clamp(2.6rem, 4.6vw, 4.8rem) / 0.95 var(--fl-display);
        letter-spacing: 0;
    }
    .idle-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 32px;
    }
    .go,
    .ghost {
        height: 52px;
        padding: 0 24px;
        font-size: 1rem;
    }
    .go svg {
        transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .half[data-state='idle']:hover .go svg {
        transform: translateX(4px);
    }
    .half .go {
        margin-bottom: 4px;
        background: var(--fl-clay);
        box-shadow: var(--fl-bevel);
        color: var(--fl-on-lantern);
        font-family: var(--fl-display);
        font-weight: 600;
    }
    .half .go:hover {
        background: var(--fl-clay-strong);
        color: var(--fl-on-lantern);
    }
    .ghost {
        background: transparent;
        color: inherit;
        box-shadow: inset 0 0 0 2px var(--fl-ghost-line);
    }
    .ghost:hover {
        background: var(--fl-ghost-hover);
    }
    .go:active {
        transform: translateY(4px);
        box-shadow: 0 0 0 var(--fl-clay-edge);
    }
    .ghost:active {
        transform: scale(0.97);
    }
    .half:focus-visible,
    .go:focus-visible,
    .ghost:focus-visible,
    .strip:focus-visible,
    .back:focus-visible {
        outline: 3px solid currentColor;
        outline-offset: 3px;
    }

    /* ---------- one half open */
    .open {
        display: flex;
        flex-direction: column;
        padding: 32px clamp(24px, 4vw, 64px) 48px;
    }
    .open-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }
    .back {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 40px;
        padding: 0 16px;
        border: 0;
        border-radius: 999px;
        background: rgba(127, 127, 127, 0.18);
        color: inherit;
        font: 600 0.92rem/1 var(--fl-font);
        cursor: var(--fl-cursor-pointer);
        transition: background-color 180ms var(--fl-ease), transform 180ms var(--fl-ease);
    }
    .back:hover {
        background: rgba(127, 127, 127, 0.28);
    }
    .back:active {
        transform: scale(0.97);
    }
    .open-body {
        flex: 1;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 460px);
        align-items: center;
        gap: clamp(32px, 5vw, 88px);
        padding-top: 32px;
    }
    .pitch h1 {
        margin: 0;
        font: 800 clamp(2.8rem, 5vw, 5.4rem) / 0.94 var(--fl-display);
        letter-spacing: 0;
    }
    .open-art {
        width: min(100%, 380px);
        margin-top: 36px;
    }
    .card {
        padding: 32px 32px 28px;
        border-radius: 28px;
        background: var(--fl-surface);
        color: var(--fl-ink);
        box-shadow: 0 30px 60px -36px rgba(0, 0, 0, 0.55);
    }

    /* the folded half: a slim strip that switches sides */
    .strip {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 18px;
        width: 100%;
        padding: 24px 0;
        border: 0;
        background: none;
        color: inherit;
        cursor: var(--fl-cursor-pointer);
        font: 500 1rem/1 var(--fl-font);
        transition: background-color 180ms var(--fl-ease);
    }
    .strip:hover {
        background: rgba(127, 127, 127, 0.14);
    }
    .strip-text {
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        white-space: nowrap;
    }
    .strip-text b {
        font-weight: 800;
    }
    .strip-arrow {
        transition: transform 200ms var(--fl-ease);
    }
    .half[data-side='freelancer'] .strip-arrow {
        transform: rotate(180deg);
    }
    .strip:hover .strip-arrow {
        transform: translateX(3px);
    }
    .half[data-side='freelancer'] .strip:hover .strip-arrow {
        transform: rotate(180deg) translateX(3px);
    }

    /* ---------- the form card */
    .tabs {
        display: flex;
        gap: 28px;
        margin-bottom: 24px;
        border-bottom: 2px solid var(--fl-line);
    }
    .tabs button {
        position: relative;
        padding: 0 0 12px;
        margin-bottom: -2px;
        border: 0;
        background: none;
        font: 800 1.35rem/1 var(--fl-display);
        letter-spacing: 0;
        color: var(--fl-ink-3);
        cursor: var(--fl-cursor-pointer);
        transition: color 180ms var(--fl-ease);
    }
    .tabs button:hover {
        color: var(--fl-ink-2);
    }
    .tabs button[aria-selected='true'] {
        color: var(--fl-ink);
    }
    .tab-ink {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 3px;
        border-radius: 3px;
        background: var(--fl-ink);
    }
    .fl-notice {
        margin: 0 0 18px;
    }
    .form {
        display: grid;
        gap: 18px;
    }
    .fl-pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: start;
        gap: 16px;
    }
    .full {
        width: 100%;
        margin-top: 6px;
    }
    .switch {
        margin: 0;
        color: var(--fl-ink-2);
    }
    .confirm-step h2 {
        margin: 0;
        font: 800 1.6rem/1.1 var(--fl-display);
        letter-spacing: 0;
    }
    .forgot {
        margin: -6px 0 0;
        text-align: right;
        font-size: 0.9rem;
    }
    .confirm-lede {
        margin: 10px 0 0;
        color: var(--fl-ink-2);
        line-height: 1.5;
    }
    .confirm-lede b {
        color: var(--fl-ink);
        overflow-wrap: break-word;
    }
    .code-input {
        font: 700 1.9rem/1 var(--fl-font);
        letter-spacing: 0.45em;
        text-align: center;
        font-variant-numeric: tabular-nums;
        padding-left: 0.45em;
    }
    .code-input::placeholder {
        color: var(--fl-line-strong);
    }
    .confirm-links {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 12px;
    }
    .as-link:disabled {
        color: var(--fl-ink-3);
        text-decoration: none;
        cursor: default;
    }
    .as-link {
        border: 0;
        background: none;
        padding: 0;
        font: inherit;
        cursor: var(--fl-cursor-pointer);
    }

    /* ---------- tablets: the open half stacks its pitch over the form */
    @media (max-width: 1100px) {
        .open-body {
            grid-template-columns: 1fr;
            align-items: start;
            max-width: 560px;
        }
        .open-art {
            display: none;
        }
        .pitch h1 {
            font-size: clamp(2.4rem, 6vw, 3.6rem);
        }
    }

    /* ---------- phones: the halves stack, freelancers on top */
    @media (max-width: 760px) {
        grid-template-columns: 1fr;
        grid-template-rows: 1fr 1fr;
        transition: grid-template-rows var(--resize);
        &[data-open='freelancer'],
        &[data-open='client'] {
            grid-template-columns: 1fr;
        }
        &[data-open='freelancer'] {
            grid-template-rows: 1fr 64px;
        }
        &[data-open='client'] {
            grid-template-rows: 64px 1fr;
        }
        .idle {
            padding: 24px 20px 32px;
        }
        .half[data-side='client'] .idle {
            padding-top: 28px;
        }
        .idle-body {
            padding-top: 20px;
        }
        .idle-art {
            width: 150px;
            margin-bottom: 20px;
        }
        .idle h2 {
            font-size: clamp(2.1rem, 9vw, 2.8rem);
        }
        .line {
            font-size: 1rem;
            margin-top: 12px;
        }
        .idle-actions {
            margin-top: 22px;
        }
        .go,
        .ghost {
            height: 48px;
            padding: 0 20px;
        }
        .open {
            padding: 20px 16px 32px;
        }
        .open-body {
            padding-top: 20px;
            gap: 24px;
        }
        .pitch .line {
            display: none;
        }
        .card {
            padding: 24px 18px 22px;
            border-radius: 22px;
        }
        .strip {
            flex-direction: row;
            padding: 0 20px;
        }
        .strip-text {
            writing-mode: horizontal-tb;
            transform: none;
        }
        .half[data-side='freelancer'] .strip-arrow {
            transform: none;
        }
        .half[data-side='freelancer'] .strip:hover .strip-arrow {
            transform: translateX(3px);
        }
    }
    @media (max-width: 420px) {
        .fl-pair {
            grid-template-columns: 1fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        transition: none !important;
        .idle-art,
        .go svg,
        .strip-arrow {
            transition: none;
        }
    }
`;

export default Login;
