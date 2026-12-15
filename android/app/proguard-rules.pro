# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Keep Capacitor custom plugin methods and NotificationListenerService for R8 release builds
-keep class com.mixer360pro.audio.AudioDspPlugin { *; }
-keep class com.mixer360pro.audio.NotificationMediaService { *; }
