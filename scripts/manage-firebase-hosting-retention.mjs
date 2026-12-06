import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const SITE_ID = process.env.FIREBASE_HOSTING_SITE_ID || 'scholyn-49ea2';
const LIVE_RETAINED = Number.parseInt(process.env.FIREBASE_LIVE_RETAINED_RELEASES || '1', 10);
const PREVIEW_RETAINED = Number.parseInt(process.env.FIREBASE_PREVIEW_RETAINED_RELEASES || '1', 10);
const API_ROOT = 'https://firebasehosting.googleapis.com/v1beta1';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.hosting';

function requireRetentionValue(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new Error(`${label} must be an integer between 1 and 100.`);
  }
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function readServiceAccount() {
  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentialPath) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS is required.');
  }

  const serviceAccount = JSON.parse(await fs.readFile(credentialPath, 'utf8'));
  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error('Firebase service account is missing client_email or private_key.');
  }
  return serviceAccount;
}

async function mintAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600
  }));
  const unsignedJwt = `${header}.${claims}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsignedJwt), serviceAccount.private_key).toString('base64url');
  const assertion = `${unsignedJwt}.${signature}`;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });

  const payload = await response.json();
  if (!response.ok || !payload.access_token) {
    throw new Error(`Unable to mint Firebase access token (${response.status}): ${JSON.stringify(payload)}`);
  }
  return payload.access_token;
}

async function firebaseRequest(accessToken, path, options = {}) {
  const response = await fetch(`${API_ROOT}/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new Error(`Firebase Hosting API ${options.method || 'GET'} ${path} failed (${response.status}): ${typeof payload === 'string' ? payload : JSON.stringify(payload)}`);
  }
  return payload;
}

async function listChannels(accessToken) {
  const channels = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({ pageSize: '100' });
    if (pageToken) query.set('pageToken', pageToken);
    const payload = await firebaseRequest(accessToken, `sites/${SITE_ID}/channels?${query}`);
    channels.push(...(payload?.channels || []));
    pageToken = payload?.nextPageToken || '';
  } while (pageToken);
  return channels;
}

async function setRetention(accessToken, channel, retainedReleaseCount) {
  if (channel.retainedReleaseCount === retainedReleaseCount) {
    console.log(`${channel.name}: already retaining ${retainedReleaseCount} previous release(s).`);
    return false;
  }

  const query = new URLSearchParams({ updateMask: 'retainedReleaseCount' });
  await firebaseRequest(accessToken, `${channel.name}?${query}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name: channel.name,
      retainedReleaseCount
    })
  });
  console.log(`${channel.name}: retention ${channel.retainedReleaseCount ?? 'default'} -> ${retainedReleaseCount}.`);
  return true;
}

async function main() {
  requireRetentionValue(LIVE_RETAINED, 'FIREBASE_LIVE_RETAINED_RELEASES');
  requireRetentionValue(PREVIEW_RETAINED, 'FIREBASE_PREVIEW_RETAINED_RELEASES');

  const serviceAccount = await readServiceAccount();
  const accessToken = await mintAccessToken(serviceAccount);
  const channels = await listChannels(accessToken);

  if (!channels.length) {
    throw new Error(`No Firebase Hosting channels found for site ${SITE_ID}.`);
  }

  let changed = 0;
  for (const channel of channels) {
    const channelId = channel.name?.split('/').pop();
    const target = channelId === 'live' ? LIVE_RETAINED : PREVIEW_RETAINED;
    if (await setRetention(accessToken, channel, target)) changed += 1;
  }

  console.log(`Firebase Hosting retention maintenance complete for ${channels.length} channel(s); ${changed} channel(s) updated.`);
  console.log('No channel was deleted and the current live release was not modified. Releases above the new retention limit are handled by Firebase cleanup.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
