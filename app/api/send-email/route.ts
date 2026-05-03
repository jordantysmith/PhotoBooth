import { Resend } from 'resend'
import { NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(request: Request) {
  const { email, videoUrl } = await request.json()

  if (!email || !videoUrl) {
    return NextResponse.json({ error: 'Missing email or videoUrl' }, { status: 400 })
  }

  const { error } = await resend.emails.send({
    from: 'Dina and Jordan Confessional <onboarding@resend.dev>',
    to: email,
    subject: '🎬 Your Jersey Shore Confession is Ready!',
    html: `
      <div style="background:#1a1a1a;padding:32px;font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border-radius:16px;">
        <h1 style="font-family:'Comic Sans MS',cursive;color:#FF69B4;font-size:28px;margin:0 0 8px;">
          omg your confession is READY 💅
        </h1>
        <p style="color:#ccc;font-size:16px;margin:0 0 24px;">
          Your Jersey Shore confessional video is saved and ready to watch. Don't keep your fans waiting!
        </p>
        <a
          href="${videoUrl}"
          style="display:inline-block;background:linear-gradient(to right,#FF69B4,#FF6600);color:white;padding:16px 32px;border-radius:9999px;text-decoration:none;font-weight:bold;font-size:16px;"
        >
          🎥 Watch My Confession
        </a>
        <p style="color:#555;font-size:12px;margin-top:32px;">
          GTC — Gym, Tan, Confessions 💪 &nbsp;|&nbsp; Jersey Shore Style ✨
        </p>
      </div>
    `,
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
