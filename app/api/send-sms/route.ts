import twilio from 'twilio'
import { NextResponse } from 'next/server'

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
)

export async function POST(request: Request) {
  const { phone, videoUrl } = await request.json()

  if (!phone || !videoUrl) {
    return NextResponse.json({ error: 'Missing phone or videoUrl' }, { status: 400 })
  }

  try {
    await client.messages.create({
      from: process.env.TWILIO_PHONE_NUMBER!,
      to: phone,
      body: `🎬 Your Jersey Shore confession is ready!\n\nWatch it here: ${videoUrl}\n\nGTC — Gym, Tan, Confessions 💪`,
    })

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
