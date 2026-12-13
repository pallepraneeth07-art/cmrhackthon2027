import base64
import json
import re
from typing import Any, Dict, List, Optional

import httpx

from app.config import Settings
from app.database import GreenMindDatabase

SUPPORTED_LANGUAGES: Dict[str, Dict[str, str]] = {
    "en": {"name": "English", "native": "English", "speech_lang": "en-IN"},
    "hi": {"name": "Hindi", "native": "हिन्दी", "speech_lang": "hi-IN"},
    "bn": {"name": "Bengali", "native": "বাংলা", "speech_lang": "bn-IN"},
    "te": {"name": "Telugu", "native": "తెలుగు", "speech_lang": "te-IN"},
    "mr": {"name": "Marathi", "native": "मराठी", "speech_lang": "mr-IN"},
    "ta": {"name": "Tamil", "native": "தமிழ்", "speech_lang": "ta-IN"},
    "ur": {"name": "Urdu", "native": "اردو", "speech_lang": "ur-IN"},
    "gu": {"name": "Gujarati", "native": "ગુજરાતી", "speech_lang": "gu-IN"},
    "kn": {"name": "Kannada", "native": "ಕನ್ನಡ", "speech_lang": "kn-IN"},
    "or": {"name": "Odia", "native": "ଓଡ଼ିଆ", "speech_lang": "or-IN"},
    "ml": {"name": "Malayalam", "native": "മലയാളം", "speech_lang": "ml-IN"},
    "pa": {"name": "Punjabi", "native": "ਪੰਜਾਬੀ", "speech_lang": "pa-IN"},
    "as": {"name": "Assamese", "native": "অসমীয়া", "speech_lang": "as-IN"},
    "mai": {"name": "Maithili", "native": "मैथिली", "speech_lang": "hi-IN"},
    "sat": {"name": "Santali", "native": "ᱥᱟᱱᱛᱟᱲᱤ", "speech_lang": "hi-IN"},
    "ks": {"name": "Kashmiri", "native": "کٲشُر", "speech_lang": "ur-IN"},
    "ne": {"name": "Nepali", "native": "नेपाली", "speech_lang": "ne-NP"},
    "kok": {"name": "Konkani", "native": "कोंकणी", "speech_lang": "mr-IN"},
    "sd": {"name": "Sindhi", "native": "سنڌي", "speech_lang": "ur-IN"},
    "doi": {"name": "Dogri", "native": "डोगरी", "speech_lang": "hi-IN"},
    "mni": {"name": "Manipuri (Meitei)", "native": "ꯃꯩꯇꯩꯂꯣꯟ", "speech_lang": "en-IN"},
    "brx": {"name": "Bodo", "native": "बड़ो", "speech_lang": "hi-IN"},
    "sa": {"name": "Sanskrit", "native": "संस्कृतम्", "speech_lang": "hi-IN"},
}


async def _call_llm(settings: Settings, system_prompt: str, user_prompt: str, image_bytes: Optional[bytes] = None, image_mime: str = "image/jpeg") -> Optional[str]:
    """Call configured LLM provider (OpenAI or Gemini) via HTTPX; return None if unconfigured or unreachable."""
    provider = settings.ai_provider.strip().lower()
    try:
        if provider == "openai" and settings.openai_api_key.strip():
            content: Any = user_prompt
            if image_bytes:
                b64 = base64.b64encode(image_bytes).decode("utf-8")
                content = [
                    {"type": "text", "text": user_prompt},
                    {"type": "image_url", "image_url": {"url": f"data:{image_mime};base64,{b64}"}},
                ]
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key.strip()}"},
                    json={
                        "model": settings.openai_model,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": content},
                        ],
                        "temperature": 0.3,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    return data["choices"][0]["message"]["content"]

        if provider == "gemini" and settings.gemini_api_key.strip():
            parts: List[Dict[str, Any]] = [{"text": f"{system_prompt}\n\n{user_prompt}"}]
            if image_bytes:
                parts.append(
                    {
                        "inline_data": {
                            "mime_type": image_mime,
                            "data": base64.b64encode(image_bytes).decode("utf-8"),
                        }
                    }
                )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": settings.gemini_api_key.strip()},
                    json={"contents": [{"parts": parts}]},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    candidates = data.get("candidates", [])
                    if candidates:
                        return candidates[0]["content"]["parts"][0]["text"]
    except Exception:
        return None
    return None


