import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

function getFirebaseAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawKey) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_KEY environment variable.');
  }

  let serviceAccount;
  try {
    serviceAccount = typeof rawKey === 'string' ? JSON.parse(rawKey) : rawKey;
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.');
  }

  if (typeof serviceAccount.private_key === 'string') {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
  }

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const bodyData = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { userId, orderId, docId, beforeStatus, newStatus } = bodyData;

    if (!userId || !newStatus) {
      return res.status(400).json({ error: 'userId and newStatus are required.' });
    }

    if (beforeStatus && beforeStatus === newStatus) {
      return res.status(200).json({ skipped: true, reason: 'Status unchanged.' });
    }

    const app = getFirebaseAdminApp();
    const db = getFirestore(app);
    const messaging = getMessaging(app);

    // Fetch the latest user document on every status update to get the freshest fcmToken
    const userSnap = await db.collection('users').doc(userId).get();
    if (!userSnap.exists) {
      return res.status(200).json({ skipped: true, reason: 'User document not found.' });
    }

    const userData = userSnap.data() || {};
    if (userData.notificationsEnabled === false) {
      return res.status(200).json({ skipped: true, reason: 'User notifications disabled.' });
    }

    const fcmToken = typeof userData.fcmToken === 'string' ? userData.fcmToken.trim() : '';
    if (!fcmToken) {
      return res.status(200).json({ skipped: true, reason: 'No fcmToken registered for user.' });
    }

    const displayOrderId = String(orderId || docId || 'Order');
    const title = `Order ${displayOrderId} Updated`;
    const messageBody = beforeStatus
      ? `Status changed from ${beforeStatus} to ${newStatus}`
      : `Your order status is now ${newStatus}`;

    const messageId = await messaging.send({
      token: fcmToken,
      notification: {
        title,
        body: messageBody,
      },
      data: {
        route: '/orders',
        orderId: displayOrderId,
        status: String(newStatus),
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'aquapure_alerts',
          sound: 'default',
        },
      },
    });

    return res.status(200).json({ ok: true, messageId });
  } catch (err) {
    console.error('send-order-push error:', err);
    const errCode = err?.code || err?.errorInfo?.code || '';
    if (
      errCode === 'messaging/registration-token-not-registered' ||
      errCode === 'messaging/invalid-registration-token'
    ) {
      return res.status(200).json({ skipped: true, reason: 'Stale or invalid FCM token.' });
    }
    return res.status(500).json({ error: err?.message || 'Failed to send push notification.' });
  }
}
