This is a [Next.js](https://nextjs.org) app built with the App Router.

## Getting Started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Required Environment Variables

Create a `.env.local` file in the project root with these values:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
RESEND_API_KEY=
```

If you would like a template file, use `.env.example` as a starting point.

## Supabase Setup

1. In Supabase, create a storage bucket named `media`.
2. Make the bucket public or allow public read access.
3. Add a storage policy so uploads are permitted.

For public uploads, use this policy:

```sql
CREATE POLICY "Allow public uploads" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'media');
```

If you want authenticated uploads, configure the bucket and policies for authenticated users instead.

## Twilio Setup

1. Sign up for Twilio and get your `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and a verified `TWILIO_PHONE_NUMBER`.
2. Add those values to `.env.local`.
3. Ensure the `from` phone number is authorized for your account.

## Resend Setup

1. Sign up for Resend.
2. Add your API key to `RESEND_API_KEY`.
3. The `send-email` endpoint uses this key to send email notifications.

## Build and Production

Use the standard Next.js build commands:

```bash
npm run build
npm run start
```

For local production testing, run:

```bash
npm run build
npm run start
```

## Deployment Recommendation

### Best option: Vercel

- Native Next.js support
- Zero-config build pipeline
- Easy environment variable management
- Automatic edge and serverless deployment

**Steps:**

1. Connect this Git repository to Vercel.
2. Set environment variables in the Vercel dashboard.
3. Deploy the `main`/`master` branch.

### Alternative: Cloudflare Pages or Render

If you prefer another host, deploy with a Node-compatible server using the same commands:

- `npm install`
- `npm run build`
- `npm run start`

Be sure to set environment variables on the platform.

## Notes

- The UI records video in the browser and uploads to Supabase Storage.
- The `send-sms` API route sends links using Twilio.
- The `send-email` API route sends email via Resend.
- Keep your Supabase keys and Twilio/Resend secrets private.