def _build_sensor_context(db: GreenMindDatabase, mode: str, device_id: str) -> Dict[str, Any]:
    target_device = "GREENMIND_DEMO_01" if mode == "demo" else device_id
    latest = db.fetch_one(
        "SELECT * FROM sensor_readings WHERE device_id = ? AND data_source = ? ORDER BY id DESC LIMIT 1",
        (target_device, mode),
    )
    gh = db.get_greenhouse()
    dev = db.get_device(target_device)
    return {
        "mode": mode,
        "device_id": target_device,
        "device_connected": dev.get("connection_status") == "connected" if dev else False,
        "pump_status": dev.get("pump_status", "OFF") if dev else "OFF",
        "fan_status": dev.get("fan_status", "OFF") if dev else "OFF",
        "misting_status": dev.get("misting_status", "OFF") if dev else "OFF",
        "primary_crop": gh.get("primary_crop", "Tomato"),
        "soil_threshold": gh.get("soil_moisture_threshold", 35.0),
        "latest": latest,
    }


def _detect_hardware_intent(text: str) -> Optional[str]:
    t = text.lower()
    if any(
        k in t
        for k in [
            "turn on irrigation",
            "start pump",
            "water the plants",
            "turn on pump",
            "start irrigation",
            "నీళ్లు",
            "పంపు ఆన్",
            "पंप चालू",
            "सिंचाई चालू",
            "தண்ணீர்",
            "ನೀರು",
            "വെള്ളം",
            "पाणी",
            "জল",
            "પાણી",
            "ਪਾਣੀ",
            "পানী",
            "पाणि",
        ]
    ):
        if any(neg in t for neg in ["stop", "off", "ఆపు", "बंद", "நிறுத்து", "बन्द", "বন্ধ"]):
            return "pump_off"
        return "pump_on"
    if any(k in t for k in ["turn off irrigation", "stop pump", "stop irrigation", "pump off", "पंप बंद", "ఆపు"]):
        return "pump_off"
    if any(k in t for k in ["turn on fan", "start fan", "exhaust fan on"]):
        return "fan_on"
    if any(k in t for k in ["turn off fan", "stop fan", "fan off"]):
        return "fan_off"
    if any(k in t for k in ["turn on mist", "start mist", "misting on"]):
        return "mist_on"
    if any(k in t for k in ["turn off mist", "stop mist", "misting off"]):
        return "mist_off"
    return None


