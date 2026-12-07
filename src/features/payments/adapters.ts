import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import type { PaymentIntent, PaymentProvider } from "@/features/payments/provider";

export class NonePaymentProvider implements PaymentProvider {
  async create(input: Parameters<PaymentProvider["create"]>[0]): Promise<PaymentIntent> {
    void input;
    return {
      provider: "none",
      providerPaymentId: null,
      checkoutUrl: null,
      status: "SUCCEEDED",
    };
  }
  async verify() { return "SUCCEEDED" as const; }
  async refund() { return true; }
  verifyWebhook() { return true; }
}

export class StripePaymentProvider implements PaymentProvider {
  async create(input: Parameters<PaymentProvider["create"]>[0]): Promise<PaymentIntent> {
    if (!env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured.");
    const body = new URLSearchParams({
      mode: "payment",
      success_url: input.callbackUrl,
      cancel_url: input.callbackUrl,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": input.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(input.amountMinor),
      "line_items[0][price_data][product_data][name]": input.description,
    });
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const data = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!response.ok || !data.id) throw new Error(data.error?.message ?? "Stripe checkout failed.");
    return {
      provider: "stripe",
      providerPaymentId: data.id,
      checkoutUrl: data.url ?? null,
      status: "PENDING",
    };
  }
  async verify(providerPaymentId: string) {
    if (!env.STRIPE_SECRET_KEY) return "FAILED" as const;
    const response = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerPaymentId)}`,
      { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } },
    );
    const data = (await response.json()) as { payment_status?: string };
    if (!response.ok) return "FAILED" as const;
    return (data.payment_status === "paid"
      ? "SUCCEEDED"
      : "PENDING") as "SUCCEEDED" | "PENDING";
  }
  async refund(providerPaymentId: string, amountMinor: number) {
    if (!env.STRIPE_SECRET_KEY) return false;
    const session = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerPaymentId)}`,
      { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } },
    );
    const sessionData = (await session.json()) as { payment_intent?: string };
    if (!sessionData.payment_intent) return false;
    const body = new URLSearchParams({ payment_intent: sessionData.payment_intent, amount: String(amountMinor) });
    const response = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    return response.ok;
  }
  verifyWebhook(rawBody: string, signature: string) {
    if (!env.STRIPE_WEBHOOK_SECRET) return false;
    const timestamp = signature.split(",").find((part) => part.startsWith("t="))?.slice(2);
    const provided = signature.split(",").find((part) => part.startsWith("v1="))?.slice(3);
    if (!timestamp || !provided) return false;
    const expected = createHmac("sha256", env.STRIPE_WEBHOOK_SECRET)
      .update(`${timestamp}.${rawBody}`).digest("hex");
    return expected === provided;
  }
}

export class PaystackPaymentProvider implements PaymentProvider {
  async create(input: Parameters<PaymentProvider["create"]>[0]): Promise<PaymentIntent> {
    if (!env.PAYSTACK_SECRET_KEY) throw new Error("Paystack is not configured.");
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: "registration@eventforge.local",
        amount: input.amountMinor,
        currency: input.currency,
        callback_url: input.callbackUrl,
      }),
    });
    const data = (await response.json()) as {
      status?: boolean;
      data?: { reference?: string; authorization_url?: string };
      message?: string;
    };
    if (!response.ok || !data.status || !data.data?.reference) {
      throw new Error(data.message ?? "Paystack checkout failed.");
    }
    return {
      provider: "paystack",
      providerPaymentId: data.data.reference,
      checkoutUrl: data.data.authorization_url ?? null,
      status: "PENDING",
    };
  }
  async verify(providerPaymentId: string) {
    if (!env.PAYSTACK_SECRET_KEY) return "FAILED" as const;
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(providerPaymentId)}`,
      { headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` } },
    );
    const data = (await response.json()) as { status?: boolean; data?: { status?: string } };
    if (!response.ok || !data.status) return "FAILED" as const;
    return (data.data?.status === "success" ? "SUCCEEDED" : "PENDING") as "SUCCEEDED" | "PENDING";
  }
  async refund(providerPaymentId: string, amountMinor: number) {
    if (!env.PAYSTACK_SECRET_KEY) return false;
    const response = await fetch("https://api.paystack.co/refund", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ transaction: providerPaymentId, amount: amountMinor }),
    });
    return response.ok;
  }
  verifyWebhook(rawBody: string, signature: string) {
    if (!env.PAYSTACK_WEBHOOK_SECRET) return false;
    const expected = createHmac("sha512", env.PAYSTACK_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");
    return expected === signature;
  }
}
