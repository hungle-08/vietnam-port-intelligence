import {NextResponse,type NextRequest} from 'next/server';

const SESSION_COOKIE='vpi_session';
const SESSION_TOKEN_PATTERN=/^[a-f0-9]{64}$/;
const LOGIN_PATHS=new Set(['/vi/login','/en/login']);

export function proxy(request:NextRequest){
 const pathname=request.nextUrl.pathname.replace(/\/+$/,'')||'/';
 if(pathname==='/port/news')return NextResponse.redirect(new URL('/vi/port/news',request.url));
 if(LOGIN_PATHS.has(pathname))return NextResponse.next();
 const token=request.cookies.get(SESSION_COOKIE)?.value;
 if(token&&SESSION_TOKEN_PATTERN.test(token))return NextResponse.next();
 const locale=pathname==='/en'||pathname.startsWith('/en/')?'en':'vi';
 return NextResponse.redirect(new URL(`/${locale}/login`,request.url));
}

export const config={
 matcher:['/((?!api/|_next/static|_next/image|maps/|favicon\\.ico|icon\\.svg|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|geojson)$).*)'],
};