def _localized_fallback_reply(lang: str, user_msg: str, ctx: Dict[str, Any], intent: Optional[str]) -> str:
    latest = ctx.get("latest")
    crop = ctx.get("primary_crop", "Tomato")
    prefix = "[DEMO DATA] " if ctx["mode"] == "demo" else ""

    if not latest:
        no_data_msgs = {
            "en": "No live ESP32 sensor readings have been received yet. Connect your ESP32 or switch to Demo Mode to test with simulated greenhouse readings.",
            "hi": "अभी तक ESP32 से कोई लाइव सेंसर डेटा नहीं मिला है। कृपया ESP32 कनेक्ट करें या Demo Mode चालू करें।",
            "bn": "এখনো ESP32 থেকে কোনো সেন্সর ডেটা পাওয়া যায়নি। অনুগ্রহ করে ESP32 সংযুক্ত করুন অথবা Demo Mode চালু করুন।",
            "te": "ఇంకా ESP32 సెన్సార్ డేటా రాలేదు. దయచేసి ESP32 ని కనెక్ట్ చేయండి లేదా Demo Mode ను ఆన్ చేయండి.",
            "mr": "अद्याप ESP32 कडून सेन्सर डेटा मिळालेला नाही. कृपया ESP32 जोडा किंवा Demo Mode सुरू करा.",
            "ta": "இன்னும் ESP32 சென்சார் தரவு வரவில்லை. ESP32 ஐ இணைக்கவும் அல்லது Demo Mode ஐ இயக்கவும்.",
            "ur": "ابھی تک ESP32 سے کوئی سینسر ڈیٹا موصول نہیں ہوا۔ براہ کرم ESP32 جوڑیں یا ڈیمو موڈ آن کریں۔",
            "gu": "હજુ સુધી ESP32 માંથી કોઈ સેન્સર ડેટા મળ્યો નથી. કૃપા કરીને ESP32 કનેક્ટ કરો અથવા Demo Mode ચાલુ કરો.",
            "kn": "ಇನ್ನೂ ESP32 ಸೆನ್ಸಾರ್ ಡೇಟಾ ಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ESP32 ಸಂಪರ್ಕಿಸಿ ಅಥವಾ Demo Mode ಆನ್ ಮಾಡಿ.",
            "or": "ଏପର୍ଯ୍ୟନ୍ତ ESP32 ରୁ କୌଣସି ସେନ୍ସର ତଥ୍ୟ ଆସିନାହିଁ। ଦୟାକରି ESP32 ସଂଯୋଗ କରନ୍ତୁ କିମ୍ବା Demo Mode ଚାଲୁ କରନ୍ତୁ।",
            "ml": "ഇതുവരെ ESP32 സെൻസർ ഡാറ്റ ലഭിച്ചിട്ടില്ല. ESP32 കണക്ട് ചെയ്യുക അല്ലെങ്കിൽ Demo Mode ഉപയോഗിക്കുക.",
            "pa": "ਅਜੇ ਤੱਕ ESP32 ਤੋਂ ਕੋਈ ਸੈਂਸਰ ਡਾਟਾ ਨਹੀਂ ਆਇਆ। ਕਿਰਪਾ ਕਰਕੇ ESP32 ਕਨੈਕਟ ਕਰੋ ਜਾਂ Demo Mode ਚਾਲੂ ਕਰੋ।",
            "as": "এতিয়ালৈকে ESP32 ৰ পৰা কোনো চেন্সৰ তথ্য পোৱা নাই। অনুগ্ৰহ কৰি ESP32 সংযোগ কৰক বা Demo Mode অন কৰক।",
            "mai": "अखन धरि ESP32 सँ कोनो सेन्सर डेटा नहि भेटल अछि। कृपया ESP32 जोड़ू वा Demo Mode चालू करू।",
            "sat": "ᱱᱤᱛ ᱦᱟᱹᱵᱤᱡ ESP32 ᱠᱷᱚᱱ ᱪᱮᱫ ᱥᱮᱱᱥᱚᱨ ᱰᱮᱴᱟ ᱦᱚᱸ ᱵᱟᱝ ᱧᱟᱢ ᱟᱠᱟᱱᱟ᱾ ᱫᱟᱭᱟ ᱠᱟᱛᱮ ESP32 ᱡᱚᱲᱟᱣ ᱢᱮ ᱥᱮ Demo Mode ᱪᱟᱹᱞᱩ ᱢᱮ᱾",
            "ks": "وُنی تام چھُ نہٕ ESP32 پؠٹھ کانہہ سینسر ڈیٹا حٲصل گومُت۔ مہربٲنی کٔرِتھ کٔرِو ESP32 جوڑ یا ڈیمو موڈ چالُو۔",
            "ne": "अहिलेसम्म ESP32 बाट कुनै सेन्सर डेटा प्राप्त भएको छैन। कृपया ESP32 जडान गर्नुहोस् वा Demo Mode सुरु गर्नुहोस्।",
            "kok": "अजून ESP32 कडसून सेन्सर डेटा मेळूंक ना. उपकार करून ESP32 जोडात वा Demo Mode सुरू करात.",
            "sd": "اڃا تائين ESP32 مان ڪو به سينسر ڊيٽا ناهي مليو. مهرباني ڪري ESP32 جوڙيو يا ڊيمو موڊ کوليو.",
            "doi": "अजे तकर ESP32 थमां कोई सेंसर डेटा नेईं मिलेआ ऐ। किरपा करियै ESP32 जोड़ो जां Demo Mode चालू करो।",
            "mni": "ꯍꯧꯖꯤꯛ ꯐꯥꯎꯕꯥ ESP32 ꯗꯒꯤ ꯁꯦꯟꯁꯔ ꯗꯦꯇꯥ ꯐꯪꯗ꯭ꯔꯤ꯫ ꯆꯥꯟꯕꯤꯗꯨꯅꯥ ESP32 ꯁꯝꯅꯍꯟꯕꯤꯌꯨ ꯅꯠꯇ꯭ꯔꯒꯥ Demo Mode ꯍꯥꯡꯗꯣꯛꯄꯤꯌꯨ꯫",
            "brx": "दासिम ESP32 निफ्राय जेबो सेन्सर डेटा मोनाखै। अननानै ESP32 जों नांजाब हो एबा Demo Mode सालाय।",
            "sa": "अद्यावधि ESP32 तः किमपि संवेदकदत्तं न प्राप्तम्। कृपया ESP32 योजयतु अथवा Demo Mode चालयतु।",
        }
        return no_data_msgs.get(lang, no_data_msgs["en"])

    temp = float(latest["temperature"])
    hum = float(latest["humidity"])
    soil = float(latest["soil_moisture"])
    tank = float(latest["water_level"])
    thresh = float(ctx.get("soil_threshold", 35.0))
    dry = soil < thresh

    if intent == "pump_on":
        confirm_prompts = {
            "en": f"{prefix}Soil moisture is {soil:.1f}% and tank level is {tank:.1f}%. Please confirm if you want me to turn ON the irrigation pump.",
            "hi": f"{prefix}मिट्टी की नमी {soil:.1f}% और टैंक में पानी {tank:.1f}% है। क्या मैं सिंचाई पंप चालू करूँ? कृपया पुष्टि करें।",
            "bn": f"{prefix}মাটির আর্দ্রতা {soil:.1f}% এবং ট্যাঙ্কে জল {tank:.1f}%। সেচ পাম্প চালু করব কি? অনুগ্রহ করে নিশ্চিত করুন।",
            "te": f"{prefix}నేల తేమ {soil:.1f}% మరియు ట్యాంక్ నీటి మట్టం {tank:.1f}% ఉంది. నీటి పంపును ఆన్ చేయాలా? దయచేసి నిర్ధారించండి.",
            "mr": f"{prefix}मातीतील ओलावा {soil:.1f}% आणि टाकीतील पाणी {tank:.1f}% आहे. सिंचन पंप सुरू करू का? कृपया पुष्टी करा.",
            "ta": f"{prefix}மண் ஈரப்பதம் {soil:.1f}% மற்றும் தொட்டி நீர் {tank:.1f}% உள்ளது. பம்பை இயக்கலாமா? உறுதிப்படுத்தவும்.",
            "ur": f"{prefix}مٹی کی نمی {soil:.1f}% اور ٹینک میں پانی {tank:.1f}% ہے۔ کیا میں آبپاشی پمپ آن کروں؟ براہ کرم تصدیق کریں۔",
            "gu": f"{prefix}જમીનમાં ભેજ {soil:.1f}% અને ટાંકીમાં પાણી {tank:.1f}% છે. શું હું સિંચાઈ પંપ ચાલુ કરું? કૃપા કરીને ખાતરી કરો.",
            "kn": f"{prefix}ಮಣ್ಣಿನ ತೇವಾಂಶ {soil:.1f}% ಮತ್ತು ಟ್ಯಾಂಕ್ ನೀರು {tank:.1f}% ಇದೆ. ನೀರಾವರಿ ಪಂಪ್ ಆನ್ ಮಾಡಲೇ? ದಯವಿಟ್ಟು ದೃಢೀಕರಿಸಿ.",
            "or": f"{prefix}ମାଟିର ଆର୍ଦ୍ରତା {soil:.1f}% ଏବଂ ଟ୍ୟାଙ୍କରେ ପାଣି {tank:.1f}% ଅଛି। ପମ୍ପ ଚାଲୁ କରିବି କି? ଦୟାକରି ନିଶ୍ଚିତ କରନ୍ତୁ।",
            "ml": f"{prefix}മണ്ണിലെ ഈർപ്പം {soil:.1f}% ഉം ടാങ്കിലെ വെള്ളം {tank:.1f}% ഉം ആണ്. പമ്പ് ഓൺ ചെയ്യട്ടെ? ദയവായി സ്ഥിരീകരിക്കുക.",
            "pa": f"{prefix}ਮਿੱਟੀ ਦੀ ਨਮੀ {soil:.1f}% ਅਤੇ ਟੈਂਕ ਵਿੱਚ ਪਾਣੀ {tank:.1f}% ਹੈ। ਕੀ ਮੈਂ ਪੰਪ ਚਾਲੂ ਕਰਾਂ? ਕਿਰਪਾ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ।",
            "as": f"{prefix}মাটিৰ আৰ্দ্ৰতা {soil:.1f}% আৰু টেংকত পানী {tank:.1f}% আছে। জলসিঞ্চন পাম্প অন কৰোঁ নেকি? অনুগ্ৰহ কৰি নিশ্চিত কৰক।",
            "mai": f"{prefix}माटिक नमी {soil:.1f}% आ टंकी मे पानि {tank:.1f}% अछि। की हम सिंचाई पंप चालू करी? कृपया पुष्टि करू।",
            "sat": f"{prefix}ᱦᱟᱥᱟ ᱨᱮᱱᱟᱜ ᱟᱨᱫᱟ {soil:.1f}% ᱟᱨ ᱴᱮᱝᱠᱤ ᱨᱮ ᱫᱟᱜ {tank:.1f}% ᱢᱮᱱᱟᱜᱼᱟ᱾ ᱪᱮᱫ ᱤᱧ ᱯᱟᱢᱯ ᱪᱟᱹᱞᱩ ᱠᱟᱜᱼᱟ? ᱫᱟᱭᱟ ᱠᱟᱛᱮ ᱱᱤᱥᱪᱤᱛ ᱢᱮ᱾",
            "ks": f"{prefix}مؠٹؠ نَمی {soil:.1f}% تہٕ ٹینٛکس مَنٛز آب {tank:.1f}% چھُ۔ کیا بہٕ کَرٕ پمپ چالُو؟ مہربٲنی کٔرِتھ کٔرِو تصدیق۔",
            "ne": f"{prefix}माटोको चिस्यान {soil:.1f}% र ट्याङ्कीमा पानी {tank:.1f}% छ। के म सिँचाइ पम्प चालु गरूँ? कृपया पुष्टि गर्नुहोस्।",
            "kok": f"{prefix}मातयेचो ओलावो {soil:.1f}% आनी टाकयेंत उदक {tank:.1f}% आसा। हांव पंप सुरू करूं का? उपकार करून पुष्टी करात.",
            "sd": f"{prefix}مٽي جي نمي {soil:.1f}% ۽ ٽينڪي ۾ پاڻي {tank:.1f}% آهي۔ ڇا مان پمپ هلايان؟ مهرباني ڪري تصديق ڪريو.",
            "doi": f"{prefix}मिट्टी दी नमी {soil:.1f}% ते टंकी च पानी {tank:.1f}% ऐ। क्या में सिंचाई पंप चालू करां? किरपा करियै पुष्टि करो।",
            "mni": f"{prefix}ꯂꯩꯍꯥꯎ ꯏꯂꯤꯛ {soil:.1f}% ꯑꯃꯁꯨꯡ ꯇꯦꯡꯛꯇꯥ ꯏꯁꯤꯡ {tank:.1f}% ꯂꯩꯔꯤ꯫ ꯑꯩꯅꯥ ꯄꯝꯞ ꯊꯥꯕꯤꯔꯛꯀꯗ꯭ꯔꯥ? ꯆꯥꯟꯕꯤꯗꯨꯅꯥ ꯁꯣꯏꯗꯅꯥ ꯍꯥꯏꯕꯤꯌꯨ꯫",
            "brx": f"{prefix}हा आद्रता {soil:.1f}% आरो टेंकिआव दै {tank:.1f}% दं। आं दै पम्पखौ सालायनो हागोन नामा? अननानै रोखा खालाम।",
            "sa": f"{prefix}मृदा-आर्द्रता {soil:.1f}% जलपात्रे जलं {tank:.1f}% च अस्ति। किं सिंचनयन्त्रं चालयितुम् अर्हामि? कृपया पुष्टीकरोतु।",
        }
        return confirm_prompts.get(lang, confirm_prompts["en"])

    if intent in ("pump_off", "fan_on", "fan_off", "mist_on", "mist_off"):
        return f"{prefix}Ready to execute '{intent}'. Please press Confirm below to run this hardware command safely."

    status_note_en = (
        f"Soil moisture is low ({soil:.1f}% < {thresh:.1f}%), so irrigation is recommended."
        if dry
        else f"Soil moisture is healthy at {soil:.1f}% (threshold {thresh:.1f}%)."
    )
    replies = {
        "en": f"{prefix}Inside your {crop} greenhouse: Temperature is {temp:.1f}°C, Humidity is {hum:.1f}%, Soil Moisture is {soil:.1f}%, and Water Tank is {tank:.1f}%. {status_note_en}",
        "hi": f"{prefix}आपके {crop} ग्रीनहाउस की स्थिति: तापमान {temp:.1f}°C, नमी {hum:.1f}%, मिट्टी की नमी {soil:.1f}%, और पानी की टंकी {tank:.1f}% है। "
        + ("मिट्टी सूखी है, सिंचाई की सलाह दी जाती है।" if dry else "मिट्टी की नमी अच्छी स्थिति में है।"),
        "bn": f"{prefix}আপনার {crop} গ্রিনহাউসে: তাপমাত্রা {temp:.1f}°C, আর্দ্রতা {hum:.1f}%, মাটির আর্দ্রতা {soil:.1f}%, জলের ট্যাঙ্ক {tank:.1f}%।",
        "te": f"{prefix}మీ {crop} గ్రీన్‌హౌస్ వివరాలు: ఉష్ణోగ్రత {temp:.1f}°C, గాలి తేమ {hum:.1f}%, నేల తేమ {soil:.1f}%, నీటి ట్యాంక్ {tank:.1f}%. "
        + ("నేల తేమ తక్కువగా ఉంది, నీళ్లు పెట్టడం అవసరం." if dry else "నేల తేమ సరిపడా ఉంది."),
        "mr": f"{prefix}तुमच्या {crop} हरितगृहात: तापमान {temp:.1f}°C, आर्द्रता {hum:.1f}%, मातीचा ओलावा {soil:.1f}%, पाण्याची टाकी {tank:.1f}%.",
        "ta": f"{prefix}உங்கள் {crop} பசுமை இல்லத்தில்: வெப்பநிலை {temp:.1f}°C, காற்று ஈரப்பதம் {hum:.1f}%, மண் ஈரப்பதம் {soil:.1f}%, தண்ணீர் தொட்டி {tank:.1f}%.",
        "ur": f"{prefix}آپ کے {crop} گرین ہاؤس میں: درجہ حرارت {temp:.1f}°C، ہوا کی نمی {hum:.1f}%، مٹی کی نمی {soil:.1f}%، اور پانی کا ٹینک {tank:.1f}% ہے۔",
        "gu": f"{prefix}તમારા {crop} ગ્રીનહાઉસમાં: તાપમાન {temp:.1f}°C, ભેજ {hum:.1f}%, જમીનનો ભેજ {soil:.1f}%, પાણીની ટાંકી {tank:.1f}%.",
        "kn": f"{prefix}ನಿಮ್ಮ {crop} ಹಸಿರುಮನೆಯಲ್ಲಿ: ತಾಪಮಾನ {temp:.1f}°C, ತೇವಾಂಶ {hum:.1f}%, ಮಣ್ಣಿನ ತೇವಾಂಶ {soil:.1f}%, ನೀರಿನ ಟ್ಯಾಂಕ್ {tank:.1f}%.",
        "or": f"{prefix}ଆପଣଙ୍କ {crop} ଗ୍ରୀନହାଉସରେ: ତାପମାତ୍ରା {temp:.1f}°C, ଆର୍ଦ୍ରତା {hum:.1f}%, ମାଟିର ଆର୍ଦ୍ରତା {soil:.1f}%, ପାଣି ଟ୍ୟାଙ୍କ {tank:.1f}%.",
        "ml": f"{prefix}നിങ്ങളുടെ {crop} ഗ്രീൻഹൗസിൽ: താപനില {temp:.1f}°C, ഈർപ്പം {hum:.1f}%, മണ്ണിലെ ഈർപ്പം {soil:.1f}%, വാട്ടർ ടാങ്ക് {tank:.1f}%.",
        "pa": f"{prefix}ਤੁਹਾਡੇ {crop} ਗ੍ਰੀਨਹਾਊਸ ਵਿੱਚ: ਤਾਪਮਾਨ {temp:.1f}°C, ਨਮੀ {hum:.1f}%, ਮਿੱਟੀ ਦੀ ਨਮੀ {soil:.1f}%, ਪਾਣੀ ਦੀ ਟੈਂਕੀ {tank:.1f}%.",
        "as": f"{prefix}আপোনাৰ {crop} গ্ৰীনহাউচত: তাপমাত্ৰা {temp:.1f}°C, আৰ্দ্ৰতা {hum:.1f}%, মাটিৰ আৰ্দ্ৰতা {soil:.1f}%, পানীৰ টেংক {tank:.1f}%।",
        "mai": f"{prefix}अहाँक {crop} ग्रीनहाउस मे: तापमान {temp:.1f}°C, नमी {hum:.1f}%, माटिक नमी {soil:.1f}%, पानि टंकी {tank:.1f}% अछि।",
        "sat": f"{prefix}ᱟᱢᱟᱜ {crop} ᱜᱽᱨᱤᱱᱦᱟᱣᱩᱥ ᱨᱮ: ᱞᱚᱞᱚ {temp:.1f}°C, ᱦᱚᱭ ᱨᱮᱱᱟᱜ ᱟᱨᱫᱟ {hum:.1f}%, ᱦᱟᱥᱟ ᱨᱮᱱᱟᱜ ᱟᱨᱫᱟ {soil:.1f}%, ᱫᱟᱜ ᱴᱮᱝᱠᱤ {tank:.1f}% ᱢᱮᱱᱟᱜᱼᱟ᱾",
        "ks": f"{prefix}تُہندِس {crop} گرین ہاؤسس مَنٛز: حرارت {temp:.1f}°C، نمی {hum:.1f}%، مؠٹؠ نَمی {soil:.1f}%، تہٕ آب ٹینٛک {tank:.1f}% چھُ۔",
        "ne": f"{prefix}तपाईंको {crop} ग्रीनहाउसमा: तापक्रम {temp:.1f}°C, आर्द्रता {hum:.1f}%, माटोको चिस्यान {soil:.1f}%, पानी ट्याङ्की {tank:.1f}% छ।",
        "kok": f"{prefix}तुमच्या {crop} हरितगृहांत: तापमान {temp:.1f}°C, आर्द्रता {hum:.1f}%, मातयेचो ओलावो {soil:.1f}%, उदकाची टाकी {tank:.1f}% आसा.",
        "sd": f"{prefix}توهان جي {crop} گرين هائوس ۾: گرمي پد {temp:.1f}°C، هوا جي نمي {hum:.1f}%، مٽي جي نمي {soil:.1f}%، ۽ پاڻي جي ٽينڪي {tank:.1f}% آهي.",
        "doi": f"{prefix}तुंदे {crop} ग्रीनहाउस च: तापमान {temp:.1f}°C, नमी {hum:.1f}%, मिट्टी दी नमी {soil:.1f}%, पानी दी टंकी {tank:.1f}% ऐ।",
        "mni": f"{prefix}ꯑꯗꯣꯝꯒꯤ {crop} ꯒ꯭ꯔꯤꯟꯍꯥꯎꯁꯇꯥ: ꯇꯦꯝꯄꯔꯦꯆꯔ {temp:.1f}°C, ꯍ꯭ꯌꯨꯃꯤꯗꯤꯇꯤ {hum:.1f}%, ꯂꯩꯍꯥꯎ ꯏꯂꯤꯛ {soil:.1f}%, ꯏꯁꯤꯡ ꯇꯦꯡꯛ {tank:.1f}% ꯂꯩꯔꯤ꯫",
        "brx": f"{prefix}नोंथांनि {crop} ग्रीनहाउसआव: तापमान {temp:.1f}°C, बार आद्रता {hum:.1f}%, हा आद्रता {soil:.1f}%, दै टेंकि {tank:.1f}% दं।",
        "sa": f"{prefix}भवतः {crop} हरितगृहे: तापमानं {temp:.1f}°C, आर्द्रता {hum:.1f}%, मृदा-आर्द्रता {soil:.1f}%, जलपात्रं {tank:.1f}% अस्ति।",
    }
    return replies.get(lang, replies["en"])


