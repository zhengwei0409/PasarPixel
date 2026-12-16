import { Check, ChevronDown, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/hooks/useWallet";
import { getErrorMessage } from "@/lib/errors";

export default function WalletSection() {
    const { status, connect, bind, disconnect, connectedAddress } = useWallet();
    const wallet = status.data?.wallet;
    const matches = Boolean(wallet && wallet.address === connectedAddress);
    const mismatch = Boolean(wallet && connectedAddress && !matches);
    const busy = connect.isPending || bind.isPending || disconnect.isPending;
    const connectionLabel = matches ? "Linked wallet connected" : mismatch ? "Phantom connected · Different wallet selected" : wallet ? "Linked wallet not connected"
        : connectedAddress ? "Wallet detected · Not linked" : "Phantom not connected";
    return (
        <section aria-labelledby="wallet-heading" className="rounded-3xl border bg-white p-5 shadow-xs sm:p-8">
            <div className="flex items-start gap-3 sm:gap-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-13 bg-muted text-brand-link">
                    <Wallet className="size-6" aria-hidden="true" />
                </div>
                <div>
                    <p className="mb-1 text-xs font-semibold tracking-widest text-brand-link uppercase">Solana Devnet</p>
                    <h2 id="wallet-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Phantom wallet</h2>
                    <p className="mt-2 leading-6 text-muted-foreground">{wallet ? "Manage your linked wallet and its connection to Phantom." : "Connect Phantom, then verify ownership to link a wallet to your account. No payment is requested."}</p>
                </div>
            </div>
            <div className="mt-6 space-y-4 border-t pt-5">
                {status.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading your wallet…</p> : status.isError ? (
                    <div role="alert" className="space-y-3">
                        <p className="text-sm text-red-700">{getErrorMessage(status.error, "Unable to load your wallet.")}</p>
                        <Button variant="outline" className="h-11 rounded-full px-5" onClick={() => void status.refetch()}>Try again</Button>
                    </div>
                ) : (
                    <>
                        {wallet ? (
                            <div className="space-y-2">
                                <p className="text-sm font-medium">Linked wallet</p>
                                <p className="break-all rounded-lg bg-background px-4 py-3 font-mono text-sm">{wallet.address}</p>
                            </div>
                        ) : <p className="text-sm text-muted-foreground">No wallet is linked to your account yet.</p>}
                        <div role="status" aria-live="polite" className="space-y-2">
                            <p className={`inline-flex items-center gap-2 rounded-2xl px-3 py-1.5 text-sm font-semibold ${mismatch ? "bg-amber-100 text-amber-900" : matches ? "bg-emerald-50 text-emerald-800" : "bg-muted text-brand-link"}`}>
                                {matches && <Check className="size-4" aria-hidden="true" />}
                                {connectionLabel}
                            </p>
                            {mismatch ? (
                                <div className="space-y-1 border-l-2 border-amber-300 pl-3 text-sm leading-6 text-muted-foreground">
                                    <p className="font-medium text-amber-800">Phantom is using a different wallet.</p>
                                    <p>Open the Phantom extension and select your linked wallet shown above. This page updates automatically when you switch.</p>
                                </div>
                            ) : matches ? (
                                <p className="text-sm text-muted-foreground">You’re ready to use this wallet for blockchain purchases.</p>
                            ) : connectedAddress ? (
                                <p className="text-sm text-muted-foreground">Verify ownership to link this wallet to your account.</p>
                            ) : (
                                <p className="text-sm text-muted-foreground">{wallet ? "Connect Phantom with your linked wallet. You won’t need to verify it again." : "Connect Phantom to detect your wallet address."}</p>
                            )}
                        </div>
                        {connectedAddress && mismatch && (
                            <details className="group text-sm text-muted-foreground">
                                <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-sm font-medium outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-link [&::-webkit-details-marker]:hidden">
                                    Detected Phantom wallet
                                    <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                                </summary>
                                <div className="mt-3 space-y-2">
                                    <p>This wallet is connected to this site, but it is not your account’s linked wallet.</p>
                                    <p className="break-all rounded-lg bg-background px-4 py-3 font-mono text-sm">{connectedAddress}</p>
                                    <Button variant="outline" className="min-h-11 h-auto rounded-full px-4 py-2 whitespace-normal" disabled={busy} onClick={() => { connect.reset(); bind.reset(); disconnect.mutate(); }}>
                                        {disconnect.isPending ? "Disconnecting…" : "Disconnect this detected wallet"}
                                    </Button>
                                    <p className="text-sm leading-6">This only disconnects the detected wallet from this site. Your linked wallet stays saved.</p>
                                </div>
                            </details>
                        )}
                        {connectedAddress && !wallet && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium">Detected Phantom wallet</p>
                                <p className="break-all rounded-lg bg-background px-4 py-3 font-mono text-sm">{connectedAddress}</p>
                            </div>
                        )}
                        {!mismatch && <div className="flex flex-wrap items-center gap-3">
                            {!connectedAddress && <Button disabled={busy} onClick={() => { bind.reset(); disconnect.reset(); connect.mutate(); }} className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover">
                                {connect.isPending ? "Connecting…" : "Connect Phantom"}
                            </Button>}
                            {connectedAddress && !wallet && <Button disabled={busy} onClick={() => { connect.reset(); disconnect.reset(); bind.mutate(); }} className="min-h-12 h-auto rounded-full px-6 py-2 text-base font-semibold whitespace-normal hover:bg-primary-hover">
                                {bind.isPending ? "Approve in Phantom…" : "Verify & link wallet"}
                            </Button>}
                            {connectedAddress && <Button variant="outline" disabled={busy} onClick={() => { connect.reset(); bind.reset(); disconnect.mutate(); }} className="h-12 rounded-full px-5 text-base font-semibold">
                                {disconnect.isPending ? "Disconnecting…" : "Disconnect Phantom"}
                            </Button>}
                            {!connectedAddress && <a href="https://phantom.com/" target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-link underline underline-offset-4">Get Phantom</a>}
                        </div>}
                        {wallet && (status.data?.canChange ? (
                            <details className="text-sm text-muted-foreground">
                                <summary className="w-fit cursor-pointer font-medium text-foreground">Change linked wallet</summary>
                                <div className="mt-3 space-y-3">
                                    <p>Switch to another wallet in Phantom, then verify it here to replace your linked wallet.</p>
                                    {mismatch && <Button variant="outline" className="min-h-11 h-auto rounded-full px-4 py-2 whitespace-normal" disabled={busy} onClick={() => { connect.reset(); disconnect.reset(); bind.mutate(); }}>
                                        {bind.isPending ? "Approve in Phantom…" : "Verify & change linked wallet"}
                                    </Button>}
                                </div>
                            </details>
                        ) : (
                            <p className="text-sm text-muted-foreground">{status.data?.lockedReason === "NFT_OWNERSHIP" ? "Your linked wallet cannot be changed because this account owns NFTs." : "Your linked wallet cannot be changed while transactions are pending."}</p>
                        ))}
                        {!mismatch && <p className="text-sm leading-6 text-muted-foreground">{wallet ? "Your linked wallet stays saved when Phantom is not connected." : "Connecting Phantom does not link a wallet. Linking requires your approval with a message signature."}</p>}
                    </>
                )}
                {bind.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(bind.error, bind.error.message || "Unable to verify your wallet. Please try again.")}</p>}
                {connect.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(connect.error, "Unable to connect Phantom. Please try again.")}</p>}
                {disconnect.isError && <p role="alert" className="text-sm text-red-700">{getErrorMessage(disconnect.error, disconnect.error.message || "Unable to disconnect Phantom. Please try again.")}</p>}
            </div>
        </section>
    );
}
