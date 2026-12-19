package com.mixer360pro.audio;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

public class NotificationMediaService extends NotificationListenerService {
    private static volatile boolean listenerConnected = false;

    public static boolean isListenerConnected() {
        return listenerConnected;
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        listenerConnected = true;
    }

    @Override
    public void onListenerDisconnected() {
        listenerConnected = false;
        super.onListenerDisconnected();
        // Ask Android to reconnect the listener when the system disconnects it.
        requestRebind(new android.content.ComponentName(this, NotificationMediaService.class));
    }

    @Override
    public void onDestroy() {
        listenerConnected = false;
        super.onDestroy();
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
