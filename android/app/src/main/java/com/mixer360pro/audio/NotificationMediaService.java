package com.mixer360pro.audio;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

public class NotificationMediaService extends NotificationListenerService {
    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        // Active media sessions are queried through MediaSessionManager in AudioDspPlugin.
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        // No-op
    }
}
