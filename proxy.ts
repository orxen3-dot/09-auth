
import { NextRequest, NextResponse } from "next/server";
import { parseSetCookie } from "cookie";
import { checkSession } from "./lib/api/serverApi";

const privateRoutes = ["/profile", "/notes"];
const publicRoutes = ["/sign-in", "/sign-up"];

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    const accessToken = request.cookies.get("accessToken")?.value;
    const refreshToken = request.cookies.get("refreshToken")?.value;

    const isPrivateRoute = privateRoutes.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`),
    );

    const isPublicRoute = publicRoutes.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`),
    );

    const response = NextResponse.next();

    let isAuthenticated = Boolean(accessToken);

    // Если accessToken отсутствует, пробуем обновить сессию
    if (!accessToken && refreshToken) {
        try {
            const sessionResponse = await checkSession(
                request.cookies.toString(),
            );

            isAuthenticated = sessionResponse.data.success;

            // Переносим обновлённые cookies в ответ Proxy
            const setCookie = sessionResponse.headers["set-cookie"];

            if (setCookie) {
                const cookieArray = Array.isArray(setCookie)
                    ? setCookie
                    : [setCookie];

                for (const cookieString of cookieArray) {
                    const parsed = parseSetCookie(cookieString);

                    if (parsed.value) {
                        response.cookies.set(
                            parsed.name,
                            parsed.value,
                            parsed as Parameters<typeof response.cookies.set>[2],
                        );
                    }
                }
            }
        } catch {
            isAuthenticated = false;
        }
    }

    if (isPrivateRoute && !isAuthenticated) {
        return NextResponse.redirect(new URL("/sign-in", request.url));
    }

    if (isPublicRoute && isAuthenticated) {
        const redirectResponse = NextResponse.redirect(
            new URL("/", request.url),
        );

        response.cookies.getAll().forEach((cookie) => {
            redirectResponse.cookies.set(cookie);
        });

        return redirectResponse;
    }

    return response;
}

export const config = {
    matcher: ["/profile/:path*", "/notes/:path*", "/sign-in", "/sign-up"],
};
