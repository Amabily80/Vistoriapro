import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '').trim();

  if (!token || token === 'undefined') {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  // Validate token using admin client
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ error: 'Sessão inválida — faça login novamente' }, { status: 401 });
  }

  // Check admin role: first from profiles table, fallback to user metadata
  let isAdmin = false;
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('role').eq('id', user.id).single();

  if (profile?.role === 'admin') {
    isAdmin = true;
  } else if (user.user_metadata?.role === 'admin') {
    isAdmin = true;
  }

  if (!isAdmin) {
    return NextResponse.json({ error: 'Apenas administradores podem criar usuários' }, { status: 403 });
  }

  const { email, password, name, role, linkedId, linkedTable } = await req.json();

  if (!email || !password || !role) {
    return NextResponse.json({ error: 'E-mail, senha e perfil são obrigatórios' }, { status: 400 });
  }

  const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role, name: name ?? email },
  });

  if (createError) {
    const msg = createError.message.includes('already registered')
      ? 'Este e-mail já possui um login cadastrado.'
      : createError.message;
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (linkedId && linkedTable) {
    await supabaseAdmin.from(linkedTable).update({ user_id: newUser.user.id }).eq('id', linkedId);
  }

  return NextResponse.json({ success: true, userId: newUser.user.id });
}
