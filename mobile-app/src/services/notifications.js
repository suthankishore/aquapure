import emailjs from '@emailjs/browser';
import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import { sendOrderSMS } from '../utils/sms';

export async function sendOrderNotifications(orderData) {
  const results = {
    email: { ok: false, skipped: false },
    sms: { ok: false, skipped: false },
    push: { ok: false, skipped: false },
  };

  // 1. EmailJS Confirmation
  try {
    const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

    if (serviceId && templateId && publicKey && orderData.userEmail) {
      const emailPrefix = orderData.userEmail.split('@')[0] || 'Customer';
      const resolvedUserName = orderData.displayName || orderData.userName || emailPrefix;
      const resolvedOrderId = orderData.firestoreOrderId || orderData.orderId;
      const resolvedTotal = orderData.total ?? orderData.totalAmount;

      await emailjs.send(
        serviceId,
        templateId,
        {
          to_email: orderData.userEmail,
          user_name: resolvedUserName,
          order_id: resolvedOrderId,
          payment_id: orderData.paymentId || '',
          total: resolvedTotal,
          address: orderData.address || '',
          customer_name: resolvedUserName,
          total_amount: `Rs.${resolvedTotal}`,
        },
        publicKey
      );
      results.email.ok = true;
    } else {
      results.email.skipped = true;
    }
  } catch (err) {
    console.warn('EmailJS notification failed safely:', err);
  }

  // 2. TextBee SMS POST
  results.sms = await sendOrderSMS({
    phone: orderData.userPhone,
    orderId: orderData.firestoreOrderId || orderData.orderId,
    total: orderData.total ?? orderData.totalAmount,
  });

  // 3. Browser / Capacitor Local Push Notification
  try {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      let permission = Notification.permission;
      if (permission === 'default') {
        permission = await Notification.requestPermission();
      }
      if (permission === 'granted') {
        new Notification('AquaPure Order Confirmed', {
          body: `Order Confirmed: ${orderData.orderId} (Rs.${orderData.totalAmount})`,
        });
        results.push.ok = true;
      } else {
        results.push.skipped = true;
      }
    } else {
      results.push.skipped = true;
    }
  } catch (err) {
    console.warn('Push notification failed safely:', err);
  }

  return results;
}

export async function finalizeAndSaveOrder({
  userProfile,
  currentUser,
  items,
  totalAmount,
  address,
  lat,
  lng,
  paymentId,
  userRole,
  referralCodeUsed = null,
  referrerUid = null,
  discountAmount = 0,
  serviceCreditUsed = 0,
}) {
  const orderId = `ORD-${Date.now()}`;
  const resolvedRole = userRole || userProfile?.role || 'Customer';
  const numericTotal = Number(totalAmount);
  const numericDiscount = Number(discountAmount || 0);
  const numericCreditUsed = Math.max(0, Number(serviceCreditUsed || 0));

  const orderPayload = {
    orderId,
    userId: currentUser.uid,
    userName: userProfile?.name || currentUser.email,
    userEmail: userProfile?.email || currentUser.email,
    userPhone: userProfile?.phone || '',
    role: resolvedRole,
    userRole: resolvedRole,
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      qty: item.qty,
      price: item.price,
      imageUrl: item.imageUrl,
    })),
    total: numericTotal,
    totalAmount: numericTotal,
    discountAmount: numericDiscount,
    serviceCreditUsed: numericCreditUsed,
    referralCodeUsed: numericDiscount > 0 ? referralCodeUsed : null,
    referrerUid: numericDiscount > 0 ? referrerUid : null,
    address: address.trim(),
    lat: Number(lat),
    lng: Number(lng),
    paymentId,
    paymentStatus: 'Paid',
    paymentMode: 'Razorpay Test (Simulated)',
    status: 'Pending',
    createdAt: serverTimestamp(),
  };

  const firestoreOrderId = orderId;
  if (isFirebaseConfigured) {
    await setDoc(doc(db, 'orders', orderId), orderPayload);

    // Update buyer's one-time referral flag and/or redeemed serviceCredit
    const buyerUpdates = {};
    if (numericDiscount > 0 && referralCodeUsed) {
      buyerUpdates.hasUsedReferral = true;
    }
    if (numericCreditUsed > 0) {
      buyerUpdates.serviceCredit = increment(-numericCreditUsed);
    }
    if (Object.keys(buyerUpdates).length > 0) {
      try {
        await setDoc(doc(db, 'users', currentUser.uid), buyerUpdates, { merge: true });
      } catch (err) {
        console.warn('Could not update buyer referral/credit fields:', err);
      }
    }

    // Credit referrer for sharing their code
    if (referrerUid && numericDiscount > 0 && referrerUid !== currentUser.uid) {
      try {
        await updateDoc(doc(db, 'users', referrerUid), {
          serviceCredit: increment(numericDiscount),
          referralCount: increment(1),
        });
      } catch (err) {
        console.warn('Could not update referrer serviceCredit:', err);
      }
    }
  }

  const notificationResults = await sendOrderNotifications({
    ...orderPayload,
    firestoreOrderId,
    displayName: currentUser.displayName || userProfile?.name || '',
  });

  return {
    ...orderPayload,
    firestoreOrderId,
    emailSent: Boolean(notificationResults?.email?.ok),
    smsSent: Boolean(notificationResults?.sms?.ok),
    smsPhone: notificationResults?.sms?.phone || '',
  };
}

export function openRazorpayCheckout({
  amountInRupees,
  userProfile,
  currentUser,
  description,
  onSuccess,
  onError,
}) {
  const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
  const isPlaceholder = !razorpayKey || razorpayKey === 'rzp_test_xxxxxxxxxxxxx';

  if (isPlaceholder || typeof window.Razorpay !== 'function') {
    // Safe Test Mode simulation fallback when Razorpay key is not yet configured in .env
    const simulatedPaymentId = `pay_test_${Date.now()}`;
    onSuccess(simulatedPaymentId);
    return;
  }

  const options = {
    key: razorpayKey,
    amount: Math.round(Number(amountInRupees) * 100),
    currency: 'INR',
    name: 'AquaPure',
    description: description || 'Water Purifier Order Payment',
    prefill: {
      name: userProfile?.name || '',
      email: userProfile?.email || currentUser?.email || '',
      contact: userProfile?.phone || '',
    },
    theme: {
      color: '#0284c7',
    },
    handler(response) {
      onSuccess(response.razorpay_payment_id || `pay_test_${Date.now()}`);
    },
    modal: {
      ondismiss() {
        if (onError) onError(new Error('Payment cancelled by user.'));
      },
    },
  };

  try {
    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      if (onError) {
        onError(new Error(resp?.error?.description || 'Razorpay payment failed.'));
      }
    });
    rzp.open();
  } catch (err) {
    if (onError) onError(err);
  }
}
