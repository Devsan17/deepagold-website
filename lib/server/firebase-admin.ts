import { getAuth } from 'firebase-admin/auth';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function getCredential() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountJson) return applicationDefault();

  try {
    const serviceAccount: unknown = JSON.parse(serviceAccountJson);
    if (!serviceAccount || typeof serviceAccount !== 'object' || Array.isArray(serviceAccount)) {
      throw new Error('Expected a service account object.');
    }
    return cert(serviceAccount);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid Firebase service account credentials.');
  }
}

function getApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured.');
  }

  return getApps()[0] ?? initializeApp({
    credential: getCredential(),
    projectId,
  });
}

export function getFirebaseAuth() {
  return getAuth(getApp());
}

export function getFirebaseFirestore() {
  return getFirestore(getApp());
}
