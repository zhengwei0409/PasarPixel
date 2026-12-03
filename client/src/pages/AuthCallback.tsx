import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { finishLogin } from "../lib/finishLogin";
import TwoFactorChallenge from "../components/auth/TwoFactorChallenge";
import { ACCOUNT_SUSPENDED_CODE } from "../../../shared/types/adminAccount";

export default function AuthCallback() {
    const navigate = useNavigate();
    const { search } = useLocation();
    const params = new URLSearchParams(search);
    const accessToken = params.get("accessToken");
    const refreshToken = params.get("refreshToken");
    const tempToken = params.get("twoFactorRequired") === "true" ? params.get("tempToken") : null;
    const suspended = params.get("error") === ACCOUNT_SUSPENDED_CODE;

    useEffect(() => {
        if (tempToken) return;
        if (accessToken && refreshToken) {
            try {
                finishLogin({ accessToken, refreshToken });
                return;
            } catch {
                // Invalid callback tokens should leave the user on a working sign-in page.
            }
        }
        navigate("/login", { replace: true, state: suspended ? { suspended: true } : { oauthFailed: true } });
    }, [accessToken, refreshToken, tempToken, suspended, navigate]);

    if (tempToken) {
        return (
            <main className="grid min-h-[calc(100dvh-73px)] place-items-center bg-brand-peach/45 px-4 py-8">
                <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
                    <TwoFactorChallenge
                        key={tempToken}
                        challenge={{
                            twoFactorRequired: true,
                            tempToken,
                            attemptsRemaining: Number(params.get("attemptsRemaining") ?? 5),
                            lockedUntil: params.get("lockedUntil"),
                        }}
                        onRestart={() => navigate("/login", { replace: true })}
                    />
                </div>
            </main>
        );
    }

    return <main className="grid min-h-[calc(100dvh-73px)] place-items-center bg-brand-peach/45 p-4"><p role="status" className="rounded-xl border border-border bg-card px-6 py-4 text-muted-foreground">Signing you in…</p></main>;
}
