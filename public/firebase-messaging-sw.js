/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBtWWfKING6DuWTBxUq2LA9ziVPu8xmKiE',
  authDomain: 'aquapure-app-fb6dc.firebaseapp.com',
  projectId: 'aquapure-app-fb6dc',
  storageBucket: 'aquapure-app-fb6dc.firebasestorage.app',
  messagingSenderId: '925044873938',
  appId: '1:925044873938:web:0b6b3d807ede5f18d2ab0b',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload?.notification?.title || 'AquaPure Update';
  const body = payload?.notification?.body || 'You have a new AquaPure notification.';

  self.registration.showNotification(title, {
    body,
  });
});
