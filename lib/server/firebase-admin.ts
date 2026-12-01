import { getAuth } from 'firebase-admin/auth';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function getApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured.');
  }

  return getApps()[0] ?? initializeApp({
    credential: applicationDefault(),
    projectId,
  });
}

export function getFirebaseAuth() {
  return getAuth(getApp());
}

export function getFirebaseFirestore() {
  return getFirestore(getApp());
}
