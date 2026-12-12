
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

    const refreshedCookies: ReturnType<typeof parseSetCookie>[] = [];

    let isAuthenticated = Boolean(accessToken);

    if (!accessToken && refreshToken) {
        try {
            const sessionResponse = await checkSession(
                request.cookies.toString(),
            );

            isAuthenticated = sessionResponse.data.success;

            const setCookie = sessionResponse.headers["set-cookie"];

            if (setCookie) {
                const cookieArray = Array.isArray(setCookie)
                    ? setCookie
                    : [setCookie];

                for (const cookieString of cookieArray) {
                    const parsed = parseSetCookie(cookieString);

                    if (parsed.name) {
                        refreshedCookies.push(parsed);
                    }
                }
            }
        } catch {
            isAuthenticated = false;
        }
    }

    const applyRefreshedCookies = (target: NextResponse) => {
        for (const cookie of refreshedCookies) {
            const { name, value, ...options } = cookie;

            if (!name || value === undefined) {
                continue;
            }

            target.cookies.set(
                name,
                value,
                options as Parameters<typeof target.cookies.set>[2],
            );
        }
    };

    if (isPrivateRoute && !isAuthenticated) {
        const redirectResponse = NextResponse.redirect(
            new URL("/sign-in", request.url),
        );

        applyRefreshedCookies(redirectResponse);

        return redirectResponse;
    }

    if (isPublicRoute && isAuthenticated) {
        const redirectResponse = NextResponse.redirect(
            new URL("/", request.url),
        );

        applyRefreshedCookies(redirectResponse);

        return redirectResponse;
    }

    const response = NextResponse.next();

    applyRefreshedCookies(response);

    return response;
}

export const config = {
    matcher: ["/profile/:path*", "/notes/:path*", "/sign-in", "/sign-up"],
};
