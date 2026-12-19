package com.mixer360pro.audio;

import android.content.ComponentName;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class NotificationMediaService extends NotificationListenerService {
    private static final String TAG = "TKMediaListener";
    private static volatile boolean listenerConnected = false;
    private static volatile List<MediaController> activeControllers = Collections.emptyList();
    private MediaSessionManager mediaSessionManager;
    private MediaSessionManager.OnActiveSessionsChangedListener sessionsChangedListener;

    public static boolean isListenerConnected() {
        return listenerConnected;
    }

    public static List<MediaController> getActiveControllers() {
        return new ArrayList<>(activeControllers);
    }

    private void refreshActiveSessions() {
        try {
            if (mediaSessionManager == null) {
                mediaSessionManager = (MediaSessionManager) getSystemService(MEDIA_SESSION_SERVICE);
            }
            if (mediaSessionManager == null) return;
            List<MediaController> current = mediaSessionManager.getActiveSessions(
                new ComponentName(this, NotificationMediaService.class)
            );
            activeControllers = current == null
                ? Collections.emptyList()
                : Collections.unmodifiableList(new ArrayList<>(current));
        } catch (SecurityException e) {
            Log.w(TAG, "Unable to refresh active media sessions", e);
        } catch (Exception e) {
            Log.e(TAG, "Media session refresh failed", e);
        }
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        listenerConnected = true;
        try {
            mediaSessionManager = (MediaSessionManager) getSystemService(MEDIA_SESSION_SERVICE);
            if (mediaSessionManager != null) {
                sessionsChangedListener = controllers -> activeControllers = controllers == null
                    ? Collections.emptyList()
                    : Collections.unmodifiableList(new ArrayList<>(controllers));
                mediaSessionManager.addOnActiveSessionsChangedListener(
                    sessionsChangedListener,
                    new ComponentName(this, NotificationMediaService.class)
                );
            }
            refreshActiveSessions();
        } catch (Exception e) {
            Log.e(TAG, "Unable to register active-session listener", e);
        }
    }

    @Override
    public void onListenerDisconnected() {
        listenerConnected = false;
        try {
            if (mediaSessionManager != null && sessionsChangedListener != null) {
                mediaSessionManager.removeOnActiveSessionsChangedListener(sessionsChangedListener);
            }
        } catch (Exception e) {
            Log.w(TAG, "Unable to unregister active-session listener", e);
        }
        sessionsChangedListener = null;
        activeControllers = Collections.emptyList();
        super.onListenerDisconnected();
        requestRebind(new ComponentName(this, NotificationMediaService.class));
    }

    @Override
    public void onDestroy() {
        listenerConnected = false;
        try {
            if (mediaSessionManager != null && sessionsChangedListener != null) {
                mediaSessionManager.removeOnActiveSessionsChangedListener(sessionsChangedListener);
            }
        } catch (Exception ignored) { }
        sessionsChangedListener = null;
        activeControllers = Collections.emptyList();
        super.onDestroy();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        // Media metadata and playback state are sourced from MediaSessionManager.
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        // No-op
    }
}
