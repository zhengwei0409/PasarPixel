import { Currency, LicenseType } from "@pasarpixel/main-client";
import { ServiceError } from "../../../../shared/utils/serviceError";
import { convert } from "../lib/currency";
import { prisma as db } from "../lib/prisma";
import { publishAssetSold, publishOrderPaid } from "../lib/publisher";
import { canAcceptStripeCards, isStripeSandbox, stripe } from "../lib/stripe";

export function checkoutService(prisma = db) {
    // Stripe wants the smallest currency unit (cents). RM 10.00 -> 1000.
    function toStripeAmount(amount: number): number {
        return Math.round(amount * 100);
    }

    // Marks a paid order COMPLETED and removes its purchased assets from the cart. Idempotent: only
    // acts on a PENDING order, so it's safe to call from both the webhook and the
    // success-page verify endpoint (whichever arrives first wins; the other no-ops).
    async function fulfilOrder(orderId: number): Promise<void> {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { orderItems: { include: { asset: true } } },
        });
        if (!order || order.paymentStatus !== "PENDING" || order.paymentMethod === "SOL") return;

        const completed = await prisma.order.updateMany({
            where: { id: orderId, paymentStatus: "PENDING" },
            data: { paymentStatus: "COMPLETED" },
        });
        if (completed.count === 0) return;
        await prisma.cartItem.deleteMany({
            where: {
                userId: order.buyerId,
                OR: order.orderItems.map((item) => ({
                    assetId: item.assetId,
                    licenseType: item.licenseType,
                })),
            },
        });

        // Notify the buyer that their order went through.
        await publishOrderPaid({
            buyerId: order.buyerId,
            orderId: order.id,
            itemCount: order.orderItems.length,
        });

        // Notify each seller about the asset they sold (one event per item).
        for (const item of order.orderItems) {
            await publishAssetSold({
                sellerId: item.asset.sellerId,
                assetId: item.assetId,
                assetTitle: item.asset.title,
                orderId: order.id,
            });
        }
    }

    function priceForLicense(
        asset: { pricePersonal: unknown; priceCommercial: unknown },
        licenseType: LicenseType,
    ): number | null {
        const raw = licenseType === "PERSONAL" ? asset.pricePersonal : asset.priceCommercial;
        if (raw === null || raw === undefined) return null;
        const n = Number(raw); // Prisma Decimal -> number
        return Number.isFinite(n) ? n : null;
    }

    async function createCheckoutSession(input: {
        userId: number;
        currency: Currency;
        requestedIds: number[] | undefined;
    }) {
        const { userId, currency, requestedIds } = input;
        const cartItemIds = requestedIds === undefined ? undefined : [...new Set(requestedIds)];

        const cartItems = await prisma.cartItem.findMany({
            where: { userId, ...(cartItemIds ? { id: { in: cartItemIds } } : {}) },
            include: { asset: true },
        });

        if (cartItemIds && cartItems.length !== cartItemIds.length) {
            throw new ServiceError(409, { error: "Some selected assets are no longer in your cart. Refresh your cart and try again." });
        }

        if (cartItems.length === 0) {
            throw new ServiceError(400, { error: "Cart is empty" });
        }

        const sellerIds = new Set(cartItems.map(({ asset }) => asset.sellerId));
        if (sellerIds.size !== 1) {
            throw new ServiceError(409, { error: "Pay for items from one seller at a time." });
        }
        if (!isStripeSandbox) {
            throw new ServiceError(503, { error: "Seller checkout requires a Stripe Sandbox API key." });
        }
        const sellerId = cartItems[0].asset.sellerId;
        const connected = await prisma.sellerStripeAccount.findUnique({
            where: { sellerId }, select: { stripeAccountId: true },
        });
        const accountId = connected?.stripeAccountId;
        if (!accountId) {
            throw new ServiceError(409, { error: "This seller hasn't set up Stripe payments yet." });
        }
        try {
            const account = await stripe.accounts.retrieve(accountId);
            if (!canAcceptStripeCards(account)) {
                throw new ServiceError(409, { error: "This seller is still setting up Stripe payments." });
            }
        } catch (error) {
            if (error instanceof ServiceError) throw error;
            console.error("Could not verify seller Stripe account", { sellerId, error: (error as Error).name });
            throw new ServiceError(502, { error: "Could not verify this seller’s payment setup. Try again." });
        }

        // Build Stripe line items. Prices come from the DB (never trust the client),
        // converted into the buyer's chosen currency.
        const lineItems: {
            quantity: number;
            price_data: {
                currency: string;
                unit_amount: number;
                product_data: { name: string };
            };
        }[] = [];

        // Snapshot of each priced item, used to create OrderItems with prices locked
        // in at checkout time (so later cart/rate changes don't affect this order).
        const orderItemsData: {
            assetId: number;
            licenseType: LicenseType;
            price: number;
        }[] = [];

        let total = 0;

        for (const item of cartItems) {
            const asset = item.asset;

            if (asset.listingType === "BLOCKCHAIN" || asset.status !== "PUBLISHED" || asset.isDeleted || asset.hiddenByRevoke) {
                throw new ServiceError(409, {
                    error: `"${asset.title}" is no longer available`,
                });
            }

            const priceInAssetCurrency = priceForLicense(asset, item.licenseType);
            if (priceInAssetCurrency === null) {
                throw new ServiceError(409, {
                    error: `"${asset.title}" has no ${item.licenseType} price`,
                });
            }

            const price = await convert(priceInAssetCurrency, asset.currency, currency);
            total += price;

            orderItemsData.push({
                assetId: asset.id,
                licenseType: item.licenseType,
                price,
            });

            lineItems.push({
                quantity: 1,
                price_data: {
                    currency: currency.toLowerCase(),
                    unit_amount: toStripeAmount(price),
                    product_data: {
                        name: `${asset.title} (${item.licenseType} license)`,
                    },
                },
            });
        }

        // Create the PENDING order with its items in one transaction. Prices are
        // locked in now; fulfilment removes only the purchased assets from the cart.
        const order = await prisma.order.create({
            data: {
                buyerId: userId,
                // Round to 2dp: summing floats (e.g. 60 + 39.65) can leave a 0.0000001 tail.
                totalAmount: Math.round(total * 100) / 100,
                currency, // lock in the currency the buyer paid in
                paymentStatus: "PENDING",
                stripeConnectedAccountId: accountId,
                orderItems: { create: orderItemsData },
            },
        });

        const clientUrl = process.env.CLIENT_URL ?? "http://localhost:5173";

        let session;
        try {
            session = await stripe.checkout.sessions.create({
                mode: "payment",
                // Match the storefront on hosted Checkout without replacing the seller's name or logo.
                branding_settings: {
                    background_color: "#fffaf5",
                    button_color: "#8028f5",
                    border_style: "pill",
                    font_family: "inter",
                },
                line_items: lineItems,
                success_url: `${clientUrl}/checkout/success?orderId=${order.id}`,
                cancel_url: `${clientUrl}/cart`,
                metadata: {
                    orderId: String(order.id),
                    buyerId: String(userId),
                },
            }, { stripeAccount: accountId });
        } catch (error) {
            await prisma.order.updateMany({ where: { id: order.id, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED" } });
            console.error("Unable to start seller checkout", { orderId: order.id, error: (error as Error).name });
            throw new ServiceError(502, { error: "Stripe could not start this seller’s checkout. Check that their Stripe account can accept payments." });
        }

        // Remember which Stripe session this order belongs to.
        await prisma.order.update({
            where: { id: order.id },
            data: { stripePaymentId: session.id },
        });

        return { url: session.url };
    }

    // Stripe calls this when payment events happen. It must receive the RAW request
    // body (see app.ts) so the signature check works.
    async function handleWebhook({ event }: { event: ReturnType<typeof stripe.webhooks.constructEvent> }) {
        if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded"
            || event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
            const session = event.data.object;
            const orderId = Number(session.metadata?.orderId);

            if (Number.isInteger(orderId) && orderId > 0 && orderId <= 2_147_483_647) {
                const order = await prisma.order.findUnique({
                    where: { id: orderId }, select: { stripePaymentId: true, stripeConnectedAccountId: true },
                });
                if (order && order.stripePaymentId === session.id && (order.stripeConnectedAccountId ?? null) === (event.account ?? null)) {
                    if (session.payment_status === "paid") await fulfilOrder(orderId);
                    else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
                        await prisma.order.updateMany({ where: { id: orderId, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED" } });
                    }
                }
            }
        }

        return { received: true };
    }

    // GET /checkout/verify/:orderId — called by the success page so the buyer
    // doesn't have to wait for the (async, possibly slow) webhook. Confirms with
    // Stripe that the session was actually paid before fulfilling. Returns the
    // current payment status either way.
    async function verifyCheckout({ userId, orderId }: { userId: number; orderId: number }) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order || order.buyerId !== userId) {
            throw new ServiceError(404, { error: "Order not found" });
        }

        // Already settled (e.g. webhook beat us here) — just report it.
        if (order.paymentStatus !== "PENDING") {
            return { paymentStatus: order.paymentStatus };
        }

        // Ask Stripe directly whether this session was paid. Never trust the client.
        if (order.stripePaymentId) {
            const options = order.stripeConnectedAccountId ? { stripeAccount: order.stripeConnectedAccountId } : {};
            const session = await stripe.checkout.sessions.retrieve(order.stripePaymentId, {}, options);
            if (session.payment_status === "paid") {
                await fulfilOrder(orderId);
                return { paymentStatus: "COMPLETED" };
            }
            if (session.status === "expired") {
                await prisma.order.updateMany({ where: { id: orderId, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED" } });
                return { paymentStatus: "FAILED" };
            }
        }

        return { paymentStatus: order.paymentStatus };
    }

    return {
        createCheckoutSession,
        handleWebhook,
        verifyCheckout,
    };
}
