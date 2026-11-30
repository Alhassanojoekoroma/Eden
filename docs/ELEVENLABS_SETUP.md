# Optional ElevenLabs voice

The existing device speech remains the default. To opt into cloud speech locally, first run npm run local:setup. Then edit the ignored .local/development.env file and append:

```dotenv
EDEN_TTS_MODE=provider
EDEN_TTS_PROVIDER=elevenlabs
ELEVENLABS_API_KEY=your-private-key
ELEVENLABS_VOICE_ID=your-voice-id
ELEVENLABS_MODEL_ID=eleven_flash_v2_5
```

Restart npm run dev, enable tutor voice, and try a signed-in lesson. Never commit credentials. The server sends only a saved, validated tutor caption, not student audio or account details. ElevenLabs may retain requests under its account terms; verify privacy settings and consent before using with real children. Current daily ceilings: 16 calls per account, 240 globally. Cloud speech is optional, and timeout/quota/error falls back to device speech. Questions and celebration can still use device speech. Local development uses isolated PostgreSQL; do not migrate your Neon database from this setup. No API key is needed for normal local testing.
