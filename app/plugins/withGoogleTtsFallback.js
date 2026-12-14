const fs = require("node:fs");
const path = require("node:path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

// Samsung One UI'daki com.samsung.SMT motoru 3. parti uygulamaları reddeder ("not allowed to bind to private engine").
// Bu eklenti, Android'de varsayılan TTS motoru başarısız olunca otomatik olarak Google Konuşma Hizmetleri'ne
// (com.google.android.tts) geçer; kullanıcıdan sistem ayarı değiştirmesi beklenmez.
function withGoogleTtsFallback(config) {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.queries = manifest.queries ?? [{}];
    const q = manifest.queries[0];
    q.package = q.package ?? [];
    if (!q.package.some((p) => p.$?.["android:name"] === "com.google.android.tts")) {
      q.package.push({ $: { "android:name": "com.google.android.tts" } });
    }
    return cfg;
  });

  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const speechPath = path.join(
        cfg.modRequest.projectRoot,
        "node_modules",
        "expo-speech",
        "android",
        "src",
        "main",
        "java",
        "expo",
        "modules",
        "speech",
        "SpeechModule.kt",
      );
      if (!fs.existsSync(speechPath)) return cfg;
      let src = fs.readFileSync(speechPath, "utf8");
      if (src.includes("triedGoogleFallback")) return cfg;

      src = src.replace(
        `    AsyncFunction<Unit>("stop") {\n      textToSpeech.stop()\n    }`,
        `    AsyncFunction<Unit>("stop") {\n      if (ttsState == TtsState.READY) {\n        textToSpeech.stop()\n      } else {\n        delayedUtterances.clear()\n      }\n    }`,
      );

      const targetLazy = `  private val textToSpeech: TextToSpeech by lazy {
    val newTtsInstance = TextToSpeech(appContext.reactContext) { status: Int ->
      if (status == TextToSpeech.SUCCESS) {
        // synchronize because in some cases this runs on another thread and _textToSpeech is null
        synchronized(this@SpeechModule) {
          ttsState = TtsState.READY
          _textToSpeech!!.setOnUtteranceProgressListener(object : UtteranceProgressListener() {

            override fun onStart(utteranceId: String) {
              sendEvent(speakingStartedEvent, idToMap(utteranceId))
            }

            override fun onRangeStart(utteranceId: String, start: Int, end: Int, frame: Int) {
              val map = Bundle().apply {
                putString("id", utteranceId)
                putInt("charIndex", start)
                putInt("charLength", end - start)
              }
              sendEvent(speakingWillSayNextStringEvent, map)
            }

            override fun onDone(utteranceId: String) {
              sendEvent(speakingDoneEvent, idToMap(utteranceId))
            }

            override fun onStop(utteranceId: String, interrupted: Boolean) {
              sendEvent(speakingStoppedEvent, idToMap(utteranceId))
            }

            override fun onError(utteranceId: String) {
              sendEvent(speakingErrorEvent, idToMap(utteranceId))
            }
          })
          for ((id, text, options) in delayedUtterances) {
            speakOut(id, text, options)
          }
          for (promise in delayedGetVoices) {
            promise.resolve(getVoices())
          }
        }
      } else {
        synchronized(this@SpeechModule) {
          ttsState = TtsState.FAILED
          delayedGetVoices.forEach { it.resolve(emptyList<VoiceRecord>()) }
          delayedUtterances.forEach { sendEvent(speakingErrorEvent, idToMap(it.id)) }
        }
      }
    }
    _textToSpeech = newTtsInstance
    newTtsInstance
  }`;

      const replacementLazy = `  private var triedGoogleFallback = false

  private fun createTts(engine: String?): TextToSpeech {
    lateinit var newTtsInstance: TextToSpeech
    val listener = TextToSpeech.OnInitListener { status: Int ->
      if (status == TextToSpeech.SUCCESS) {
        synchronized(this@SpeechModule) {
          _textToSpeech = newTtsInstance
          ttsState = TtsState.READY
          _textToSpeech!!.setOnUtteranceProgressListener(object : UtteranceProgressListener() {

            override fun onStart(utteranceId: String) {
              sendEvent(speakingStartedEvent, idToMap(utteranceId))
            }

            override fun onRangeStart(utteranceId: String, start: Int, end: Int, frame: Int) {
              val map = Bundle().apply {
                putString("id", utteranceId)
                putInt("charIndex", start)
                putInt("charLength", end - start)
              }
              sendEvent(speakingWillSayNextStringEvent, map)
            }

            override fun onDone(utteranceId: String) {
              sendEvent(speakingDoneEvent, idToMap(utteranceId))
            }

            override fun onStop(utteranceId: String, interrupted: Boolean) {
              sendEvent(speakingStoppedEvent, idToMap(utteranceId))
            }

            override fun onError(utteranceId: String) {
              sendEvent(speakingErrorEvent, idToMap(utteranceId))
            }
          })
          while (delayedUtterances.isNotEmpty()) {
            val (id, text, options) = delayedUtterances.poll()!!
            speakOut(id, text, options)
          }
          while (delayedGetVoices.isNotEmpty()) {
            delayedGetVoices.poll()!!.resolve(getVoices())
          }
        }
      } else if (engine == null && !triedGoogleFallback) {
        triedGoogleFallback = true
        try {
          newTtsInstance.shutdown()
        } catch (_: Exception) {
        }
        _textToSpeech = createTts("com.google.android.tts")
      } else {
        synchronized(this@SpeechModule) {
          ttsState = TtsState.FAILED
          while (delayedGetVoices.isNotEmpty()) {
            delayedGetVoices.poll()!!.resolve(emptyList<VoiceRecord>())
          }
          while (delayedUtterances.isNotEmpty()) {
            sendEvent(speakingErrorEvent, idToMap(delayedUtterances.poll()!!.id))
          }
        }
      }
    }
    newTtsInstance = if (engine != null) {
      TextToSpeech(appContext.reactContext, listener, engine)
    } else {
      TextToSpeech(appContext.reactContext, listener)
    }
    return newTtsInstance
  }

  private val textToSpeech: TextToSpeech
    get() = _textToSpeech ?: synchronized(this) {
      _textToSpeech ?: createTts(null).also { _textToSpeech = it }
    }`;

      if (!src.includes(targetLazy)) {
        throw new Error("withGoogleTtsFallback: SpeechModule.kt beklenen blok bulunamadı");
      }
      src = src.replace(targetLazy, replacementLazy);
      fs.writeFileSync(speechPath, src, "utf8");
      return cfg;
    },
  ]);
}

module.exports = withGoogleTtsFallback;
