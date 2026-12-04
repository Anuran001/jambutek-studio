# Transfer verification

Verified on Windows with Node 24, Chrome headless and Emscripten 7.0.1 on 30 November 2026.

The native module was rebuilt using scripts/build-portable.py from the copied source tree. No source files from outside this transfer were needed; the external compiler SDK and its standard library cache were used. The prebuilt runtime does not depend on that SDK.

The complete npm test audio suite passed, including all 17 effects, independent slot state, filter modes, engines, six-voice release, routing, control extremes and panic. The standalone browser suite passed after the transfer was copied. The shared-context integration browser suite passed, covering track gain routing, normalized parameter and tempo updates, patch replacement/validation, note release, two independent instances, panic and disposal without closing the host context. A direct lifecycle check confirms the disposed processor returns false to stop further processing.

Cross-platform build paths have been provided, but macOS/Linux builds were not executed. The actual friend's Jambutek Studio project, its transport, recording chain, MIDI hardware and production deployment have not been accessed or tested. Events remain asynchronous MessagePort events rather than sample-accurate scheduled events.

The only transfer-specific change to existing audio processing is the worklet dispose message/termination hook. The native engine remains the same source implementation. The studio adapter and example are new integration aids, and the existing synth interface still runs independently until it is attached to the host as described in STUDIO_INTEGRATION.md.
