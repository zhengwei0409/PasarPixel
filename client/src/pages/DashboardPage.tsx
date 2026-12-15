import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { useAuth } from "../hooks/useAuth";
import { useSyncRoles } from "../hooks/useSyncRoles";
import SellerDashboardSection from "../components/SellerDashboardSection";
import AdminDashboardSection from "../components/AdminDashboardSection";

export default function DashboardPage() {
    const { user } = useAuth();
    const { newRoles } = useSyncRoles();
    const [params] = useSearchParams();
    const isAdmin = user?.roles.includes("ADMIN");
    const isSeller = !isAdmin && user?.roles.includes("SELLER");

    if (isSeller && params.get("stripe") === "refresh") {
        return <Navigate to="/settings?stripe=refresh#stripe-payments" replace />;
    }

    const notice = newRoles && (
        <div className="flex items-center justify-between gap-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
            <p className="text-sm text-blue-800">
                Your account was upgraded — new access: <span className="font-medium">{newRoles.join(", ")}</span>.
                These features are now available.
            </p>
        </div>
    );

    if (isSeller && user) {
        return (
            <SellerDashboardSection key={user.sub} sellerId={user.sub} email={user.email}>
                {notice}
            </SellerDashboardSection>
        );
    }

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-8 sm:py-10">
            <div className="home-content space-y-6">
                {notice}
                {isAdmin ? <AdminDashboardSection /> : (
                    <>
                        <header>
                            <h1 className="text-2xl font-bold">Dashboard</h1>
                            <p className="mt-2 break-all text-xs text-muted-foreground">
                                Logged in as <span className="font-medium">{user?.email}</span>
                                {user?.roles.length ? ` · ${user.roles.join(", ")}` : ""}
                            </p>
                        </header>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Become a Seller</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <p className="text-sm text-muted-foreground">
                                        Apply for seller access or check the status of your application.
                                    </p>
                                    <Button asChild className="w-full">
                                        <Link to="/seller-application">Seller Application</Link>
                                    </Button>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Profile</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <p className="text-sm text-muted-foreground">
                                        Update your profile details.
                                    </p>
                                    <Button asChild variant="outline" className="w-full">
                                        <Link to="/profile">Edit Profile</Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </>
                )}
            </div>
        </main>
    );
}
