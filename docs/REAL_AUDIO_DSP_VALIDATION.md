# Real Audio DSP Pipeline — Build #166 follow-up

## Baseline inspected

Base branch: `feat/mbc-10-band-integration`  
Base commit: `6a67c04a8e1a11d7e706f015a2adf14be145251f`  
Working branch: `feat/real-audio-dsp-pipeline`

## What the existing code actually does

1. **Android capture request:** `AudioDspPlugin.startSystemCapture()` checks Android API 29+, requests RECORD_AUDIO if needed, then launches the system MediaProjection consent activity. This is a user-consent flow; Android does not permit silent first-time capture.
2. **Capture:** after consent, the plugin creates `AudioPlaybackCaptureConfiguration` for MEDIA/GAME/UNKNOWN usages, then a 48 kHz stereo PCM16 `AudioRecord`. A foreground `PlaybackCaptureService` is started before AudioRecord.
3. **PCM bridge:** native AudioRecord reads PCM16, calculates RMS / silence state, and emits Base64 PCM chunks as `systemAudioPcm`.
4. **Web Audio input:** `AudioDspEngine` decodes PCM16 to float samples, pushes them into a bounded stereo ring buffer, resamples to the AudioContext rate, and feeds a ScriptProcessorNode into the existing DSP input graph.
5. **DSP graph:** the existing Web Audio graph contains the 30-band L/R EQ, parametric/tone/bass filters, stereo width, FX bus, MBC processor and dynamics limiter. Analyser nodes are wired into the same graph for input/output metering.

These are code-path findings, not proof of end-to-end audible processing on a physical phone.

## Important platform limitation: duplicate audio

AudioPlaybackCapture is a **copy** of another app's playback. It does not take exclusive ownership of that app's output and does not provide a supported API to mute or reroute the source app. Therefore, monitoring the processed copy while YouTube continues playing normally can produce doubled / echo-like audio.

For safety, this branch defaults system capture to **Analysis** (no processed copy sent to the speaker). The user can select **Monitor** only when the original source has been independently muted or routed away. Whether source muting also affects the captured PCM must be verified on the actual device. If the source cannot be muted independently without silencing capture, use a separate playback device / external USB or line input, or integrate playback that the TK app itself owns. There is no reliable app-side API to force-mute arbitrary YouTube playback.

## What cannot be known without device testing

- Whether the exact YouTube stream/content permits capture. Apps can opt out of playback capture; protected/DRM content may be silent. MediaSession metadata is not proof of PCM.
- Whether a specific third-party app supplies non-zero PCM.
- Whether the Galaxy S22 Ultra audio route and Android build allow stable long-running capture.
- Whether monitor output is free of acoustic/electrical feedback on the selected route.
- Whether the physical device's output latency and buffer scheduling are acceptable.

## Added diagnostics

Filter Logcat by `AudioDspPlugin` and browser console by `[TK-AUDIO]`.

- Native: `CAPTURE_START_REQUEST` proves request entered; `PCM_READ` proves AudioRecord returned frames and reports bytes/RMS/silence.
- JS: `native capture status` reports native status events.
- JS: `PCM->ring` proves decoded PCM reached the ring buffer and reports RMS/peak/queued frames.
- JS: `ring->WebAudio` reports ScriptProcessor output peak, queue depth, underruns and AudioContext state.

A successful Build or an active MediaSession does not prove that PCM is non-silent or that audio is audible after DSP.

## Galaxy S22 Ultra validation procedure

1. Install the debug APK from the workflow artifact. Confirm app opens and note Android version.
2. Open TK EQ-Master, open the system-audio capture control, grant RECORD_AUDIO if Android asks, then accept the Android screen/audio capture consent dialog.
3. Start an ordinary, non-protected YouTube audio/video stream. Keep the screen awake for the first test.
4. Confirm native logs show `CAPTURE_START_REQUEST`, then `PCM_READ`. If only zero PCM is reported, check the status for `blocked_by_app`; try a second ordinary media app. Do not treat the YouTube title in MediaSession as capture success.
5. Confirm `[TK-AUDIO] PCM->ring` reports a non-zero RMS/peak and increasing chunk count. If native PCM is non-zero but this log is absent, inspect the Capacitor event/session ID-generation match.
6. Confirm `[TK-AUDIO] ring->WebAudio` has non-zero peak and that underrun count is not continuously rising. If ring values are non-zero but output peak stays zero, inspect ScriptProcessor / AudioContext state and graph connections.
7. In Analysis mode, verify input/RTA/VU meters respond to the captured signal without playing a second copy.
8. For audible processed output, switch to Monitor only after arranging a source route that avoids simultaneous original and processed playback. Compare a neutral setting with one moderate EQ change (e.g. +3 dB at one band), then restore flat. Stop immediately if feedback, loud noise or clipping occurs.
9. Repeat with a second app. Record the app name, whether PCM is non-zero, RMS/peak, underruns, output route and whether Monitor is audible.
10. Stop capture from TK EQ-Master and confirm foreground notification disappears and logs stop.

## Acceptance checklist

- [ ] Android consent granted and foreground capture service started.
- [ ] Non-zero PCM confirmed from AudioRecord.
- [ ] Same session/generation PCM reaches the JS ring buffer.
- [ ] Processed Web Audio output peak is non-zero.
- [ ] VU/RTA respond to the actual input signal.
- [ ] EQ/Bass/FX/Preset A/B test changes the processed signal audibly.
- [ ] Limiter prevents sustained output above full scale without pumping or crackle.
- [ ] No duplicate source/monitor audio, feedback or recurring underruns.
- [ ] Repeated on more than one source app and on Galaxy S22 Ultra.

Status at branch creation: source inspected and diagnostic instrumentation added; **physical-device acceptance checklist is not yet run**.
