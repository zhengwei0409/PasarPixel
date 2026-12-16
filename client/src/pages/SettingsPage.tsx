import TwoFactorSection from "@/components/settings/TwoFactorSection";
import AccountHeader from "@/components/layout/AccountHeader";
import ChangePasswordSection from "@/components/settings/ChangePasswordSection";
import WalletSection from "@/components/settings/WalletSection";
import SellerStripePayments from "@/components/SellerStripePayments";
import { useAuth } from "@/hooks/useAuth";

export default function SettingsPage() {
    const { user } = useAuth();
    const isSeller = user?.roles.includes("SELLER");

    return (
        <main className="min-h-[calc(100dvh-73px)]">
            <AccountHeader title="Settings" description={isSeller ? "Manage seller payments, account security and your wallet." : "Manage your account security and wallet."} />
            <div className="catalog-content space-y-6 py-6 sm:py-8">
                {isSeller && <SellerStripePayments />}
                <TwoFactorSection />
                <ChangePasswordSection />
                <WalletSection />
            </div>
        </main>
    );
}
