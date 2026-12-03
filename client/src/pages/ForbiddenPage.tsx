import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StatusPanel } from "@/components/ui/status-panel";
import { useAuth } from "@/hooks/useAuth";

export default function ForbiddenPage() {
    const { user } = useAuth();
    const canViewDashboard = user?.roles.some((role) => role === "SELLER" || role === "ADMIN");

    return (
        <main className="grid min-h-[calc(100dvh-73px)] place-items-center bg-brand-peach/45 px-4 py-8">
            <StatusPanel
                title="Access denied"
                description="You don’t have permission to view this page."
                className="w-full max-w-md"
                actions={<>
                    <Button asChild className="h-11">
                        {canViewDashboard ? <Link to="/dashboard">Go to dashboard</Link> : <Link to="/marketplace">Browse marketplace</Link>}
                    </Button>
                    <Button asChild variant="outline" className="h-11"><Link to="/">Home</Link></Button>
                </>}
            />
        </main>
    );
}
