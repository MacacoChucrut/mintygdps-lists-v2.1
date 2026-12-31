import { SUPABASE_URL, SUPABASE_KEY } from './supabase-config.js';

// Sessions are kept in localStorage, so they survive closing the browser
const pending = {};

export function readSession(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

export function saveSession(key, data) {
    localStorage.setItem(key, JSON.stringify({
        access: data.access_token,
        refresh: data.refresh_token,
        expires: Date.now() + data.expires_in * 1000,
        userId: data.user.id,
    }));
}

async function renew(key, session) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refresh }),
    });
    if (res.status === 400 || res.status === 401) {
        localStorage.removeItem(key);
        return null;
    }
    if (!res.ok) throw new Error('Could not renew the session.');
    const data = await res.json();
    saveSession(key, data);
    return data.access_token;
}

// Access tokens expire, so renew them shortly before that happens
export async function getToken(key) {
    const session = readSession(key);
    if (!session) return null;
    if (Date.now() < session.expires - 60000) return session.access;
    pending[key] ??= renew(key, session).finally(() => delete pending[key]);
    return pending[key];
}

export function endSession(key) {
    const session = readSession(key);
    localStorage.removeItem(key);
    if (session) {
        fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, {
            method: 'POST',
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access}` },
        }).catch(() => {});
    }
}