async def run_plant_doctor(
    settings: Settings,
    crop_name: str,
    filename: str,
    image_bytes: bytes,
    image_mime: str,
    use_demo_sample: bool = False,
) -> Dict[str, Any]:
    """
    Diagnose plant leaf images using configured Vision LLM, or explicitly report
    unavailable / demo mode when credentials are absent.
    """
    if settings.ai_configured:
        system_prompt = (
            "You are an expert agricultural plant pathologist. Analyze the uploaded crop leaf image "
            "and respond ONLY with valid JSON containing keys: disease_name (string), confidence (number 0-100), "
            "severity ('healthy'|'low'|'moderate'|'high'), symptoms (array of strings), "
            "treatments (array of strings), preventive_measures (array of strings), notes (string)."
        )
        raw = await _call_llm(
            settings,
            system_prompt,
            f"Crop: {crop_name}. Filename: {filename}. Identify any visible disease or nutrient deficiency accurately.",
            image_bytes=image_bytes,
            image_mime=image_mime,
        )
        if raw:
            try:
                cleaned = re.sub(r"^```json\s*|\s*```$", "", raw.strip(), flags=re.MULTILINE)
                parsed = json.loads(cleaned)
                parsed["analysis_mode"] = "ai_live"
                return parsed
            except Exception:
                return {
                    "disease_name": "AI Analysis Summary",
                    "confidence": None,
                    "severity": "moderate",
                    "symptoms": [raw[:300]],
                    "treatments": ["Review agronomist recommendations above."],
                    "preventive_measures": ["Monitor leaves daily and isolate symptomatic foliage."],
                    "analysis_mode": "ai_live",
                    "notes": raw,
                }

    if use_demo_sample:
        return {
            "disease_name": f"Early Blight (Alternaria solani) — DEMO DIAGNOSIS",
            "confidence": 87.0,
            "severity": "moderate",
            "symptoms": [
                "Sample Demo Pattern: Concentric dark brown target-like lesions on lower foliage",
                "Yellow chlorotic halo around leaf spots",
            ],
            "treatments": [
                "Remove and discard affected lower leaves safely",
                "Apply copper oxychloride or Bacillus subtilis organic bio-fungicide",
            ],
            "preventive_measures": [
                "Keep leaves dry with root-zone drip irrigation",
                "Maintain 55–75% humidity via exhaust fan airflow",
            ],
            "analysis_mode": "demo",
            "notes": "DEMO DATA: Simulated hackathon demonstration output because no live Vision AI API key is configured.",
        }

    return {
        "disease_name": "Live AI Vision Unavailable (No API Key Configured)",
        "confidence": None,
        "severity": "unavailable",
        "symptoms": [],
        "treatments": [],
        "preventive_measures": [],
        "analysis_mode": "unavailable",
        "notes": (
            "No AI Vision API key (OPENAI_API_KEY or GEMINI_API_KEY) is configured on the backend. "
            "GreenMind AI will never fabricate a medical/plant diagnosis without an active model. "
            "Add your key in backend/.env or toggle 'Run Demo Sample Diagnosis' for hackathon demonstration."
        ),
    }


