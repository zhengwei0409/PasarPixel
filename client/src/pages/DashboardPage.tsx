import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Package, Plus } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { useAuth } from "../hooks/useAuth";
import { useSyncRoles } from "../hooks/useSyncRoles";
import SellerDashboardSection from "../components/SellerDashboardSection";
import SellerStripeReminder from "../components/SellerStripeReminder";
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

    return (
        <main className="min-h-[calc(100dvh-73px)] bg-background py-8 sm:py-10">
            <div className="home-content space-y-6">
                {newRoles && (
                    <div className="flex items-center justify-between gap-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
                        <p className="text-sm text-blue-800">
                            Your account was upgraded — new access: <span className="font-medium">{newRoles.join(", ")}</span>.
                            These features are now available.
                        </p>
                    </div>
                )}

                {!isAdmin && <header className="flex flex-wrap items-center justify-between gap-5 pb-2">
                    <div>
                        <h1 className={isSeller ? "text-3xl font-semibold tracking-[-0.04em] sm:text-4xl" : "text-2xl font-bold"}>
                            {isSeller ? "Seller dashboard" : "Dashboard"}
                        </h1>
                        <p className="mt-2 break-all text-xs text-muted-foreground">
                            Logged in as <span className="font-medium">{user?.email}</span>
                            {user?.roles.length ? ` · ${user.roles.join(", ")}` : ""}
                        </p>
                    </div>
                    {isSeller && (
                        <div className="flex flex-wrap gap-3">
                            <Button asChild variant="secondary" className="h-11 gap-2 border-brand-lavender bg-muted px-5 text-primary-hover hover:bg-brand-lavender">
                                <Link to="/seller/listings"><Package className="size-4" aria-hidden="true" />My Listings</Link>
                            </Button>
                            <Button asChild className="h-11 gap-2 px-5">
                                <Link to="/seller/upload"><Plus className="size-4" aria-hidden="true" />Upload New Asset</Link>
                            </Button>
                        </div>
                    )}
                </header>}

                {isSeller && user && (
                    <>
                        <SellerStripeReminder key={user.sub} sellerId={user.sub} />
                        <SellerDashboardSection />
                    </>
                )}

                {!isSeller && !isAdmin && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {!isAdmin && !isSeller && (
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
                        )}

                        {!isSeller && (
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
                        )}


                    </div>
                )}

                {isAdmin && <AdminDashboardSection />}
            </div>
        </main>
    );
}
