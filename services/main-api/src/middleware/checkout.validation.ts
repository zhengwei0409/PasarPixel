import { Currency } from "@pasarpixel/main-client";
import type { NextFunction, Request, Response } from "express";
import { stripe } from "../lib/stripe";

const SUPPORTED_CURRENCIES: Currency[] = ["USD", "MYR"];

export function validateCreateCheckoutSession(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;

    const currency = String(req.body.currency ?? "").toUpperCase() as Currency;
    if (!SUPPORTED_CURRENCIES.includes(currency)) {
        res.status(400).json({ error: "currency must be USD or MYR" });
        return;
    }

    // An explicit selection must be nonempty and belong to this buyer's cart.
    const requestedIds: unknown = req.body.cartItemIds;
    if (requestedIds !== undefined && (
        !Array.isArray(requestedIds) || requestedIds.length === 0 ||
        !requestedIds.every((id) => typeof id === "number" && Number.isSafeInteger(id) && id > 0)
    )) {
        res.status(400).json({ error: "cartItemIds must be a nonempty array of positive integer IDs" });
        return;
    }
    res.locals.input = { userId, currency, requestedIds };
    next();
}

export function validateHandleWebhook(req: Request, res: Response, next: NextFunction) {
    const signature = req.headers["stripe-signature"];
    const platformSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const connectSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET || platformSecret;

    if (!platformSecret && !connectSecret) {
        console.error("STRIPE_WEBHOOK_SECRET is not set");
        res.status(500).send("Webhook not configured");
        return;
    }

    let event: ReturnType<typeof stripe.webhooks.constructEvent> | undefined;
    for (const secret of new Set([platformSecret, connectSecret])) {
        if (!secret || typeof signature !== "string") continue;
        try {
            const verified = stripe.webhooks.constructEvent(req.body, signature, secret);
            if (secret === (verified.account ? connectSecret : platformSecret)) {
                event = verified;
                break;
            }
        } catch {
            // Platform and Connect endpoints may have different signing secrets.
        }
    }
    if (!event) {
        res.status(400).send("Invalid signature");
        return;
    }
    res.locals.input = { event };
    next();
}

export function validateVerifyCheckout(req: Request, res: Response, next: NextFunction) {
    const userId = req.user!.userId;
    const orderId = parseInt(req.params.orderId as string);
    if (isNaN(orderId)) {
        res.status(400).json({ error: "Invalid order id" });
        return;
    }
    res.locals.input = { userId, orderId };
    next();
}
