import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Оптимистичная защита /account: проверяем только НАЛИЧИЕ cookie,
// не валидность токена. Настоящая проверка — на API (просроченный токен
// получит 401, getCurrentUser() вернёт null, layout кабинета сделает
// redirect). Proxy лишь избавляет анонима от рендера приватной страницы.
export function proxy(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*'],
};
