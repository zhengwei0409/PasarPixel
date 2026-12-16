import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Button } from "../ui/button";
import { Dialog, DialogTrigger } from "../ui/dialog";
import { useAuth } from "../../hooks/useAuth";
import apiClient from "../../lib/apiClient";
import { formatLamportsSol, solPriceInput } from "../../lib/price";
import type { Asset } from "../../types/asset";
import LicenseOptions from "./LicenseOptions";
import SolCheckoutDialog from "./SolCheckoutDialog";
import type { SolOffer, SolPurchaseResponse, SolTier } from "../../types/solPurchase";

type SolListing = Pick<Asset, "id" | "sellerId" | "title" | "priceSolPersonal" | "priceSolCommercial">;

function listedPrice(amount: string | null) {
    const sol = solPriceInput(amount);
    return sol && sol !== "0" ? `${sol} SOL` : null;
}

function offerPrice(lamports?: string) {
    return lamports && lamports !== "0" ? formatLamportsSol(lamports) : null;
}

export default function SolPurchasePanel({ asset }: { asset: SolListing }) {
    const { id: assetId, sellerId, title: assetTitle } = asset;
    const { user } = useAuth();
    const client = useQueryClient();
    const [tier, setTier] = useState<SolTier | null>(null);
    const [checkoutOpen, setCheckoutOpen] = useState(false);
    const [result, setResult] = useState<SolPurchaseResponse | null>(null);
    const canBuy = Boolean(user?.roles.includes("BUYER") && Number(user.sub) !== sellerId);
    const offer = useQuery({ queryKey: ["solOffer", user?.sub, assetId], enabled: canBuy,
        queryFn: async () => (await apiClient.get<SolOffer>(`/blockchain/offers/${assetId}`)).data, refetchInterval: 10_000 });
    const selectedTier = tier ?? (offer.data?.personal && offer.data.personal !== "0" ? "PERSONAL" : "COMMERCIAL");
    const price = (selectedTier === "PERSONAL" ? offer.data?.personal : offer.data?.commercial) || "0";
    const existing = offer.data?.purchases?.find(p => p.licenseType === selectedTier);
    const recent = result?.purchase.licenseType === selectedTier ? result.purchase : existing;
    const purchaseId = recent?.id;
    const status = useQuery({ queryKey: ["solPurchase", user?.sub, purchaseId], enabled: canBuy && Boolean(purchaseId),
        queryFn: async () => (await apiClient.get<SolPurchaseResponse>(`/blockchain/purchases/${purchaseId}`)).data,
        refetchInterval: query => { const p = query.state.data?.purchase; return !p || ["PREPARING", "AWAITING_SIGNATURE", "PENDING"].includes(p.status) || (p.status === "CONFIRMED" && !p.orderId) ? 2500 : false; } });
    const purchase = status.data?.purchase ?? recent;
    const pending = purchase?.status === "PENDING" || purchase?.status === "PREPARING" || (purchase?.status === "CONFIRMED" && !purchase.orderId);
    const completed = purchase?.status === "CONFIRMED" && Boolean(purchase.orderId);
    const onPurchase = (data: SolPurchaseResponse) => {
        client.setQueryData(["solPurchase", user?.sub, data.purchase.id], data);
        setResult(data);
    };
    // Public listing prices are in SOL. Only an authenticated offer (in lamports) can drive checkout.
    if (!canBuy || !user) {
        const prices = { PERSONAL: listedPrice(asset.priceSolPersonal), COMMERCIAL: listedPrice(asset.priceSolCommercial) };
        return (
            <>
                {(prices.PERSONAL || prices.COMMERCIAL) && (
                    <LicenseOptions label="Choose a SOL license" prices={prices}
                        value={tier ?? (prices.PERSONAL ? "PERSONAL" : "COMMERCIAL")} onChange={setTier} />
                )}
                {!user ? (
                    <Button asChild className="h-12 w-full rounded-full text-base font-semibold hover:bg-primary-hover">
                        <Link to="/login">Sign in to buy with SOL</Link>
                    </Button>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {Number(user.sub) === sellerId ? "This is your listing. You cannot buy your own asset." : "A buyer account is required for SOL purchases."}
                    </p>
                )}
                <p className="text-center text-xs text-muted-foreground">Solana Devnet · Test SOL</p>
            </>
        );
    }
    if (!offer.data) {
        return offer.isPending
            ? <p role="status">Loading SOL checkout…</p>
            : <p role="alert">Unable to load SOL checkout. Please refresh.</p>;
    }
    if (!offer.data.enabled && !checkoutOpen && !pending && !completed) {
        return <p className="text-sm text-muted-foreground">{offer.data.reason || "This listing is currently unavailable."}</p>;
    }

    return (
        <>
            <LicenseOptions
                label="Choose a SOL license"
                prices={{ PERSONAL: offerPrice(offer.data.personal), COMMERCIAL: offerPrice(offer.data.commercial) }}
                value={selectedTier}
                disabled={pending || checkoutOpen}
                onChange={(option) => { setTier(option); setResult(null); }}
            />
            <div className="space-y-3">
                {completed ? (
                    <>
                        <p role="status" className="text-sm">Purchase complete. Your License NFT is ready.</p>
                        <Button asChild className="min-h-12 h-auto w-full rounded-full py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover">
                            <Link to={`/orders/${purchase.orderId}`}>View order and download</Link>
                        </Button>
                        <Button asChild variant="secondary" className="h-11 w-full rounded-full text-sm">
                            <a href={purchase.explorerUrl} target="_blank" rel="noreferrer">View License NFT <ArrowUpRight /></a>
                        </Button>
                    </>
                ) : purchase?.error && <p role="status" className="text-xs text-muted-foreground">{purchase.error}</p>}
                <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
                    {!completed && (
                        <DialogTrigger asChild>
                            <Button className="h-auto min-h-12 w-full rounded-full py-2 text-base font-semibold whitespace-normal [overflow-wrap:anywhere] hover:bg-primary-hover" disabled={price === "0" && !pending}>
                                {pending ? "View purchase status" : `Buy with ${formatLamportsSol(price)}`}
                            </Button>
                        </DialogTrigger>
                    )}
                    {checkoutOpen && <SolCheckoutDialog key={`${user.sub}:${assetId}`} userId={user.sub} assetId={assetId} assetTitle={assetTitle} tier={selectedTier} offer={offer.data} purchase={purchase} onPurchase={onPurchase} />}
                </Dialog>
                {pending && <p role="status" className="text-xs">Confirming your purchase. You can return here to check its status.</p>}
                {status.isError && <p role="alert" className="text-xs text-red-700">Unable to check purchase status. Please refresh.</p>}
                <p className="text-center text-xs leading-5 text-muted-foreground">
                    Solana Devnet · Test SOL{!completed && !pending && <span className="block">Connect and verify your wallet during checkout.</span>}
                </p>
            </div>
        </>
    );
}
