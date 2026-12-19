import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  checkNotificationPermissionStatus,
  enablePushNotifications,
  getNotificationsEnabled,
  setNotificationsPreference,
} from '../utils/notifications';

export default function PushAlertButton() {
  const { currentUser, userProfile } = useAuth();
  const [enabling, setEnabling] = useState(false);
  const [permission, setPermission] = useState('default');
  const [enabled, setEnabled] = useState(() => getNotificationsEnabled(userProfile));

  useEffect(() => {
    setEnabled(getNotificationsEnabled(userProfile));
  }, [userProfile]);

  useEffect(() => {
    let active = true;
    const syncState = async (e) => {
      const perm = await checkNotificationPermissionStatus();
      if (!active) return;
      setPermission(perm);
      if (typeof e?.detail?.enabled === 'boolean') {
        setEnabled(e.detail.enabled);
      } else {
        setEnabled(getNotificationsEnabled(userProfile));
      }
    };

    syncState();
    window.addEventListener('aquapure:notif-pref', syncState);
    return () => {
      active = false;
      window.removeEventListener('aquapure:notif-pref', syncState);
    };
  }, [userProfile]);

  // Hide only when notificationsEnabled is true AND device/browser permission is granted
  if (enabled && permission === 'granted') {
    return null;
  }

  const handleEnable = async () => {
    setEnabling(true);
    try {
      const result = await enablePushNotifications(currentUser);
      const nextPermission = await checkNotificationPermissionStatus();
      setPermission(nextPermission);

      if (result.ok) {
        await setNotificationsPreference(currentUser, true);
        setEnabled(true);
        window.dispatchEvent(
          new CustomEvent('aquapure:toast', {
            detail: {
              title: 'Push Alerts ON',
              body: result.message,
            },
          })
        );
      } else {
        window.dispatchEvent(
          new CustomEvent('aquapure:toast', {
            detail: {
              title: 'Notifications Blocked',
              body: result.reason,
            },
          })
        );
      }
    } finally {
      setEnabling(false);
    }
  };

  return (
    <button
      type="button"
      className="icon-btn"
      onClick={handleEnable}
      disabled={enabling}
      aria-label="Enable push notifications"
      title="Enable push notifications"
    >
      <Bell size={18} />
    </button>
  );
}
