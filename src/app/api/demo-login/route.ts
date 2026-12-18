import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'Akun demo prototipe telah dinonaktifkan. Silakan daftar atau masuk dengan akun Sakti Anda.',
    },
    { status: 410 }
  );
}
