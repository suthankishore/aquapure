import React, { useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { enablePushNotifications } from '../utils/notifications';

export default function PushAlertButton({ variant = 'compact' }) {
  const { currentUser } = useAuth();
  const [enabling, setEnabling] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  const handleEnable = async () => {
    setEnabling(true);
    try {
      const result = await enablePushNotifications(currentUser);
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPermission(Notification.permission);
      }
      window.dispatchEvent(
        new CustomEvent('aquapure:toast', {
          detail: {
            title: result.ok ? 'Push Alerts Active' : 'Push Alerts Blocked',
            body: result.ok ? result.message : result.reason,
          },
        })
      );
    } finally {
      setEnabling(false);
    }
  };

  const isGranted = permission === 'granted';

  if (variant === 'full') {
    return (
      <button
        type="button"
        className={`btn ${isGranted ? 'btn-secondary' : 'btn-primary'} btn-sm`}
        onClick={handleEnable}
        disabled={enabling}
      >
        {isGranted ? <BellRing size={16} color="var(--success)" /> : <Bell size={16} />}
        {enabling ? 'Enabling...' : isGranted ? 'Alerts Enabled' : 'Enable Push Alerts'}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`btn ${isGranted ? 'btn-secondary' : 'btn-primary'} btn-sm`}
      onClick={handleEnable}
      disabled={enabling}
      title={isGranted ? 'Refresh push alert token' : 'Enable browser push alerts'}
    >
      {isGranted ? <BellRing size={15} color="var(--success)" /> : <Bell size={15} />}
      <span>{enabling ? 'Enabling...' : isGranted ? 'Alerts On' : 'Enable Push Alerts'}</span>
    </button>
  );
}