async def run_farmer_chat(
    db: GreenMindDatabase,
    settings: Settings,
    message: str,
    language: str,
    mode: str,
    device_id: str,
) -> Dict[str, Any]:
    ctx = _build_sensor_context(db, mode, device_id)
    lang = language if language in SUPPORTED_LANGUAGES else "en"
    lang_name = SUPPORTED_LANGUAGES[lang]["name"]

    if settings.ai_configured:
        system_prompt = (
            f"You are GREENMIND AI, an intelligent greenhouse agronomy assistant. Respond in {lang_name}. "
            "Always distinguish DEMO DATA from real hardware data if mode is 'demo'. "
            "Be concise, practical, and reference the live greenhouse telemetry provided."
        )
        user_prompt = f"Telemetry Context: {json.dumps(ctx)}\n\nFarmer Question: {message}"
        reply = await _call_llm(settings, system_prompt, user_prompt)
        if reply:
            return {
                "reply": reply,
                "language": lang,
                "ai_mode": "llm_live",
                "sensor_context_used": ctx,
            }

    # Sensor-aware rule-based agronomy fallback (honestly labeled)
    intent = _detect_hardware_intent(message)
    reply = _localized_fallback_reply(lang, message, ctx, intent)

    msg_l = message.lower()
    if lang == "en" and not intent:
        if any(w in msg_l for w in ["fertilizer", "nutrient", "npk", "feed"]):
            reply += f" For {ctx['primary_crop']}, use balanced NPK 19-19-19 during vegetative growth and potassium-rich fertigation during fruiting."
        elif any(w in msg_l for w in ["disease", "blight", "spot", "yellow", "pest"]):
            reply += " Keep humidity below 75%, avoid overhead watering, and upload a leaf photo in AI Plant Doctor for inspection."
        elif any(w in msg_l for w in ["weather", "heat", "hot", "temp"]):
            latest = ctx.get("latest")
            if latest and float(latest["temperature"]) > 31:
                reply += " Current temperature is elevated—consider turning ON the exhaust fan or misting."

    return {
        "reply": reply,
        "language": lang,
        "ai_mode": "sensor_rules_fallback",
        "sensor_context_used": ctx,
    }


