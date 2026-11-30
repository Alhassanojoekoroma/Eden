# Optional ElevenLabs voice

The existing device speech remains the default. In the project folder, the official onboarding command is `npx -y @elevenlabs/cli@latest onboard init`. If you already have an API key, you can use it directly instead; EDEN uses the HTTPS API and does not require the CLI at runtime. Add these values to your ignored .env or .env.local file (or .local/development.env). The local launcher reads only the voice settings from these files; database settings remain isolated. Shell variables have highest priority, then .local/development.env, .env.local and .env:

```dotenv
EDEN_TTS_MODE=provider
EDEN_TTS_PROVIDER=elevenlabs
ELEVENLABS_API_KEY=your-private-key
ELEVENLABS_VOICE_ID=your-voice-id
ELEVENLABS_MODEL_ID=eleven_flash_v2_5
```

Restart npm run dev, enable tutor voice, and try a signed-in lesson. Never commit credentials. The server sends only a saved, validated tutor caption, not student audio or account details. ElevenLabs may retain requests under its account terms; verify privacy settings and consent before using with real children. Current daily ceilings: 16 calls per account, 240 globally. Cloud speech is optional, and timeout/quota/error falls back to device speech. Questions and celebration can still use device speech. Local development uses isolated PostgreSQL; do not migrate your Neon database from this setup. No API key is needed for normal local testing.

Run `npm run voice:check` to validate that configuration is present without making an API call. To generate one short sample using your account credits, run `npm run voice:check -- --sample`; listen to `.local/voice-preview.mp3`. This tests provider access, not the whole tutor UI. Never share the key or generated onboarding credentials. Check `git status --short` before committing.
