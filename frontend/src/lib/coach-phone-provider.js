// Device-only model choices; lightweight metadata, safe in the setup screen.
export const NANO = 'vital-nano'
export const NANO_MODEL = 'Gemini Nano'
export const PHONE_SERVER = 'vital-phone-server'
export const PHONE_SERVER_BASE = 'http://127.0.0.1:8080/v1'
export const PHONE_KEY_ID = 'coach.phoneLocalKey'
export const phoneProvider = p => p === NANO || p === PHONE_SERVER
export const phoneProviderName = p => p === NANO ? NANO_MODEL : 'Phone llama.cpp'