async def run_voice_assistant(
    db: GreenMindDatabase,
    settings: Settings,
    transcript: str,
    language_code: str,
    mode: str,
    device_id: str,
) -> Dict[str, Any]:
    lang = language_code if language_code in SUPPORTED_LANGUAGES else "en"
    ctx = _build_sensor_context(db, mode, device_id)
    intent = _detect_hardware_intent(transcript)

    if settings.ai_configured and not intent:
        lang_name = SUPPORTED_LANGUAGES[lang]["name"]
        system_prompt = (
            f"You are GREENMIND VOICE AI. Answer the farmer concisely in {lang_name} "
            "(2-3 short spoken sentences). Reference the greenhouse readings accurately."
        )
        llm_reply = await _call_llm(
            settings,
            system_prompt,
            f"Context: {json.dumps(ctx)}\nSpoken query: {transcript}",
        )
        reply = llm_reply or _localized_fallback_reply(lang, transcript, ctx, intent)
        ai_mode = "llm_live" if llm_reply else "sensor_rules_fallback"
    else:
        reply = _localized_fallback_reply(lang, transcript, ctx, intent)
        ai_mode = "sensor_rules_fallback"

    requires_confirm = intent is not None
    return {
        "reply": reply,
        "language_code": lang,
        "speech_lang": SUPPORTED_LANGUAGES[lang]["speech_lang"],
        "detected_intent": intent,
        "requires_confirmation": requires_confirm,
        "ai_mode": ai_mode,
        "sensor_context": ctx,
    }
